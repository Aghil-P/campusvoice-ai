from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..access import STUDENT_LOAD, can_use_class, get_visible_student, scope_students
from ..auth import current_teacher, require_admin
from ..database import get_db
from ..models import Attendance, Call, ClassGroup, Fee, Student, Teacher
from ..phone import normalize_phone
from ..serializers import attendance_info, call_info, fee_info, student_profile, student_summary
from ..services import recordings

router = APIRouter(prefix="/students", tags=["students"], dependencies=[Depends(current_teacher)])


class StudentIn(BaseModel):
    roll_no: str
    name: str
    class_id: int | None = None
    # Taken from the class when class_id is given
    department: str | None = None
    semester: int | None = None
    email: str | None = None
    phone: str | None = None
    parent_name: str | None = None
    parent_phone: str | None = None
    cgpa: float | None = None

    @field_validator("phone", "parent_phone")
    @classmethod
    def _e164(cls, v: str | None) -> str | None:
        # Stored as E.164 so incoming caller IDs match
        return normalize_phone(v)


class AttendanceIn(BaseModel):
    subject: str
    total_classes: int
    attended_classes: int


class FeeIn(BaseModel):
    description: str
    amount: float
    paid_amount: float = 0
    due_date: date


def _apply(db: Session, user: Teacher, student: Student, body: StudentIn) -> None:
    """Copy the form onto the student, taking department and semester from the class."""
    if not can_use_class(db, user, body.class_id):
        raise HTTPException(403, "You can only add students to your own classes")
    data = body.model_dump()
    if body.class_id is not None:
        group = db.get(ClassGroup, body.class_id)
        data["department"], data["semester"] = group.department, group.semester
    elif not body.department or not body.semester:
        raise HTTPException(422, "Choose a class, or give a department and semester")
    for k, v in data.items():
        setattr(student, k, v)


def _roll_no_taken(db: Session, roll_no: str, student_id: int | None = None) -> bool:
    stmt = select(Student.id).where(Student.roll_no == roll_no)
    if student_id:
        stmt = stmt.where(Student.id != student_id)
    return db.scalar(stmt) is not None


@router.get("")
def list_students(
    q: str | None = None,
    department: str | None = None,
    class_id: int | None = None,
    max_attendance: float | None = None,
    has_pending_fee: bool = False,
    user: Teacher = Depends(current_teacher),
    db: Session = Depends(get_db),
):
    stmt = scope_students(select(Student).options(*STUDENT_LOAD).order_by(Student.roll_no), user)
    if q:
        stmt = stmt.where(or_(Student.name.ilike(f"%{q}%"), Student.roll_no.ilike(f"%{q}%")))
    if department:
        stmt = stmt.where(Student.department == department)
    if class_id:
        stmt = stmt.where(Student.class_id == class_id)
    students = db.scalars(stmt).all()
    if max_attendance is not None:
        students = [s for s in students if s.overall_attendance is not None and s.overall_attendance < max_attendance]
    if has_pending_fee:
        students = [s for s in students if s.pending_fee > 0]
    return [student_summary(s) for s in students]


@router.post("")
def create_student(body: StudentIn, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    if _roll_no_taken(db, body.roll_no):
        raise HTTPException(409, f"Roll no {body.roll_no} is already in use")
    student = Student()
    _apply(db, user, student, body)
    db.add(student)
    db.commit()
    db.refresh(student)
    return student_profile(student)


@router.get("/{student_id}")
def get_student(student_id: int, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    s = get_visible_student(db, user, student_id)
    calls = db.scalars(select(Call).where(Call.student_id == s.id).order_by(Call.created_at.desc())).all()
    return {
        **student_profile(s),
        "attendance": attendance_info(s),
        "fees": fee_info(s),
        "calls": [call_info(c) for c in calls],
    }


@router.put("/{student_id}")
def update_student(student_id: int, body: StudentIn, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    s = get_visible_student(db, user, student_id)
    if _roll_no_taken(db, body.roll_no, s.id):
        raise HTTPException(409, f"Roll no {body.roll_no} is already in use")
    _apply(db, user, s, body)
    db.commit()
    db.refresh(s)
    return student_profile(s)


@router.delete("/{student_id}")
def delete_student(student_id: int, user: Teacher = Depends(require_admin), db: Session = Depends(get_db)):
    student = get_visible_student(db, user, student_id)
    calls = list(student.calls)  # deleted with the student; their recordings go too
    db.delete(student)
    db.commit()
    for call in calls:
        recordings.delete(call)
    return {"ok": True}


# --- attendance ---

@router.post("/{student_id}/attendance")
def add_attendance(student_id: int, body: AttendanceIn, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    s = get_visible_student(db, user, student_id)
    db.add(Attendance(student_id=s.id, **body.model_dump()))
    db.commit()
    db.refresh(s)
    return attendance_info(s)


@router.put("/{student_id}/attendance/{row_id}")
def update_attendance(student_id: int, row_id: int, body: AttendanceIn, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    get_visible_student(db, user, student_id)
    row = db.get(Attendance, row_id)
    if not row or row.student_id != student_id:
        raise HTTPException(404, "Attendance record not found")
    for k, v in body.model_dump().items():
        setattr(row, k, v)
    db.commit()
    return attendance_info(get_visible_student(db, user, student_id))


@router.delete("/{student_id}/attendance/{row_id}")
def delete_attendance(student_id: int, row_id: int, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    get_visible_student(db, user, student_id)
    row = db.get(Attendance, row_id)
    if not row or row.student_id != student_id:
        raise HTTPException(404, "Attendance record not found")
    db.delete(row)
    db.commit()
    return {"ok": True}


# --- fees ---

@router.post("/{student_id}/fees")
def add_fee(student_id: int, body: FeeIn, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    s = get_visible_student(db, user, student_id)
    db.add(Fee(student_id=s.id, **body.model_dump()))
    db.commit()
    db.refresh(s)
    return fee_info(s)


@router.put("/{student_id}/fees/{fee_id}")
def update_fee(student_id: int, fee_id: int, body: FeeIn, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    get_visible_student(db, user, student_id)
    fee = db.get(Fee, fee_id)
    if not fee or fee.student_id != student_id:
        raise HTTPException(404, "Fee record not found")
    for k, v in body.model_dump().items():
        setattr(fee, k, v)
    db.commit()
    return fee_info(get_visible_student(db, user, student_id))


@router.delete("/{student_id}/fees/{fee_id}")
def delete_fee(student_id: int, fee_id: int, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    get_visible_student(db, user, student_id)
    fee = db.get(Fee, fee_id)
    if not fee or fee.student_id != student_id:
        raise HTTPException(404, "Fee record not found")
    db.delete(fee)
    db.commit()
    return {"ok": True}
