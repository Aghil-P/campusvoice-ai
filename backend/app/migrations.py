"""Bring an existing database up to date with the models.

`Base.metadata.create_all` creates missing tables but never alters existing ones, so columns added to
existing tables after the first release are added here. Every step checks first, so it is safe to run on
every start.
"""

import logging

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine

log = logging.getLogger(__name__)

# table -> [(column, DDL used to add it)]
NEW_COLUMNS = {
    "teachers": [
        ("staff_id", "staff_id VARCHAR(30) UNIQUE"),
        ("role", "role VARCHAR(10) NOT NULL DEFAULT 'teacher'"),
        ("department", "department VARCHAR(100)"),
        ("designation", "designation VARCHAR(100)"),
        ("phone", "phone VARCHAR(20)"),
        ("is_active", "is_active BOOLEAN NOT NULL DEFAULT TRUE"),
    ],
    "students": [
        ("class_id", "class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL"),
    ],
    "campaigns": [
        ("created_by_id", "created_by_id INTEGER REFERENCES teachers(id) ON DELETE SET NULL"),
    ],
    "calls": [
        ("recording_path", "recording_path VARCHAR(255)"),
    ],
}


def upgrade(engine: Engine) -> None:
    insp = inspect(engine)
    with engine.begin() as conn:
        for table, columns in NEW_COLUMNS.items():
            existing = {c["name"] for c in insp.get_columns(table)}
            for name, ddl in columns:
                if name not in existing:
                    log.info("Adding column %s.%s", table, name)
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {ddl}"))
        if "ix_students_class_id" not in {i["name"] for i in insp.get_indexes("students")}:
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_students_class_id ON students (class_id)"))
        # Teachers can now sign in with a staff ID alone, so email became optional
        email = next(c for c in insp.get_columns("teachers") if c["name"] == "email")
        if not email["nullable"] and engine.dialect.name == "postgresql":
            conn.execute(text("ALTER TABLE teachers ALTER COLUMN email DROP NOT NULL"))
        _normalize_student_phones(conn)


def _normalize_student_phones(conn) -> None:
    """Rewrite numbers typed as '98765 43210' etc. to E.164, so inbound calls can be matched to them."""
    from .phone import normalize_phone

    changed = 0
    for sid, phone, parent_phone in conn.execute(text("SELECT id, phone, parent_phone FROM students")).all():
        new_phone, new_parent = normalize_phone(phone), normalize_phone(parent_phone)
        if (new_phone, new_parent) != (phone, parent_phone):
            conn.execute(
                text("UPDATE students SET phone = :p, parent_phone = :pp WHERE id = :id"),
                {"p": new_phone, "pp": new_parent, "id": sid},
            )
            changed += 1
    if changed:
        log.info("Normalized phone numbers of %d students to E.164", changed)
