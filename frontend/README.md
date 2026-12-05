# Outreach AI frontend

A responsive React + Vite interface for the Django AI Job Outreach API. The UI uses a dark glassmorphism visual system with soft violet/cyan accents.

## Features

- Email/password registration and sign-in using the existing JWT endpoints
- Automatic access-token refresh and sign-out
- Resume library: upload PDF, select a saved version, set a default, and delete
- Job-description editor with character counter
- AI outreach generation using the selected resume ID
- Editable email subject and message, skill-match chips, and personalization notes
- Copy-to-clipboard; the application never sends email
- Responsive desktop, tablet, and mobile layouts

## Run locally

From the repository root:

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

The Vite app runs at http://localhost:5173. Set `VITE_API_BASE_URL` in `.env` if Django runs somewhere else:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api
```

Run the Django API in a separate terminal:

```bash
# from the repository root, with your Python environment activated
python manage.py migrate
python manage.py runserver
```

The backend's default CORS configuration already allows `http://localhost:5173`. If you change the frontend origin, add it to `CORS_ALLOWED_ORIGINS` in the backend environment.

## Production build

```bash
npm run build
npm run preview
```

Deploy the `frontend/dist` directory to a static hosting provider and set `VITE_API_BASE_URL` to the deployed Django API URL before building.

## API routes used

| Purpose | Method | Endpoint |
|---|---|---|
| Register | POST | `/auth/register/` |
| Sign in | POST | `/auth/login/` |
| Refresh JWT | POST | `/auth/refresh/` |
| Current user | GET | `/auth/me/` |
| Sign out | POST | `/auth/logout/` |
| List/upload resumes | GET / POST | `/resumes/` |
| Delete resume | DELETE | `/resumes/{id}/` |
| Set default resume | POST | `/resumes/{id}/set-default/` |
| Generate draft | POST | `/resumes/{id}/generate-email/` |

The API requires an authenticated account for resume operations. AI generation also requires the configured Ollama chat and embedding models to be running on the backend host.
