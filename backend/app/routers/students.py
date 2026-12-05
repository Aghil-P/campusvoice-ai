from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..auth import current_teacher
from ..database import get_db
from ..models import Attendance, Call, Fee, Student
from ..serializers import attendance_info, call_info, fee_info, student_profile, student_summary

router = APIRouter(prefix="/students", tags=["students"], dependencies=[Depends(current_teacher)])


class StudentIn(BaseModel):
    roll_no: str
    name: str
    department: str
    semester: int
    email: str | None = None
    phone: str | None = None
    parent_name: str | None = None
    parent_phone: str | None = None
    cgpa: float | None = None


class AttendanceIn(BaseModel):
    subject: str
    total_classes: int
    attended_classes: int


class FeeIn(BaseModel):
    description: str
    amount: float
    paid_amount: float = 0
    due_date: date


def _get_student(db: Session, student_id: int) -> Student:
    student = db.get(Student, student_id)
    if not student:
        raise HTTPException(404, "Student not found")
    return student


@router.get("")
def list_students(
    q: str | None = None,
    department: str | None = None,
    max_attendance: float | None = None,
    has_pending_fee: bool = False,
    db: Session = Depends(get_db),
):
    stmt = select(Student).order_by(Student.roll_no)
    if q:
        stmt = stmt.where(or_(Student.name.ilike(f"%{q}%"), Student.roll_no.ilike(f"%{q}%")))
    if department:
        stmt = stmt.where(Student.department == department)
    students = db.scalars(stmt).all()
    if max_attendance is not None:
        students = [s for s in students if s.overall_attendance is not None and s.overall_attendance < max_attendance]
    if has_pending_fee:
        students = [s for s in students if s.pending_fee > 0]
    return [student_summary(s) for s in students]


@router.post("")
def create_student(body: StudentIn, db: Session = Depends(get_db)):
    student = Student(**body.model_dump())
    db.add(student)
    db.commit()
    return student_profile(student)


@router.get("/{student_id}")
def get_student(student_id: int, db: Session = Depends(get_db)):
    s = _get_student(db, student_id)
    calls = db.scalars(select(Call).where(Call.student_id == s.id).order_by(Call.created_at.desc())).all()
    return {
        **student_profile(s),
        "attendance": attendance_info(s),
        "fees": fee_info(s),
        "calls": [call_info(c) for c in calls],
    }


@router.put("/{student_id}")
def update_student(student_id: int, body: StudentIn, db: Session = Depends(get_db)):
    s = _get_student(db, student_id)
    for k, v in body.model_dump().items():
        setattr(s, k, v)
    db.commit()
    return student_profile(s)


@router.delete("/{student_id}")
def delete_student(student_id: int, db: Session = Depends(get_db)):
    db.delete(_get_student(db, student_id))
    db.commit()
    return {"ok": True}


# --- attendance ---

@router.post("/{student_id}/attendance")
def add_attendance(student_id: int, body: AttendanceIn, db: Session = Depends(get_db)):
    s = _get_student(db, student_id)
    db.add(Attendance(student_id=s.id, **body.model_dump()))
    db.commit()
    db.refresh(s)
    return attendance_info(s)


@router.put("/{student_id}/attendance/{row_id}")
def update_attendance(student_id: int, row_id: int, body: AttendanceIn, db: Session = Depends(get_db)):
    row = db.get(Attendance, row_id)
    if not row or row.student_id != student_id:
        raise HTTPException(404, "Attendance record not found")
    for k, v in body.model_dump().items():
        setattr(row, k, v)
    db.commit()
    return attendance_info(_get_student(db, student_id))


@router.delete("/{student_id}/attendance/{row_id}")
def delete_attendance(student_id: int, row_id: int, db: Session = Depends(get_db)):
    row = db.get(Attendance, row_id)
    if not row or row.student_id != student_id:
        raise HTTPException(404, "Attendance record not found")
    db.delete(row)
    db.commit()
    return {"ok": True}


# --- fees ---

@router.post("/{student_id}/fees")
def add_fee(student_id: int, body: FeeIn, db: Session = Depends(get_db)):
    s = _get_student(db, student_id)
    db.add(Fee(student_id=s.id, **body.model_dump()))
    db.commit()
    db.refresh(s)
    return fee_info(s)


@router.put("/{student_id}/fees/{fee_id}")
def update_fee(student_id: int, fee_id: int, body: FeeIn, db: Session = Depends(get_db)):
    fee = db.get(Fee, fee_id)
    if not fee or fee.student_id != student_id:
        raise HTTPException(404, "Fee record not found")
    for k, v in body.model_dump().items():
        setattr(fee, k, v)
    db.commit()
    return fee_info(_get_student(db, student_id))


@router.delete("/{student_id}/fees/{fee_id}")
def delete_fee(student_id: int, fee_id: int, db: Session = Depends(get_db)):
    fee = db.get(Fee, fee_id)
    if not fee or fee.student_id != student_id:
        raise HTTPException(404, "Fee record not found")
    db.delete(fee)
    db.commit()
    return {"ok": True}
