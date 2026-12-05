# CampusVoice AI

AI voice assistant that calls students/parents about attendance, fees and college updates.

- **backend/**: FastAPI, PostgreSQL (SQLAlchemy), Vapi (voice), Claude (call summaries), ChromaDB + Sentence Transformers (RAG)
- **frontend/**: React (Vite) teacher dashboard

## How it works

1. A teacher starts a call (student page), a campaign (select students → *Call selected*), or an automation rule fires (daily, or *Run now*).
2. The backend creates `calls` rows and dials each one via Vapi's `POST /call`, with an inline assistant config built for that student and reason.
3. During the call, Vapi's LLM (Claude, via Vapi) calls the backend tools at `POST /vapi/webhook`:
   - `get_student_profile`, `get_attendance`, `get_fee_status`: the student is resolved from the Vapi call id, so the assistant can only see the student being called.
   - `search_college_info`: RAG search over the uploaded documents in ChromaDB.
4. Vapi sends `status-update` and `end-of-call-report` to the same webhook. The backend stores the status, duration and transcript, then generates a summary with Claude (`claude-opus-5-5`).

Every webhook/tool request must carry the `X-Vapi-Secret` header. It is set in the assistant config the backend sends.

## Setup

### 1. PostgreSQL

Run it in Docker from the project root:

```bash
docker compose up -d      # start (data persists in the "pgdata" volume)
docker compose down       # stop
docker compose down -v    # stop and DELETE all data
```

This matches the default `DATABASE_URL` in `.env.example`. Tables are created automatically when the backend first starts.

### 2. Backend

```bash
copy .env.example .env          # in the project root; then fill in the values
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows
pip install -r requirements.txt
python seed.py                  # optional: sample students, rules and policy document
uvicorn app.main:app --reload
```

API docs: http://localhost:8000/docs

The first RAG use downloads the `all-MiniLM-L6-v2` embedding model (~90 MB).

### 3. Expose the backend to Vapi

Vapi must reach `/vapi/webhook` over the internet. For local development:

```bash
ngrok http 8000
```

Put the https URL in `PUBLIC_BASE_URL` in `.env` and restart the backend.

### Vapi dashboard

1. **API key:** copy your *private* key into `VAPI_API_KEY`.
2. **Phone number:** free Vapi numbers are US-only and inbound-only, so they can't place these calls. Import an outbound-capable number (e.g. Twilio with international calling to India enabled) under *Phone Numbers → Import*, then copy its ID into `VAPI_PHONE_NUMBER_ID`.
3. **Assistant (optional):** with `VAPI_ASSISTANT_ID` set, the saved assistant's voice and transcriber are used. The backend overrides its model, prompt, tools, greeting and server URL on every call, so you don't need to configure those in the dashboard. Without it, the backend sends a complete inline assistant.

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`.

## Configuration notes

- **Phone numbers** must be in E.164 format (e.g. `+919876543210`). The seed data uses a placeholder, `+910000000000`; edit students to put in real numbers before testing calls.
- **Voice LLM** (`VAPI_LLM_MODEL`) must be a Claude model that Vapi supports (e.g. `claude-sonnet-5`, `claude-haiku-5-5` for lower latency).
- **Summary model** (`SUMMARY_MODEL`) is called directly through the Anthropic SDK. It runs with low effort and server-side refusal fallback enabled.
- **Automation rules** run daily at `RULES_CRON_HOUR`. A student already called for the same reason within `RULE_COOLDOWN_DAYS` is skipped. The seeded rules start disabled.
