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
