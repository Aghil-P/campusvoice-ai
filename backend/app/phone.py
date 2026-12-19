"""Phone numbers: one stored format (E.164, e.g. +919876543210) so an incoming caller ID matches the record."""

import re

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .config import settings
from .models import Student

NATIONAL_LENGTH = 10  # digits in a national mobile number for DEFAULT_COUNTRY_CODE (10 for India)


def normalize_phone(raw: str | None) -> str | None:
    """'98765 43210', '098765-43210', '0091 9876543210' and '+91 98765 43210' all become '+919876543210'."""
    if not raw or not raw.strip():
        return None
    raw = raw.strip()
    digits = re.sub(r"\D", "", raw)
    if not digits:
        return None
    if raw.startswith("+"):
        return "+" + digits
    if digits.startswith("00"):
        return "+" + digits[2:]
    cc = settings.default_country_code
    if len(digits) == NATIONAL_LENGTH:
        return f"+{cc}{digits}"
    if len(digits) == NATIONAL_LENGTH + 1 and digits.startswith("0"):
        return f"+{cc}{digits[1:]}"
    return "+" + digits  # already includes a country code


def students_for_phone(db: Session, number: str | None) -> list[Student]:
    """Every student whose own or parent's number is this one (siblings can share a parent's number)."""
    number = normalize_phone(number)
    if not number:
        return []
    stmt = select(Student).where(or_(Student.parent_phone == number, Student.phone == number)).order_by(Student.roll_no)
    return list(db.scalars(stmt).all())


def caller_role(students: list[Student], number: str | None) -> str:
    """'parent' if the number is a parent's on record, 'student' if a student's own, else 'unknown'."""
    number = normalize_phone(number)
    if not students or not number:
        return "unknown"
    return "parent" if any(s.parent_phone == number for s in students) else "student"
