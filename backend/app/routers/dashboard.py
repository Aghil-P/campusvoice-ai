from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..access import STUDENT_LOAD, scope_calls, scope_students
from ..auth import current_teacher
from ..database import get_db
from ..models import Call, Campaign, ClassGroup, Student, Teacher
from ..serializers import call_info, class_info

router = APIRouter(prefix="/dashboard", tags=["dashboard"], dependencies=[Depends(current_teacher)])


@router.get("")
def stats(user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    """Figures for the dashboard, limited to the teacher's own classes (admins: the whole college)."""
    students = db.scalars(scope_students(select(Student).options(*STUDENT_LOAD), user)).all()
    calls = scope_calls(select(Call), user).subquery()
    status_counts = dict(db.execute(select(calls.c.status, func.count()).group_by(calls.c.status)).all())
    recent = db.scalars(scope_calls(select(Call).order_by(Call.created_at.desc()).limit(10), user)).all()
    if user.is_admin:
        total_campaigns = db.scalar(select(func.count()).select_from(Campaign))
        classes = []
    else:
        total_campaigns = db.scalar(
            select(func.count(func.distinct(calls.c.campaign_id))).where(calls.c.campaign_id.is_not(None))
        )
        classes = [class_info(c) for c in user.classes]
    data = {
        "total_students": len(students),
        "low_attendance": sum(1 for s in students if s.overall_attendance is not None and s.overall_attendance < 75),
        "pending_fees": sum(1 for s in students if s.pending_fee > 0),
        "total_campaigns": total_campaigns,
        "call_status_counts": status_counts,
        "recent_calls": [call_info(c) for c in recent],
        "classes": classes,
    }
    if user.is_admin:
        data["total_teachers"] = db.scalar(select(func.count()).select_from(Teacher).where(Teacher.role == "teacher"))
        data["total_classes"] = db.scalar(select(func.count()).select_from(ClassGroup))
        data["unassigned_classes"] = db.scalar(select(func.count()).select_from(ClassGroup).where(ClassGroup.tutor_id.is_(None)))
    return data
