from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..access import can_see_student, get_visible_call, get_visible_student, scope_calls, scope_students
from ..auth import current_teacher
from ..database import get_db
from ..models import Call, Campaign, Student, Teacher
from ..serializers import call_info, campaign_info
from ..services import recordings
from ..services.calling import create_calls, place_calls
from ..services.summary import summarize_call

router = APIRouter(tags=["calls"], dependencies=[Depends(current_teacher)])

Reason = Literal["low_attendance", "fee_due", "general"]
Target = Literal["student", "parent"]


class CallIn(BaseModel):
    student_id: int
    reason: Reason = "general"
    target: Target = "parent"
    message: str | None = None


class CampaignIn(BaseModel):
    name: str
    reason: Reason = "general"
    target: Target = "parent"
    message: str | None = None
    student_ids: list[int]


# --- individual calls ---

@router.post("/calls")
def start_call(body: CallIn, background: BackgroundTasks, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    student = get_visible_student(db, user, body.student_id)
    call_ids = create_calls(db, [student], body.reason, body.target, message=body.message)
    if not call_ids:
        raise HTTPException(400, f"No {body.target} phone number on record for this student")
    background.add_task(place_calls, call_ids)
    return call_info(db.get(Call, call_ids[0]))


@router.get("/calls")
def list_calls(
    status: str | None = None,
    student_id: int | None = None,
    campaign_id: int | None = None,
    direction: str | None = None,
    limit: int = 200,
    user: Teacher = Depends(current_teacher),
    db: Session = Depends(get_db),
):
    stmt = scope_calls(select(Call).order_by(Call.created_at.desc()).limit(limit), user)
    if status:
        stmt = stmt.where(Call.status == status)
    if student_id:
        stmt = stmt.where(Call.student_id == student_id)
    if campaign_id:
        stmt = stmt.where(Call.campaign_id == campaign_id)
    if direction:
        stmt = stmt.where(Call.direction == direction)
    return [call_info(c) for c in db.scalars(stmt).all()]


@router.get("/calls/{call_id}")
def get_call(call_id: int, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    call = get_visible_call(db, user, call_id)
    return call_info(call, with_transcript=True)


@router.get("/calls/{call_id}/recording")
def get_recording(call_id: int, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    """The call's audio. Fetched from Vapi on first request if it was not saved when the call ended."""
    call = get_visible_call(db, user, call_id)
    path = recordings.recording_file(call)
    if path is None and call.status == "ended" and recordings.download(call):
        db.commit()
        path = recordings.recording_file(call)
    if path is None:
        raise HTTPException(404, "No recording for this call")
    return FileResponse(path, media_type=recordings.media_type(path), filename=f"call-{call.id}{path.suffix}")


@router.post("/calls/{call_id}/summarize")
def regenerate_summary(call_id: int, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    call = get_visible_call(db, user, call_id)
    call.summary = summarize_call(call.transcript or "", call.reason, call.student.name if call.student else "Unknown caller")
    db.commit()
    return call_info(call, with_transcript=True)


# --- campaigns ---

def _visible_calls(user: Teacher, campaign: Campaign) -> list[Call]:
    return [c for c in campaign.calls if user.is_admin or can_see_student(user, c.student)]


@router.get("/campaigns")
def list_campaigns(user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    """Admins see every campaign; teachers see the campaigns that called any of their students."""
    out = []
    for c in db.scalars(select(Campaign).order_by(Campaign.created_at.desc())).all():
        calls = _visible_calls(user, c)
        if user.is_admin or calls or c.created_by_id == user.id:
            out.append(campaign_info(c, calls))
    return out


@router.post("/campaigns")
def create_campaign(body: CampaignIn, background: BackgroundTasks, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    students = db.scalars(scope_students(select(Student).where(Student.id.in_(body.student_ids)), user)).all()
    if not students:
        raise HTTPException(400, "No valid students selected")
    if len(students) != len(set(body.student_ids)):
        raise HTTPException(403, "You can only call students of your own classes")
    campaign = Campaign(name=body.name, reason=body.reason, target=body.target, message=body.message, created_by_id=user.id)
    db.add(campaign)
    db.flush()
    call_ids = create_calls(db, students, body.reason, body.target, campaign)
    background.add_task(place_calls, call_ids)
    db.refresh(campaign)
    return campaign_info(campaign)


@router.get("/campaigns/{campaign_id}")
def get_campaign(campaign_id: int, user: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    campaign = db.get(Campaign, campaign_id)
    calls = _visible_calls(user, campaign) if campaign else []
    if not campaign or not (user.is_admin or calls or campaign.created_by_id == user.id):
        raise HTTPException(404, "Campaign not found")
    return {**campaign_info(campaign, calls), "calls": [call_info(c) for c in calls]}
