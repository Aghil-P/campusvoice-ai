import logging
import threading
from contextlib import asynccontextmanager

from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .auth import ensure_admin
from .config import settings
from .database import Base, SessionLocal, engine
from .migrations import upgrade
from .routers import auth, calls, classes, dashboard, knowledge, rules, students, teachers, vapi_webhook
from .services import rag
from .services.rules import run_all_rules

logging.basicConfig(level=logging.INFO)


def _ensure_admin() -> None:
    db = SessionLocal()
    try:
        ensure_admin(db)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    upgrade(engine)
    _ensure_admin()
    scheduler = BackgroundScheduler()
    scheduler.add_job(run_all_rules, "cron", hour=settings.rules_cron_hour, minute=0)
    scheduler.start()
    # Load the embedding model now, so the first question in a live call doesn't wait for it
    threading.Thread(target=rag.warm_up, daemon=True).start()
    yield
    scheduler.shutdown()


app = FastAPI(title="CampusVoice AI", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth, students, classes, teachers, calls, rules, knowledge, dashboard, vapi_webhook):
    app.include_router(r.router)


@app.get("/health")
def health():
    return {"ok": True}
