"""Admin: manage teacher accounts (login IDs, passwords, roles) and which classes they tutor."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..auth import hash_password, require_admin
from ..database import get_db
from ..models import ClassGroup, Teacher
from ..serializers import teacher_info

router = APIRouter(prefix="/teachers", tags=["teachers"], dependencies=[Depends(require_admin)])


class TeacherIn(BaseModel):
    name: str = Field(min_length=1)
    staff_id: str = Field(min_length=2, max_length=30)
    email: str | None = None
    phone: str | None = None
    department: str | None = None
    designation: str | None = None
    role: Literal["admin", "teacher"] = "teacher"
    is_active: bool = True
    password: str | None = None  # required when creating; when updating, empty keeps the current one
    class_ids: list[int] = []  # classes this teacher is class tutor of


class PasswordIn(BaseModel):
    password: str = Field(min_length=6)


def _get(db: Session, teacher_id: int) -> Teacher:
    teacher = db.get(Teacher, teacher_id)
    if not teacher:
        raise HTTPException(404, "Teacher not found")
    return teacher


def _check_unique(db: Session, body: TeacherIn, teacher_id: int | None = None) -> None:
    conds = [func.lower(Teacher.staff_id) == body.staff_id.strip().lower()]
    if body.email:
        conds.append(func.lower(Teacher.email) == body.email.strip().lower())
    stmt = select(Teacher).where(or_(*conds))
    if teacher_id:
        stmt = stmt.where(Teacher.id != teacher_id)
    clash = db.scalar(stmt)
    if clash:
        same_id = (clash.staff_id or "").lower() == body.staff_id.strip().lower()
        raise HTTPException(409, f"{'Staff ID' if same_id else 'Email'} is already used by {clash.name}")


def _other_active_admins(db: Session, teacher_id: int) -> int:
    return db.scalar(
        select(func.count()).select_from(Teacher)
        .where(Teacher.role == "admin", Teacher.is_active, Teacher.id != teacher_id)
    )


def _apply(db: Session, teacher: Teacher, body: TeacherIn) -> None:
    data = body.model_dump(exclude={"password", "class_ids"})
    data["staff_id"] = body.staff_id.strip()
    data["email"] = body.email.strip().lower() if body.email and body.email.strip() else None
    for k in ("phone", "department", "designation"):
        data[k] = (data[k] or "").strip() or None
    for k, v in data.items():
        setattr(teacher, k, v)
    if body.password:
        if len(body.password) < 6:
            raise HTTPException(422, "Password must be at least 6 characters")
        teacher.password_hash = hash_password(body.password)
    # Class tutor assignments: this teacher becomes tutor of exactly these classes
    wanted = set(body.class_ids)
    for group in db.scalars(select(ClassGroup).where(or_(ClassGroup.id.in_(wanted), ClassGroup.tutor_id == teacher.id))):
        group.tutor = teacher if group.id in wanted else None


@router.get("")
def list_teachers(db: Session = Depends(get_db)):
    teachers = db.scalars(select(Teacher).order_by(Teacher.role, Teacher.name)).all()
    return [teacher_info(t) for t in teachers]


@router.post("")
def create_teacher(body: TeacherIn, db: Session = Depends(get_db)):
    if not body.password:
        raise HTTPException(422, "Set a password for the new account")
    _check_unique(db, body)
    teacher = Teacher(name=body.name)
    db.add(teacher)
    _apply(db, teacher, body)
    db.commit()
    db.refresh(teacher)
    return teacher_info(teacher)


@router.put("/{teacher_id}")
def update_teacher(teacher_id: int, body: TeacherIn, admin: Teacher = Depends(require_admin), db: Session = Depends(get_db)):
    teacher = _get(db, teacher_id)
    _check_unique(db, body, teacher.id)
    losing_admin = teacher.is_admin and teacher.is_active and (body.role != "admin" or not body.is_active)
    if losing_admin and not _other_active_admins(db, teacher.id):
        raise HTTPException(400, "There must be at least one active administrator")
    _apply(db, teacher, body)
    db.commit()
    db.refresh(teacher)
    return teacher_info(teacher)


@router.post("/{teacher_id}/password")
def reset_password(teacher_id: int, body: PasswordIn, db: Session = Depends(get_db)):
    teacher = _get(db, teacher_id)
    teacher.password_hash = hash_password(body.password)
    db.commit()
    return {"ok": True}


@router.delete("/{teacher_id}")
def delete_teacher(teacher_id: int, admin: Teacher = Depends(require_admin), db: Session = Depends(get_db)):
    teacher = _get(db, teacher_id)
    if teacher.id == admin.id:
        raise HTTPException(400, "You can't delete your own account")
    if teacher.is_admin and not _other_active_admins(db, teacher.id):
        raise HTTPException(400, "There must be at least one active administrator")
    db.delete(teacher)  # their classes become unassigned (tutor_id SET NULL)
    db.commit()
    return {"ok": True}
