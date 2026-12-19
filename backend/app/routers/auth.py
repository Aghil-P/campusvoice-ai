import os

from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..auth import create_token, current_teacher, hash_password, verify_password
from ..config import settings
from ..database import get_db
from ..models import Teacher

router = APIRouter(prefix="/auth", tags=["auth"])
_google_transport = google_requests.Request()


class LoginIn(BaseModel):
    login: str  # staff ID or email
    password: str


class GoogleIn(BaseModel):
    credential: str  # ID token returned by Google Identity Services


def user_info(teacher: Teacher) -> dict:
    return {
        "id": teacher.id,
        "name": teacher.name,
        "email": teacher.email,
        "staff_id": teacher.staff_id,
        "role": teacher.role,
        "department": teacher.department,
        "designation": teacher.designation,
        "classes": [{"id": c.id, "name": c.name} for c in teacher.classes],
    }


def _session(teacher: Teacher, picture: str | None = None) -> dict:
    return {"token": create_token(teacher), **user_info(teacher), "picture": picture}


def _find_by_email(db: Session, email: str) -> Teacher | None:
    return db.scalar(select(Teacher).where(func.lower(Teacher.email) == email.strip().lower()))


def _find_by_login(db: Session, login: str) -> Teacher | None:
    key = login.strip().lower()
    return db.scalar(select(Teacher).where(or_(func.lower(Teacher.email) == key, func.lower(Teacher.staff_id) == key)))


@router.get("/config")
def auth_config():
    """Public: tells the login page which sign-in methods are available."""
    return {"google_client_id": settings.google_client_id or None}


@router.post("/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    teacher = _find_by_login(db, body.login)
    if not teacher or not verify_password(body.password, teacher.password_hash):
        raise HTTPException(401, "Invalid staff ID / email or password")
    if not teacher.is_active:
        raise HTTPException(403, "This account has been disabled. Contact your administrator.")
    return _session(teacher)


@router.post("/google")
async def google_login(body: GoogleIn, db: Session = Depends(get_db)):
    if not settings.google_client_id:
        raise HTTPException(400, "Google sign-in is not configured")
    try:
        info = await run_in_threadpool(
            id_token.verify_oauth2_token, body.credential, _google_transport, settings.google_client_id
        )
    except ValueError:
        raise HTTPException(401, "Invalid Google credential")
    if not info.get("email_verified"):
        raise HTTPException(401, "Your Google email address is not verified")

    email = info["email"].lower()
    teacher = _find_by_email(db, email)
    if teacher and not teacher.is_active:
        raise HTTPException(403, "This account has been disabled. Contact your administrator.")
    if not teacher:
        allowed = {d.strip().lower() for d in settings.google_allowed_domains.split(",") if d.strip()}
        if email.rsplit("@", 1)[-1] not in allowed:
            raise HTTPException(403, f"{email} does not have access. Ask an administrator to add you.")
        # Google-only account: a random password nobody knows, so password login stays closed
        teacher = Teacher(name=info.get("name") or email, email=email, password_hash=hash_password(os.urandom(32).hex()))
        db.add(teacher)
        db.commit()
        db.refresh(teacher)
    return _session(teacher, info.get("picture"))


@router.get("/me")
def me(teacher: Teacher = Depends(current_teacher)):
    return user_info(teacher)
