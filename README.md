# CampusVoice AI

An AI voice assistant for colleges. It phones students and parents about **attendance**, **fees** and **college updates**, answers their calls, and shows every call (transcript, recording and AI summary) on a teacher dashboard.

> New to this project? Read the full beginner guide: **[docs/CampusVoice_AI_Student_Guide.pdf](docs/CampusVoice_AI_Student_Guide.pdf)**. It covers the architecture diagrams, how each part works, step-by-step setup, troubleshooting and viva questions.

## What it uses

| Part | Technology |
|------|------------|
| Dashboard (frontend) | React + Vite + Tailwind |
| Server (backend) | Python + FastAPI |
| Database | PostgreSQL (runs in Docker) |
| Phone calls + voice AI | Vapi (with a Twilio phone number) |
| Call summaries | Claude (Anthropic API) |
| Answers from college documents | ChromaDB + Sentence Transformers (RAG) |

## How it works

1. A teacher clicks **Call** (or an automation rule runs every morning).
2. The backend asks **Vapi** to phone the parent or student.
3. During the call, the AI fetches real attendance and fee data from the backend.
4. When the call ends, the backend saves the transcript and recording, and **Claude** writes a short summary.

## Install first

- [Git](https://git-scm.com)
- [Python 3.11+](https://www.python.org/downloads/) (tick "Add python.exe to PATH")
- [Node.js LTS](https://nodejs.org)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [ngrok](https://ngrok.com) (only for real phone calls)

## Run it

**1. Get the code and settings**

```bash
git clone https://github.com/Aghil-P/campusvoice-ai.git
cd campusvoice-ai
copy .env.example .env        # macOS/Linux: cp .env.example .env
```

Open `.env` and set at least `JWT_SECRET`, `ADMIN_PASSWORD` and `VAPI_WEBHOOK_SECRET` (any long random text).

**2. Start the database** (Docker Desktop must be running)

```bash
docker compose up -d
```

**3. Start the backend** (terminal 1)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python seed.py                # adds demo data
uvicorn app.main:app --reload
```

Check it at http://localhost:8000/docs

**4. Start the frontend** (terminal 2)

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`.
Demo teacher: `SNDP-T001` / `teacher123`.

## Making real phone calls (optional)

1. Put your keys in `.env`: `VAPI_API_KEY`, `VAPI_PHONE_NUMBER_ID` (a Twilio number imported into Vapi) and `ANTHROPIC_API_KEY`.
2. Run `ngrok http 8000` and copy the https URL into `PUBLIC_BASE_URL` in `.env`.
3. Restart the backend, then run `python setup_vapi.py` inside `backend/`.
4. Put your own phone number on a student and click **Call**.

Phone numbers must look like `+919876543210`. The demo data uses fake numbers on purpose.

## Project folders

```
backend/    Python API, Vapi webhook, AI services, seed.py
frontend/   React dashboard
docs/       Student guide (PDF)
```

## Common problems

- **Database connection error:** start Docker Desktop, then run `docker compose up -d`.
- **Script activation blocked on Windows:** run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **Call status never updates:** ngrok isn't running, or `PUBLIC_BASE_URL` doesn't match the ngrok URL.
- **No call summary:** `ANTHROPIC_API_KEY` is missing or the account has no credit.

More fixes are in the [student guide](docs/CampusVoice_AI_Student_Guide.pdf).

> Never commit your `.env` file. It contains your secret API keys.
