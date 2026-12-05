"""Automated outreach: evaluate rules and launch campaigns for matching students."""

import logging
from datetime import date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import SessionLocal
from ..models import AutomationRule, Call, Campaign, Student
from .calling import create_calls, place_calls

log = logging.getLogger(__name__)


def matching_students(db: Session, rule: AutomationRule) -> list[Student]:
    students = db.scalars(select(Student)).all()
    if rule.rule_type == "low_attendance":
        matched = [s for s in students if s.overall_attendance is not None and s.overall_attendance < rule.threshold]
    elif rule.rule_type == "fee_due":
        limit = date.today() + timedelta(days=int(rule.threshold))
        matched = [s for s in students if any(f.pending > 0 and f.due_date <= limit for f in s.fees)]
    else:
        return []

    # Skip students already called for this reason recently
    since = datetime.now() - timedelta(days=settings.rule_cooldown_days)
    recent = set(
        db.scalars(
            select(Call.student_id).where(
                Call.reason == rule.rule_type, Call.created_at >= since, Call.status != "failed"
            )
        )
    )
    return [s for s in matched if s.id not in recent]


def run_rule(db: Session, rule: AutomationRule) -> tuple[Campaign | None, list[int]]:
    """Create a campaign for the rule. Returns (campaign, call ids to dial)."""
    students = matching_students(db, rule)
    rule.last_run_at = datetime.now()
    if not students:
        db.commit()
        return None, []
    campaign = Campaign(
        name=f"Auto: {rule.name} ({date.today().isoformat()})",
        reason=rule.rule_type,
        target=rule.target,
        rule_id=rule.id,
    )
    db.add(campaign)
    db.flush()
    call_ids = create_calls(db, students, rule.rule_type, rule.target, campaign)
    return campaign, call_ids


def run_all_rules() -> None:
    """Scheduled job: run every enabled rule."""
    db = SessionLocal()
    try:
        for rule in db.scalars(select(AutomationRule).where(AutomationRule.enabled)).all():
            campaign, call_ids = run_rule(db, rule)
            log.info("Rule %s matched %d students", rule.name, len(call_ids))
            if call_ids:
                place_calls(call_ids)
    finally:
        db.close()
