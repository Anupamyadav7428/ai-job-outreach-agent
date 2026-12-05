# AI outreach pipelines

The AI layer is implemented with LangChain and a local Ollama server. It has two independent extraction pipelines and one final email-generation pipeline.

## Architecture

1. **Resume pipeline**: saved PDF -> LangChain PyMuPDFLoader -> MultiHeaderSplitter -> Ollama structured extraction -> ResumeProfile.
2. **Job-description pipeline**: pasted job description -> MultiHeaderSplitter -> Ollama structured extraction -> JobDescriptionProfile.
3. **Email pipeline**: runs the two extraction pipelines concurrently, embeds the resume chunks with Ollama embeddings, retrieves the most relevant resume passages with InMemoryVectorStore, and asks Ollama for an OutreachEmail draft using both validated profiles and the retrieved passages.

The email is returned as a draft. No email is sent.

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

Existing resume selection is supported by passing the selected saved resume ID. Uploading a new resume and then calling the same endpoint is also supported.

## Notes

- MultiHeaderSplitter is a small project-local LangChain splitter because LangChain does not provide a class with that exact name. It recognizes common resume/job headings, attaches section metadata, and uses RecursiveCharacterTextSplitter for long sections.
- InMemoryVectorStore is currently built in memory for each email-generation request. Persisting parsed profiles and indexes can be added as a later optimization.
- Scanned/image-only PDFs need OCR; PyMuPDF text extraction alone cannot read text that exists only inside page images.
- If the Ollama chat or embedding model is unavailable, the API returns a gateway error and logs the underlying exception on the server.


## Pipeline visualization

The pipeline runs two independent extraction branches concurrently, then joins them for retrieval-grounded email generation:

```text
                 +-------------------+
                 | Selected resume PDF|
                 +---------+---------+
                           |
                           v
                 +-------------------+
                 |   PyMuPDFLoader   |
                 +---------+---------+
                           |
                           v
                 +-------------------+
                 | MultiHeaderSplitter|
                 +---------+---------+
                           |
                           v
                 +-------------------+
                 | Ollama + Pydantic |
                 |   ResumeProfile   |
                 +---------+---------+
                           |
                           |                         +--------------------+
                           |                         |  Pasted job text   |
                           |                         +---------+----------+
                           |                                   |
                           |                                   v
                           |                         +--------------------+
                           |                         | MultiHeaderSplitter|
                           |                         +---------+----------+
                           |                                   |
                           |                                   v
                           |                         +--------------------+
                           |                         | Ollama + Pydantic  |
                           |                         | JobDescriptionProfile|
                           |                         +---------+----------+
                           |                                   |
                           +------------------+----------------+
                                              |
                                              v
                                  +-------------------------+
                                  | Ollama Embeddings       |
                                  | InMemoryVectorStore     |
                                  | Similarity Search (top 5)|
                                  +------------+------------+
                                               |
                                               v
                                  +-------------------------+
                                  | Resume context + both   |
                                  | validated profiles     |
                                  +------------+------------+
                                               |
                                               v
                                  +-------------------------+
                                  | Ollama structured chain |
                                  |      OutreachEmail      |
                                  +------------+------------+
                                               |
                                               v
                                  +-------------------------+
                                  | Editable email draft    |
                                  |       NOT SENT          |
                                  +-------------------------+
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
INFO | ai_job_agent.pipeline | [retrieval] Building in-memory vector index from 7 resume chunk(s)
INFO | ai_job_agent.pipeline | [retrieval] Retrieved 5 relevant resume chunk(s)
INFO | ai_job_agent.pipeline | [pipeline] Outreach email draft generated (not sent)
```

Install/update dependencies after pulling the branch:

```bash
pip install -r requirements.txt
```
