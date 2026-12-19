"""Plain-dict views of ORM objects, shared by the dashboard API and the voice-assistant tools."""

from .models import Call, Campaign, ClassGroup, Student, Teacher


def student_summary(s: Student) -> dict:
    return {
        "id": s.id,
        "roll_no": s.roll_no,
        "name": s.name,
        "department": s.department,
        "semester": s.semester,
        "class_id": s.class_id,
        "class_name": s.class_group.name if s.class_group else None,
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
        "class_tutor": s.class_group.tutor.name if s.class_group and s.class_group.tutor else None,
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
        # stored on disk, or still fetchable from Vapi (calls that ended before recordings were saved)
        "has_recording": bool(c.recording_path) or (c.status == "ended" and bool(c.vapi_call_id)),
        "error": c.error,
        "created_at": c.created_at.isoformat() if c.created_at else None,
        "ended_at": c.ended_at.isoformat() if c.ended_at else None,
    }
    if with_transcript:
        data["transcript"] = c.transcript
    return data


def campaign_info(c: Campaign, calls: list[Call] | None = None) -> dict:
    """`calls` limits the counts to the calls the viewer may see (default: all of the campaign's calls)."""
    calls = c.calls if calls is None else calls
    counts: dict[str, int] = {}
    for call in calls:
        counts[call.status] = counts.get(call.status, 0) + 1
    total = len(calls)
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


def class_info(c: ClassGroup) -> dict:
    attendance = [s.overall_attendance for s in c.students if s.overall_attendance is not None]
    return {
        "id": c.id,
        "name": c.name,
        "programme": c.programme,
        "department": c.department,
        "semester": c.semester,
        "batch": c.batch,
        "tutor_id": c.tutor_id,
        "tutor_name": c.tutor.name if c.tutor else None,
        "student_count": len(c.students),
        "avg_attendance": round(sum(attendance) / len(attendance), 1) if attendance else None,
        "low_attendance": sum(1 for a in attendance if a < 75),
        "pending_fees": sum(1 for s in c.students if s.pending_fee > 0),
    }


def teacher_info(t: Teacher) -> dict:
    return {
        "id": t.id,
        "name": t.name,
        "staff_id": t.staff_id,
        "email": t.email,
        "phone": t.phone,
        "role": t.role,
        "department": t.department,
        "designation": t.designation,
        "is_active": t.is_active,
        "classes": [{"id": c.id, "name": c.name} for c in t.classes],
    }
