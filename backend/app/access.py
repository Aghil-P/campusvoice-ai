"""Who may see what.

Admins see every student. A teacher sees only the students of the classes they are class tutor of,
and only the calls and campaigns that involve those students.
"""

from fastapi import HTTPException
from sqlalchemy import Select, select
from sqlalchemy.orm import Session, selectinload

from .models import Call, ClassGroup, Student, Teacher


def visible_class_ids(user: Teacher):
    """Subquery of class ids the user may see, or None for "all" (admins)."""
    if user.is_admin:
        return None
    return select(ClassGroup.id).where(ClassGroup.tutor_id == user.id)


def visible_student_ids(user: Teacher):
    """Subquery of student ids the user may see, or None for "all" (admins)."""
    class_ids = visible_class_ids(user)
    if class_ids is None:
        return None
    return select(Student.id).where(Student.class_id.in_(class_ids))


# Load what attendance / fee totals and class names need in a few queries instead of a few per student
STUDENT_LOAD = (selectinload(Student.attendance), selectinload(Student.fees), selectinload(Student.class_group))


def scope_students(stmt: Select, user: Teacher) -> Select:
    class_ids = visible_class_ids(user)
    return stmt if class_ids is None else stmt.where(Student.class_id.in_(class_ids))


def scope_calls(stmt: Select, user: Teacher) -> Select:
    student_ids = visible_student_ids(user)
    return stmt if student_ids is None else stmt.where(Call.student_id.in_(student_ids))


def can_see_student(user: Teacher, student: Student | None) -> bool:
    if user.is_admin:
        return True
    return bool(student and student.class_group and student.class_group.tutor_id == user.id)


def can_use_class(db: Session, user: Teacher, class_id: int | None) -> bool:
    """Whether the user may put a student in this class."""
    if class_id is None:
        return user.is_admin
    group = db.get(ClassGroup, class_id)
    return bool(group and (user.is_admin or group.tutor_id == user.id))


def get_visible_student(db: Session, user: Teacher, student_id: int) -> Student:
    """The student, or 404 when it doesn't exist or belongs to another teacher's class."""
    student = db.get(Student, student_id)
    if not student or not can_see_student(user, student):
        raise HTTPException(404, "Student not found")
    return student


def get_visible_call(db: Session, user: Teacher, call_id: int) -> Call:
    call = db.get(Call, call_id)
    if not call or not (user.is_admin or can_see_student(user, call.student)):
        raise HTTPException(404, "Call not found")
    return call
