from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    # Project-root .env, optionally overridden by backend/.env
    model_config = SettingsConfigDict(env_file=(BACKEND_DIR.parent / ".env", BACKEND_DIR / ".env"), extra="ignore")

    # App
    college_name: str = "SNDPYSS College, Perinthalmanna"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/campusvoice"
    frontend_origin: str = "http://localhost:5173"
    # Added to phone numbers saved without one, so they match incoming caller IDs (E.164)
    default_country_code: str = "91"
    jwt_secret: str = "change-me"
    jwt_expire_hours: int = 12
    admin_email: str = "admin@college.edu"
    admin_password: str = "admin123"

    # Google sign-in (optional). OAuth "Web application" client ID from Google Cloud Console.
    google_client_id: str = ""
    # Comma-separated email domains whose Google users get an account on first sign-in,
    # e.g. "college.edu". Empty: only emails that already belong to a teacher can sign in with Google.
    google_allowed_domains: str = ""

    # Vapi
    vapi_api_key: str = ""
    vapi_phone_number_id: str = ""
    vapi_assistant_id: str = ""  # optional: saved assistant whose voice/transcriber settings are used
    vapi_webhook_secret: str = "change-me-too"
    public_base_url: str = "http://localhost:8000"  # must be reachable by Vapi (e.g. ngrok URL)
    vapi_llm_model: str = "gpt-6-luna"  # model Vapi runs for the live conversation
    vapi_llm_provider: str = ""  # optional; inferred from the model name when empty (claude-* -> anthropic)
    vapi_voice_provider: str = ""  # optional, e.g. "vapi"
    vapi_voice_id: str = ""  # optional, e.g. "Elliot"
    recordings_dir: str = "./recordings"  # call recordings downloaded from Vapi (relative to backend/)

    # Claude (call summaries)
    anthropic_api_key: str = ""
    summary_model: str = "claude-opus-5-5"

    # RAG
    chroma_dir: str = "./chroma_data"
    embedding_model: str = "all-MiniLM-L6-v2"
    rag_min_score: float = 0.3  # passages below this cosine similarity are ignored (dashboard + voice assistant)
    rag_top_k: int = 3  # most passages returned per search

    # Automation
    rules_cron_hour: int = 9  # daily run time for automation rules
    rule_cooldown_days: int = 7  # don't re-call a student for the same reason within N days


settings = Settings()
