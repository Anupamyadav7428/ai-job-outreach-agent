# AI Job Outreach Agent

An AI-powered, full-stack job outreach platform that analyzes a candidate's resume against a job description and generates a personalized, context-aware application email. The application combines a Retrieval-Augmented Generation (RAG) pipeline with a React frontend and Django REST API, helping candidates create relevant outreach while keeping the final review and sending decision in their hands.

> **Project status:** Active development. The application currently supports resume management, resume/JD processing, context retrieval, editable email drafts, and user-triggered email sending. Some integrations and deployment settings are environment-dependent.

## Table of contents

- [Overview](#overview)
- [Key features](#key-features)
- [How it works](#how-it-works)
- [RAG and AI pipeline](#rag-and-ai-pipeline)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Run the application](#run-the-application)
- [API endpoints](#api-endpoints)
- [AI model configuration](#ai-model-configuration)
- [Security and data handling](#security-and-data-handling)
- [Development notes](#development-notes)
- [Future improvements](#future-improvements)

## Overview

Writing a tailored job application email for every opening takes time. A generic email often fails to connect a candidate's actual experience with the employer's requirements.

AI Job Outreach Agent addresses this by:

1. Accepting a candidate's PDF or DOCX resume.
2. Extracting a structured candidate profile from the resume.
3. Accepting a job description and extracting its role, skills, responsibilities, and qualifications.
4. Retrieving the resume passages most relevant to that specific job.
5. Supplying the candidate profile, job profile, and retrieved context to an LLM.
6. Generating a structured, personalized email draft that the candidate can edit and review.
7. Allowing the candidate to send the email explicitly through the application.

The goal is to ground generated content in the candidate's actual resume instead of inventing experience or producing a generic template.

## Key features

### Resume management

- Register and authenticate users.
- Upload PDF and DOCX resumes.
- Maintain multiple resume versions for different job applications.
- Select a default resume.
- View, download, update, and delete saved resumes.
- Keep resume records and processing cache scoped to the authenticated user.

### AI-powered resume analysis

- Extract text from PDF resumes with PyMuPDF.
- Process DOCX documents, including paragraph and table content.
- Split documents into section-aware chunks.
- Extract structured candidate information with Pydantic schemas.
- Capture contact information, skills, experience, projects, education, certifications, and achievements.
- Cache parsed profiles, chunks, and embeddings using the uploaded file's SHA-256 hash and model/pipeline metadata.

### Job description analysis

- Accept job descriptions as text.
- Split job descriptions into meaningful sections.
- Extract structured job information, including the advertised title, company, required skills, preferred skills, responsibilities, and qualifications.
- Process resume analysis and job description extraction concurrently.

### Retrieval-Augmented Generation (RAG)

- Generate embeddings for resume chunks.
- Embed a job-specific retrieval query built from the role, company, skills, responsibilities, and qualifications.
- Rank resume chunks using cosine similarity.
- Retrieve the top relevant passages and provide them as grounding context to the email-generation model.
- Reuse cached resume embeddings when the same resume file is processed again.

### Personalized email generation

- Generate a structured outreach email using candidate and job context.
- Match verified candidate skills and experience to the job requirements.
- Keep employment experience and personal projects distinct.
- Preserve the advertised job title in the email subject.
- Avoid fabricated skills, achievements, contacts, and experience.
- Return an editable draft rather than sending automatically.

### Email review and delivery

- Edit the generated subject and email content in the React interface.
- Copy the draft.
- Send the email only after the user explicitly chooses to do so.
- Configure SMTP delivery through environment variables; the console email backend can be used during local development.

## How it works

```mermaid
flowchart TD
    A[Candidate uploads PDF or DOCX resume] --> B[Extract resume text]
    B --> C[Section-aware splitting]
    C --> D[Structured candidate extraction with Pydantic]
    C --> E[Generate resume chunk embeddings]
    D --> F[Cache profile, chunks and embeddings]
    E --> F

    G[Candidate pastes job description] --> H[Split job description]
    H --> I[Structured job extraction]

    F --> J[Build job-specific retrieval query]
    I --> J
    J --> K[Generate query embedding]
    K --> L[Cosine similarity ranking]
    F --> L
    L --> M[Retrieve top relevant resume chunks]

    D --> N[LLM email generation]
    I --> N
    M --> N
    N --> O[Structured personalized email draft]
    O --> P[Review and edit in React]
    P --> Q{User chooses to send?}
    Q -- No --> R[Keep draft for review]
    Q -- Yes --> S[Send through configured email backend]
```

## RAG and AI pipeline

The RAG workflow is designed to make the generated email specific to both the candidate and the target position.

### 1. Document ingestion

- **PDF:** PyMuPDFLoader extracts page text.
- **DOCX:** python-docx extracts paragraphs and table cells.
- Unsupported or unreadable documents are rejected with a validation error.

### 2. Section-aware chunking

The `MultiHeaderSplitter` identifies common resume and job-description headings such as Summary, Skills, Experience, Projects, Education, Requirements, and Responsibilities.

Long sections are divided into smaller overlapping chunks using LangChain text splitters. The section name is retained in each chunk's metadata so retrieved passages preserve their context.

Default chunk settings:

| Setting | Default |
|---|---:|
| Chunk size | 1,200 characters |
| Chunk overlap | 150 characters |
| Maximum resume extraction text | 40,000 characters |
| Maximum job description extraction text | 30,000 characters |
| Resume retrieval top-k | 5 |

These values can be adjusted through environment variables.

### 3. Structured extraction

LangChain prompts and Pydantic models are used to extract validated data from both documents.

- `ResumeProfile` represents the candidate's identity, contact details, skills, experience, projects, education, and achievements.
- `JobDescriptionProfile` represents the advertised role, employer, skills, responsibilities, and qualifications.
- `OutreachEmail` represents the generated subject, greeting, email body, closing, candidate identity, and recipient.

The extraction prompts instruct the model to use only facts present in the source documents.

### 4. Embeddings and retrieval

The application uses Ollama embeddings to vectorize resume chunks. For each job description, it builds a query from the job title, company, required and preferred skills, responsibilities, and qualifications.

The query embedding is compared with stored resume chunk embeddings using cosine similarity. The highest-ranked passages are selected as context for generation.

Resume profiles, chunks, and embeddings are cached in the database using the user ID, resume SHA-256 hash, extraction model, embedding model, and pipeline version. This avoids repeating resume extraction and embedding work when the same resume is reused.

### 5. Context-grounded generation

The generation prompt receives:

- Structured candidate profile
- Structured job description profile
- Top retrieved resume passages
- Explicit recruiter/employer details supplied by the user

The LLM produces a Pydantic-validated email draft. The application then normalizes the subject, greeting, sender/recipient details, and signature before returning the result.

### 6. Workflow orchestration and LangGraph

LangGraph is included in the project's Python dependencies for graph-based AI workflow orchestration. The currently implemented resume-to-email execution path is composed from modular pipeline functions: resume processing and job-description extraction run concurrently, followed by retrieval and structured email generation. This modular design provides clear stages that can be migrated into LangGraph nodes and conditional edges as the workflow grows. The current implementation should therefore be understood as a modular RAG pipeline, with LangGraph available in the stack for graph orchestration rather than claiming that every stage already runs inside a LangGraph StateGraph.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript, Lucide React |
| Backend | Python, Django, Django REST Framework |
| Authentication | JWT, Simple JWT, token refresh and blacklist |
| AI framework / orchestration | LangChain; LangGraph dependency for graph-based workflow extension |
| LLM integration | Ollama, LangChain Ollama |
| Language models | Configurable Ollama chat model; default `qwen3.5:4b` |
| Embeddings | Ollama Embeddings; default `nomic-embed-text` |
| RAG | Document chunking, embeddings, cosine similarity, top-k retrieval |
| Structured output | Pydantic |
| Document processing | PyMuPDF, PyMuPDFLoader, python-docx |
| Database | PostgreSQL (SQLite fallback for local development) |
| Background/cache dependencies | Redis, Celery |
| Storage dependencies | boto3; Cloudflare R2-compatible configuration |
| API documentation | drf-spectacular, Swagger UI, ReDoc |
| Email | Django email backend / SMTP |
| DevOps | Docker-related dependencies, Git, GitHub Actions |

## Architecture

The repository is organized into three main application areas:

- **React frontend:** Authentication, resume library, job-description input, generated email preview, draft editing, and user-triggered email sending.
- **Django REST backend:** User accounts, JWT authentication, resume CRUD, document storage, API validation, and email delivery.
- **AI pipeline:** Resume extraction, job-description extraction, section-aware splitting, embeddings, similarity retrieval, structured LLM generation, and pipeline logging.

### High-level backend flow

```text
React frontend
    |
    | HTTP + JWT
    v
Django REST API
    |
    +---- Accounts
    |       +---- Registration
    |       +---- Login / token refresh
    |       +---- Current user / logout
    |
    +---- Resume management
    |       +---- Upload and validate
    |       +---- List / update / delete
    |       +---- Download / set default
    |
    +---- AI outreach pipeline
            +---- Resume processing and cache
            +---- Job description extraction
            +---- Embedding and retrieval
            +---- Personalized email generation
            +---- Structured response
    |
    v
PostgreSQL / local media / configured LLM and email provider
```

## Project structure

The main application layout:

```text
ai-job-outreach-agent/
├── accounts/
│   ├── models.py
│   ├── serializers.py
│   ├── urls.py
│   └── views.py
├── ai_job_agent/
│   ├── settings.py
│   ├── urls.py
│   ├── asgi.py
│   └── pipelines/
│       ├── email_pipeline.py
│       ├── job_description_pipeline.py
│       ├── resume_pipeline.py
│       ├── schemas.py
│       ├── splitters.py
│       ├── llm.py
│       └── observability.py
├── resumes/
│   ├── models.py
│   ├── urls.py
│   ├── views.py
│   └── ...
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── services/
│   │   └── App.jsx
│   ├── package.json
│   └── ...
├── .env.example
├── manage.py
├── requirements.txt
└── README.md
```

## Getting started

### Prerequisites

Install the following:

- Python 3.12 recommended
- Node.js and npm
- PostgreSQL (or use the configured SQLite development fallback)
- Ollama
- Git

Pull the default chat and embedding models:

```bash
ollama pull qwen3.5:4b
ollama pull nomic-embed-text
```

Ensure the Ollama service is running and reachable at the configured base URL (default: `http://localhost:11434`).

### 1. Clone the repository

```bash
git clone https://github.com/Anupamyadav7428/ai-job-outreach-agent.git
cd ai-job-outreach-agent
```

### 2. Set up the backend

Create and activate a virtual environment:

**Windows PowerShell**

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

**macOS / Linux**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Install dependencies:

```bash
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Create the environment file:

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux**

```bash
cp .env.example .env
```

Edit `.env` and configure your database, Django secret, Ollama models, and email credentials as needed.

Apply database migrations:

```bash
python manage.py migrate
```

Create an administrator account if required:

```bash
python manage.py createsuperuser
```

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
```

If the frontend requires an API base URL, configure it using the frontend's environment convention and point it to the Django server (default: `http://127.0.0.1:8000`).

## Environment configuration

The repository includes `.env.example`. Important variables include:

| Variable | Purpose | Example / default |
|---|---|---|
| `DJANGO_SECRET_KEY` | Django secret key | Set a unique secret |
| `DEBUG` | Development debug mode | `True` |
| `ALLOWED_HOSTS` | Allowed backend hosts | `localhost,127.0.0.1` |
| `DATABASE_URL` | Database connection | PostgreSQL URL |
| `CORS_ALLOWED_ORIGINS` | Allowed frontend origins | `http://localhost:5173` |
| `OLLAMA_BASE_URL` | Ollama server URL | `http://localhost:11434` |
| `OLLAMA_MODEL` | Chat model | `qwen3.5:4b` |
| `OLLAMA_EMBEDDING_MODEL` | Embedding model | `nomic-embed-text` |
| `RESUME_CHUNK_SIZE` | Resume/JD chunk size | `1200` |
| `RESUME_CHUNK_OVERLAP` | Chunk overlap | `150` |
| `RESUME_RETRIEVAL_TOP_K` | Retrieved resume chunks | `5` |
| `EMAIL_HOST` | SMTP host | `smtp.gmail.com` |
| `EMAIL_PORT` | SMTP port | `587` |
| `EMAIL_HOST_USER` | SMTP username | Your email |
| `EMAIL_HOST_PASSWORD` | SMTP/app password | Store securely |
| `DEFAULT_FROM_EMAIL` | Sender address | Your configured sender |

Additional optional variables for OpenAI, Cloudflare R2, Redis/Celery, Gmail OAuth, token encryption, and Tavily are documented in `.env.example`. Configure them only when using the corresponding integration.

**Security:** Never commit your real `.env`, API keys, SMTP credentials, database passwords, OAuth secrets, or token-encryption keys.

## Run the application

Start the Django development server from the repository root:

```bash
python manage.py runserver 8000
```

Start the React development server in another terminal:

```bash
cd frontend
npm run dev
```

Open the Vite URL printed in the terminal (typically `http://localhost:5173`).

### API documentation

Once the backend is running:

- Swagger UI: `http://127.0.0.1:8000/api/docs/`
- ReDoc: `http://127.0.0.1:8000/api/redoc/`
- OpenAPI schema: `http://127.0.0.1:8000/api/schema/`

## API endpoints

All API routes are prefixed with `/api/`. Protected endpoints use JWT authentication with the `Authorization: Bearer <access-token>` header.

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register/` | Register a user |
| POST | `/api/auth/login/` | Obtain JWT tokens |
| POST | `/api/auth/refresh/` | Refresh an access token |
| POST | `/api/auth/logout/` | Log out / blacklist refresh token |
| GET | `/api/auth/me/` | Retrieve authenticated user profile |

### Resume management and outreach

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/resumes/` | List the authenticated user's resumes |
| POST | `/api/resumes/` | Upload a resume |
| GET | `/api/resumes/{id}/` | Retrieve a resume |
| PUT / PATCH | `/api/resumes/{id}/` | Update a resume |
| DELETE | `/api/resumes/{id}/` | Delete a resume |
| GET | `/api/resumes/{id}/download/` | Download a resume |
| POST | `/api/resumes/{id}/set-default/` | Set the default resume |
| POST | `/api/resumes/{id}/generate-email/` | Generate a personalized email draft |
| POST | `/api/resumes/send-email/` | Send a reviewed email draft |

### Generate an outreach draft

Example request:

```http
POST /api/resumes/{id}/generate-email/
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "job_description": "Paste the complete job description here...",
  "employer_email": "recruiter@example.com"
}
```

The generation response contains the extracted resume profile, structured job description profile, generated email draft, and whether the resume-processing cache was used.

### Send an email

Email sending is a separate, explicit API action. The frontend allows the candidate to review and edit the draft before calling the send endpoint.

## AI model configuration

The default local model configuration is:

- Chat / extraction model: `qwen3.5:4b`
- Embedding model: `nomic-embed-text`
- Ollama URL: `http://localhost:11434`

The model factory in `ai_job_agent/pipelines/llm.py` centralizes chat and embedding configuration. Change the environment variables to switch supported Ollama models without changing the pipeline code.

An optional OpenAI dependency and configuration are present in the project for provider flexibility; the current default model factory uses Ollama.

## Security and data handling

- API access is authenticated using JWT.
- Resume records and resume-processing cache are scoped to the authenticated user.
- Uploaded files are validated before being accepted.
- Resume processing cache is keyed by the user's identity and document hash, with model and pipeline version metadata.
- Email generation does not send an email; sending is a separate user-triggered action.
- SMTP and external provider credentials are read from environment variables.
- In production, set `DEBUG=False`, configure `ALLOWED_HOSTS`, use HTTPS, and supply strong secrets.

## Development notes

- Resume and job-description extraction use structured Pydantic output.
- Resume extraction and job-description extraction are run concurrently.
- The resume-processing cache avoids repeating extraction and embedding for an unchanged resume.
- Retrieval uses cosine similarity over cached embeddings and selects a configurable top-k set of chunks.
- Pipeline logging can be configured using `PIPELINE_VERBOSE_OUTPUT`.
- The local SQLite fallback is intended for development; PostgreSQL is the configured production-style database option.

## Future improvements

Potential areas for continued development:

- Move the current modular AI pipeline into a LangGraph StateGraph with conditional routing and resumable workflow state.
- Add a dedicated vector database such as pgvector or another vector store when retrieval scale requires it.
- Add evaluation datasets for retrieval relevance and generated-email quality.
- Add asynchronous processing for large documents and long-running generation tasks.
- Add automated integration tests for the complete resume-to-email workflow.
- Add deployment documentation and production observability for the frontend, API, database, and AI provider.

## Author

**Anupam Yadav**

- GitHub: [Anupamyadav7428](https://github.com/Anupamyadav7428)
- LinkedIn: [anupam-yadav-680851280](https://www.linkedin.com/in/anupam-yadav-680851280)

## License

No license file was identified when this README was added. Add a `LICENSE` file if you intend to publish the project under an open-source license.
