from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import current_teacher
from ..database import get_db
from ..models import AutomationRule
from ..serializers import campaign_info, student_summary
from ..services.calling import place_calls
from ..services.rules import matching_students, run_rule

router = APIRouter(prefix="/rules", tags=["automation"], dependencies=[Depends(current_teacher)])


class RuleIn(BaseModel):
    name: str
    rule_type: Literal["low_attendance", "fee_due"]
    threshold: float  # attendance % for low_attendance, days before due date for fee_due
    target: Literal["student", "parent"] = "parent"
    enabled: bool = True


def _rule_out(r: AutomationRule) -> dict:
    return {
        "id": r.id,
        "name": r.name,
        "rule_type": r.rule_type,
        "threshold": r.threshold,
        "target": r.target,
        "enabled": r.enabled,
        "last_run_at": r.last_run_at.isoformat() if r.last_run_at else None,
    }


def _get_rule(db: Session, rule_id: int) -> AutomationRule:
    rule = db.get(AutomationRule, rule_id)
    if not rule:
        raise HTTPException(404, "Rule not found")
    return rule


@router.get("")
def list_rules(db: Session = Depends(get_db)):
    return [_rule_out(r) for r in db.scalars(select(AutomationRule).order_by(AutomationRule.id)).all()]


@router.post("")
def create_rule(body: RuleIn, db: Session = Depends(get_db)):
    rule = AutomationRule(**body.model_dump())
    db.add(rule)
    db.commit()
    return _rule_out(rule)


@router.put("/{rule_id}")
def update_rule(rule_id: int, body: RuleIn, db: Session = Depends(get_db)):
    rule = _get_rule(db, rule_id)
    for k, v in body.model_dump().items():
        setattr(rule, k, v)
    db.commit()
    return _rule_out(rule)


@router.delete("/{rule_id}")
def delete_rule(rule_id: int, db: Session = Depends(get_db)):
    db.delete(_get_rule(db, rule_id))
    db.commit()
    return {"ok": True}


@router.get("/{rule_id}/preview")
def preview_rule(rule_id: int, db: Session = Depends(get_db)):
    """Students who would be called if the rule ran now."""
    return [student_summary(s) for s in matching_students(db, _get_rule(db, rule_id))]


@router.post("/{rule_id}/run")
def run_rule_now(rule_id: int, background: BackgroundTasks, db: Session = Depends(get_db)):
    campaign, call_ids = run_rule(db, _get_rule(db, rule_id))
    if not campaign:
        return {"campaign": None, "message": "No students matched this rule."}
    background.add_task(place_calls, call_ids)
    db.refresh(campaign)
    return {"campaign": campaign_info(campaign)}
