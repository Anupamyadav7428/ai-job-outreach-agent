# AI outreach pipelines

The AI layer is implemented with LangChain and a local Ollama server. It has two independent extraction pipelines and one final email-generation pipeline.

## Architecture

1. **Resume pipeline**: saved PDF -> LangChain PyMuPDFLoader -> MultiHeaderSplitter -> Ollama structured extraction -> ResumeProfile.
2. **Job-description pipeline**: pasted job description -> MultiHeaderSplitter -> Ollama structured extraction -> JobDescriptionProfile.
3. **Email pipeline**: looks up the user's resume-processing cache while extracting the job description concurrently. It reuses cached resume profile/chunks/document embeddings when possible, embeds the new job-specific query, ranks resume chunks by cosine similarity, and asks Ollama for an OutreachEmail draft.

The email is returned as an editable draft. The user can explicitly send the
reviewed message with the **Send email** button; generation alone never sends.

## Local setup

Install dependencies:

```bash
pip install -r requirements.txt
```

Install Ollama, then pull both models:

```bash
ollama pull qwen3.5:4b
ollama pull nomic-embed-text
ollama serve
```

Configure these values in the backend .env file:

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen3.5:4b
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
```

## API

First upload a resume using the existing authenticated endpoint:

`POST /api/resumes/` (multipart form data: `title`, `file`).

Use the returned resume ID to generate an email:

`POST /api/resumes/{resume_id}/generate-email/`

JSON request body:

```json
{
  "job_description": "We are hiring a Python backend developer. Required skills: Python, Django, REST APIs and PostgreSQL..."
}
```

The endpoint only uses resumes owned by the authenticated user. It returns:

- `resume_profile`: structured candidate details extracted from the PDF.
- `job_description_profile`: structured job requirements.
- `email`: subject, greeting, body, closing and matched skills.

To send the reviewed draft, use the authenticated endpoint:

`POST /api/resumes/send-email/`

```json
{
  "recipient": "recruiter@example.com",
  "subject": "Application for Backend Developer",
  "body": "Hello,\n\nI am interested in the role..."
}
```

Configure outbound SMTP in the backend `.env` before sending. For Gmail, use
an app password (not the account password):

```env
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=true
EMAIL_HOST_USER=your-address@gmail.com
EMAIL_HOST_PASSWORD=your-google-app-password
DEFAULT_FROM_EMAIL=your-address@gmail.com
```

When SMTP credentials are absent, the backend retains the console email
backend for development and the send endpoint responds that delivery is not
configured. Replies are directed to the authenticated user's account email.

Existing resume selection is supported by passing the selected saved resume ID. Uploading a new resume and then calling the same endpoint is also supported. The response includes `resume_cache_hit` to indicate whether the saved resume's extraction and document embeddings were reused.

## Notes

- MultiHeaderSplitter is a small project-local LangChain splitter because LangChain does not provide a class with that exact name. It recognizes common resume/job headings, attaches section metadata, and uses RecursiveCharacterTextSplitter for long sections.
- Resume uploads are fingerprinted with SHA-256 over the PDF bytes, not the filename. A user's cache stores the validated `ResumeProfile`, section chunks, and resume document embeddings. The cache is user-scoped so one account never reuses another account's private resume data.
- Re-uploading identical PDF bytes under any filename reuses the cached extraction and document embeddings. A changed PDF gets a different hash and is processed again.
- Resume document embeddings are persisted in the Django database as JSON for this initial implementation. For a large production corpus, move vectors to pgvector or a dedicated vector database.
- The job-description profile, query embedding, retrieved chunks, alignment and email draft remain job-specific. A new job description therefore triggers a fresh query embedding and email generation, but not a repeat embedding of the resume chunks.
- Cache entries are invalidated when the last saved resume with that content hash is deleted. Extraction/embedding model names and a pipeline version are recorded to prevent incompatible cached results from being reused.
- Scanned/image-only PDFs need OCR; PyMuPDF text extraction alone cannot read text that exists only inside page images.
- If the Ollama chat or embedding model is unavailable, the API returns a gateway error and logs the underlying exception on the server.


## Pipeline visualization

The resume branch first checks the SHA-256 cache. A cache hit bypasses PDF parsing, Pydantic resume extraction and document embedding. A cache miss runs those steps once and persists their outputs. Job-description extraction remains fresh for each request.

```text
              +----------------------+
              | Selected resume PDF  |
              +----------+-----------+
                         |
                         v
              +----------------------+
              | SHA-256 file hash    |
              +----------+-----------+
                         |
                         v
              +----------------------+
              | User-scoped DB cache |
              +-----+-----------+----+
                    |           |
              cache hit      cache miss
                    |           |
                    |           v
                    |    +-------------------+
                    |    | PyMuPDFLoader     |
                    |    +---------+---------+
                    |              |
                    |              v
                    |    +-------------------+
                    |    | MultiHeaderSplitter|
                    |    +---------+---------+
                    |              |
                    |              v
                    |    +-------------------+
                    |    | Ollama + Pydantic  |
                    |    | ResumeProfile      |
                    |    +---------+---------+
                    |              |
                    |              v
                    |    +-------------------+
                    |    | Ollama document   |
                    |    | embeddings         |
                    |    +---------+---------+
                    |              |
                    +------+-------+
                           |
                           |          +----------------------+
                           |          | Pasted job text      |
                           |          +----------+-----------+
                           |                     |
                           |                     v
                           |          +----------------------+
                           |          | JD extraction        |
                           |          | JobDescriptionProfile|
                           |          +----------+-----------+
                           |                     |
                           +----------+----------+
                                      |
                                      v
                           +----------------------+
                           | Embed job query and  |
                           | rank cached vectors  |
                           +----------+-----------+
                                      |
                                      v
                           +----------------------+
                           | Retrieved resume     |
                           | context + profiles   |
                           +----------+-----------+
                                      |
                                      v
                           +----------------------+
                           | Ollama structured   |
                           | OutreachEmail       |
                           +----------+-----------+
                                      |
                                      v
                           +----------------------+
                           | Editable email draft|
                           |       NOT SENT      |
                           +----------------------+
