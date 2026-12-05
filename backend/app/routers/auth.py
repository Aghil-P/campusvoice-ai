from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import create_token, current_teacher, verify_password
from ..database import get_db
from ..models import Teacher

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginIn(BaseModel):
    email: str
    password: str


@router.post("/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    teacher = db.scalar(select(Teacher).where(Teacher.email == body.email))
    if not teacher or not verify_password(body.password, teacher.password_hash):
        raise HTTPException(401, "Invalid email or password")
    return {"token": create_token(teacher), "name": teacher.name}


@router.get("/me")
def me(teacher: Teacher = Depends(current_teacher)):
    return {"id": teacher.id, "name": teacher.name, "email": teacher.email}
