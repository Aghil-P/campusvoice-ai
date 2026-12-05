from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import current_teacher
from ..database import get_db
from ..models import Call, Campaign, Student
from ..serializers import call_info, campaign_info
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
def start_call(body: CallIn, background: BackgroundTasks, db: Session = Depends(get_db)):
    student = db.get(Student, body.student_id)
    if not student:
        raise HTTPException(404, "Student not found")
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
    db: Session = Depends(get_db),
):
    stmt = select(Call).order_by(Call.created_at.desc()).limit(limit)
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
def get_call(call_id: int, db: Session = Depends(get_db)):
    call = db.get(Call, call_id)
    if not call:
        raise HTTPException(404, "Call not found")
    return call_info(call, with_transcript=True)


@router.post("/calls/{call_id}/summarize")
def regenerate_summary(call_id: int, db: Session = Depends(get_db)):
    call = db.get(Call, call_id)
    if not call:
        raise HTTPException(404, "Call not found")
    call.summary = summarize_call(call.transcript or "", call.reason, call.student.name if call.student else "Unknown caller")
    db.commit()
    return call_info(call, with_transcript=True)


# --- campaigns ---

@router.get("/campaigns")
def list_campaigns(db: Session = Depends(get_db)):
    return [campaign_info(c) for c in db.scalars(select(Campaign).order_by(Campaign.created_at.desc())).all()]


@router.post("/campaigns")
def create_campaign(body: CampaignIn, background: BackgroundTasks, db: Session = Depends(get_db)):
    students = db.scalars(select(Student).where(Student.id.in_(body.student_ids))).all()
    if not students:
        raise HTTPException(400, "No valid students selected")
    campaign = Campaign(name=body.name, reason=body.reason, target=body.target, message=body.message)
    db.add(campaign)
    db.flush()
    call_ids = create_calls(db, students, body.reason, body.target, campaign)
    background.add_task(place_calls, call_ids)
    db.refresh(campaign)
    return campaign_info(campaign)


@router.get("/campaigns/{campaign_id}")
def get_campaign(campaign_id: int, db: Session = Depends(get_db)):
    campaign = db.get(Campaign, campaign_id)
    if not campaign:
        raise HTTPException(404, "Campaign not found")
    return {**campaign_info(campaign), "calls": [call_info(c) for c in campaign.calls]}