```

## Runtime logs and LangChain chain graphs

The backend now logs pipeline stages to the Django runserver terminal. Each LangChain runnable chain prints its actual ASCII graph using `chain.get_graph().draw_ascii()` before invocation. The graph renderer dependency is included in `requirements.txt` as `grandalf`.

The callback handler logs chain/model start, completion duration, and failures. Pipeline stage logs also show PDF page count, split chunk counts, vector indexing, retrieval count, and draft completion. Resume text, job-description text, prompts, and generated email contents are intentionally not written to logs.

Example terminal output (durations and graph layout vary):

```text
INFO | ai_job_agent.pipeline | [pipeline] Starting AI outreach generation
INFO | ai_job_agent.pipeline | [pipeline] Running resume extraction and job-description extraction in parallel
INFO | ai_job_agent.pipeline | [resume] Loading PDF with PyMuPDFLoader
INFO | ai_job_agent.pipeline | [job_description] Split complete: 3 chunk(s), 1250 extracted characters

[1a2b3c4d] LANGCHAIN GRAPH :: resume_profile_extraction
     +--------------------+
     | ChatPromptTemplate |
     +---------+----------+
               |
               v
     +--------------------+
     | ChatOllama         |
     +--------------------+

INFO | ai_job_agent.pipeline | [1a2b3c4d] Invoking resume_profile_extraction
INFO | ai_job_agent.pipeline | [1a2b3c4d] chat_model:qwen3.5:4b started
INFO | ai_job_agent.pipeline | [1a2b3c4d] LLM finished in 8.42s
INFO | ai_job_agent.pipeline | [resume-cache] HIT user=12 hash=abc123...; reusing profile, 7 chunks and 7 document embeddings
INFO | ai_job_agent.pipeline | [retrieval] Embedding job-specific query and comparing it with 7 cached resume vectors
INFO | ai_job_agent.pipeline | [retrieval] Retrieved 5 relevant resume chunk(s)
INFO | ai_job_agent.pipeline | [pipeline] Outreach email draft generated (not sent)
```

Install/update dependencies after pulling the branch:

```bash
pip install -r requirements.txt
```
