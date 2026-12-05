"""Plain-dict views of ORM objects, shared by the dashboard API and the voice-assistant tools."""

from .models import Call, Campaign, Student


def student_summary(s: Student) -> dict:
    return {
        "id": s.id,
        "roll_no": s.roll_no,
        "name": s.name,
        "department": s.department,
        "semester": s.semester,
        "phone": s.phone,
        "parent_name": s.parent_name,
        "parent_phone": s.parent_phone,
        "overall_attendance": s.overall_attendance,
        "pending_fee": s.pending_fee,
    }


def student_profile(s: Student) -> dict:
    return {
        **student_summary(s),
        "email": s.email,
        "cgpa": s.cgpa,
    }


def attendance_info(s: Student) -> dict:
    return {
        "overall_percentage": s.overall_attendance,
        "subjects": [
            {
                "id": a.id,
                "subject": a.subject,
                "attended_classes": a.attended_classes,
                "total_classes": a.total_classes,
                "percentage": a.percentage,
            }
            for a in s.attendance
        ],
    }


def fee_info(s: Student) -> dict:
    return {
        "total_pending": s.pending_fee,
        "fees": [
            {
                "id": f.id,
                "description": f.description,
                "amount": f.amount,
                "paid_amount": f.paid_amount,
                "pending": f.pending,
                "due_date": f.due_date.isoformat(),
            }
            for f in s.fees
        ],
    }


def call_info(c: Call, with_transcript: bool = False) -> dict:
    data = {
        "id": c.id,
        "student_id": c.student_id,
        "student_name": c.student.name if c.student else None,
        "campaign_id": c.campaign_id,
        "direction": c.direction,
        "reason": c.reason,
        "target": c.target,
        "message": c.message,
        "phone": c.phone,
        "status": c.status,
        "ended_reason": c.ended_reason,
        "duration_seconds": c.duration_seconds,
        "summary": c.summary,
        "error": c.error,
        "created_at": c.created_at.isoformat() if c.created_at else None,
        "ended_at": c.ended_at.isoformat() if c.ended_at else None,
    }
    if with_transcript:
        data["transcript"] = c.transcript
    return data


def campaign_info(c: Campaign) -> dict:
    counts: dict[str, int] = {}
    for call in c.calls:
        counts[call.status] = counts.get(call.status, 0) + 1
    total = len(c.calls)
    done = counts.get("ended", 0) + counts.get("failed", 0)
    return {
        "id": c.id,
        "name": c.name,
        "reason": c.reason,
        "message": c.message,
        "target": c.target,
        "rule_id": c.rule_id,
        "created_at": c.created_at.isoformat() if c.created_at else None,
        "total_calls": total,
        "status_counts": counts,
        "status": "completed" if total and done == total else ("running" if total else "empty"),
    }
