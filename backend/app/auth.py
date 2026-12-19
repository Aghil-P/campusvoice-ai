import hashlib
import hmac
import os
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models import Teacher

_bearer = HTTPBearer()


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 200_000)
    return f"{salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    salt_hex, digest_hex = stored.split("$", 1)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), 200_000)
    return hmac.compare_digest(digest.hex(), digest_hex)


def create_token(teacher: Teacher) -> str:
    payload = {
        "sub": str(teacher.id),
        "exp": datetime.now(timezone.utc) + timedelta(hours=settings.jwt_expire_hours),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def current_teacher(
    creds: HTTPAuthorizationCredentials = Depends(_bearer), db: Session = Depends(get_db)
) -> Teacher:
    try:
        payload = jwt.decode(creds.credentials, settings.jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    teacher = db.get(Teacher, int(payload["sub"]))
    if not teacher or not teacher.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Unknown or disabled user")
    return teacher


def require_admin(teacher: Teacher = Depends(current_teacher)) -> Teacher:
    if not teacher.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only administrators can do this")
    return teacher


def ensure_admin(db: Session) -> None:
    """Make sure an administrator exists: promote ADMIN_EMAIL's account, or create it."""
    if db.scalar(select(Teacher).where(Teacher.role == "admin").limit(1)):
        return
    admin = db.scalar(select(Teacher).where(Teacher.email == settings.admin_email))
    if admin:
        admin.role, admin.is_active = "admin", True
        if not admin.staff_id and not db.scalar(select(Teacher).where(Teacher.staff_id == "admin")):
            admin.staff_id = "admin"
    else:
        db.add(Teacher(name="Admin", email=settings.admin_email, staff_id="admin", role="admin",
                       password_hash=hash_password(settings.admin_password)))
    db.commit()
