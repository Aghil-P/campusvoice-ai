"""Creating call records and placing them through Vapi."""

import logging

from sqlalchemy.orm import Session

from ..database import SessionLocal
from ..models import Call, Campaign, Student
from . import vapi

log = logging.getLogger(__name__)


def create_calls(
    db: Session, students: list[Student], reason: str, target: str, campaign: Campaign | None = None, message: str | None = None
) -> list[int]:
    """Create queued call records. Students without a phone number get a failed record."""
    calls = []
    for s in students:
        phone = s.parent_phone if target == "parent" else s.phone
        call = Call(
            student_id=s.id,
            campaign_id=campaign.id if campaign else None,
            reason=reason,
            target=target,
            message=message if message is not None else (campaign.message if campaign else None),
            phone=phone or "",
        )
        if not phone:
            call.status, call.error = "failed", f"No {target} phone number on record"
        db.add(call)
        calls.append(call)
    db.commit()
    return [c.id for c in calls if c.status == "queued"]


def place_calls(call_ids: list[int]) -> None:
    """Dial each queued call through Vapi. Runs in the background (own DB session)."""
    db = SessionLocal()
    try:
        for call_id in call_ids:
            call = db.get(Call, call_id)
            if not call or call.status != "queued":
                continue
            try:
                call.vapi_call_id = vapi.start_call(call.student, call.phone, call.reason, call.target, call.message)
            except Exception as e:  # keep going with the rest of the campaign
                log.exception("Failed to start call %s", call_id)
                call.status, call.error = "failed", str(e)
            db.commit()
    finally:
        db.close()
