"""Classes (programme + semester) and their class tutors. Everyone can list the classes they can see;
only admins create, change or delete them."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..auth import current_teacher, require_admin
from ..database import get_db
from ..models import ClassGroup, Student, Teacher
from ..serializers import class_info

router = APIRouter(prefix="/classes", tags=["classes"])


class ClassIn(BaseModel):
    name: str = Field(min_length=1)
    programme: str = Field(min_length=1)
    department: str = Field(min_length=1)
    semester: int = Field(ge=1, le=10)
    batch: str | None = None
    tutor_id: int | None = None


def _get(db: Session, class_id: int) -> ClassGroup:
    group = db.get(ClassGroup, class_id)
    if not group:
        raise HTTPException(404, "Class not found")
    return group


def _apply(db: Session, group: ClassGroup, body: ClassIn) -> None:
    clash = db.scalar(select(ClassGroup).where(ClassGroup.name == body.name.strip(), ClassGroup.id != (group.id or 0)))
    if clash:
        raise HTTPException(409, f"A class called {body.name} already exists")
    if body.tutor_id is not None and not db.get(Teacher, body.tutor_id):
        raise HTTPException(422, "Unknown class tutor")
    for k, v in body.model_dump().items():
        setattr(group, k, v.strip() if isinstance(v, str) else v)
    # Keep the students' department/semester in step with their class
    for s in group.students:
        s.department, s.semester = group.department, group.semester


@router.get("")
def list_classes(user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    stmt = select(ClassGroup).order_by(ClassGroup.department, ClassGroup.programme, ClassGroup.semester).options(
        selectinload(ClassGroup.tutor),
        selectinload(ClassGroup.students).options(selectinload(Student.attendance), selectinload(Student.fees)),
    )
    if not user.is_admin:
        stmt = stmt.where(ClassGroup.tutor_id == user.id)
    return [class_info(c) for c in db.scalars(stmt).all()]


@router.post("", dependencies=[Depends(require_admin)])
def create_class(body: ClassIn, db: Session = Depends(get_db)):
    group = ClassGroup()
    _apply(db, group, body)
    db.add(group)
    db.commit()
    db.refresh(group)
    return class_info(group)


@router.put("/{class_id}", dependencies=[Depends(require_admin)])
def update_class(class_id: int, body: ClassIn, db: Session = Depends(get_db)):
    group = _get(db, class_id)
    _apply(db, group, body)
    db.commit()
    return class_info(group)


@router.delete("/{class_id}", dependencies=[Depends(require_admin)])
def delete_class(class_id: int, db: Session = Depends(get_db)):
    group = _get(db, class_id)
    if db.scalar(select(Student.id).where(Student.class_id == group.id).limit(1)):
        raise HTTPException(400, "Move or remove this class's students before deleting it")
    db.delete(group)
    db.commit()
    return {"ok": True}
