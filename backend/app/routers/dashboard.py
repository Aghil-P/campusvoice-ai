from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import current_teacher
from ..database import get_db
from ..models import Call, Campaign, Student
from ..serializers import call_info

router = APIRouter(prefix="/dashboard", tags=["dashboard"], dependencies=[Depends(current_teacher)])


@router.get("")
def stats(db: Session = Depends(get_db)):
    students = db.scalars(select(Student)).all()
    status_counts = dict(db.execute(select(Call.status, func.count()).group_by(Call.status)).all())
    recent = db.scalars(select(Call).order_by(Call.created_at.desc()).limit(10)).all()
    return {
        "total_students": len(students),
        "low_attendance": sum(1 for s in students if s.overall_attendance is not None and s.overall_attendance < 75),
        "pending_fees": sum(1 for s in students if s.pending_fee > 0),
        "total_campaigns": db.scalar(select(func.count()).select_from(Campaign)),
        "call_status_counts": status_counts,
        "recent_calls": [call_info(c) for c in recent],
    }
