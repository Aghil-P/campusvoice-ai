"""Single endpoint Vapi calls for tool calls, status updates and end-of-call reports."""

import hmac
import json
import logging
from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Body, Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..config import settings
from ..database import SessionLocal, get_db
from ..models import Call, Student
from ..phone import caller_role, normalize_phone, students_for_phone
from ..serializers import attendance_info, fee_info, student_profile
from ..services import rag, recordings, vapi
from ..services.summary import summarize_call

router = APIRouter(tags=["vapi"])
log = logging.getLogger(__name__)

STATUSES = {"queued", "ringing", "in-progress", "ended"}


def _call_students(db: Session, call: Call | None) -> list[Student]:
    """Students this call may read: the student called, or those registered to the caller's number."""
    if call is None:
        return []
    if call.direction == "inbound":
        return students_for_phone(db, call.phone)
    return [call.student] if call.student else []


def _pick_student(db: Session, call: Call | None, roll_no: str | None) -> Student | dict:
    """The student a tool call is about, or an error for the assistant."""
    students = _call_students(db, call)
    if not students:
        return {"error": "This call is not linked to a student record."}
    listed = [{"name": s.name, "roll_no": s.roll_no} for s in students]
    roll_no = (roll_no or "").strip().lower()
    if roll_no:
        student = next((s for s in students if s.roll_no.lower() == roll_no), None)
        if student is None:
            return {"error": "That roll number is not registered to this caller's phone number.", "students": listed}
    elif len(students) == 1:
        student = students[0]
    else:
        return {"error": "More than one student is registered to this number. Ask which one, then pass their roll_no.",
                "students": listed}
    if call.direction == "inbound" and call.student_id != student.id:
        call.student_id = student.id  # the inbound call is filed under the student the caller asked about
        db.commit()
    return student


def _run_tool(name: str, args: dict, call: Call | None, db: Session) -> dict:
    if name == "search_college_info":
        results = rag.search(args.get("query", ""))
        return {"results": results} if results else {"results": [], "note": "No relevant documents found."}
    student = _pick_student(db, call, args.get("roll_no"))
    if isinstance(student, dict):
        return student
    if name == "get_student_profile":
        return student_profile(student)
    if name == "get_attendance":
        return attendance_info(student)
    if name == "get_fee_status":
        return fee_info(student)
    return {"error": f"Unknown tool {name}"}


def _parse_time(value: str | None) -> datetime | None:
    return datetime.fromisoformat(value.replace("Z", "+00:00")) if value else None


def _register_inbound(vapi_call: dict, db: Session) -> tuple[Call, list[Student]]:
    """Record an incoming call, linked to the students registered to the caller's number."""
    raw_number = (vapi_call.get("customer") or {}).get("number") or ""
    number = normalize_phone(raw_number) or raw_number
    students = students_for_phone(db, number)
    call = Call(
        # With several matches (siblings), the call is filed under the first until the caller asks about one
        student_id=students[0].id if students else None,
        direction="inbound",
        vapi_call_id=vapi_call.get("id"),
        reason="inbound",
        target=caller_role(students, number),
        phone=number,
        status="ringing",
    )
    db.add(call)
    try:
        db.commit()
    except IntegrityError:  # another webhook for the same call recorded it first
        db.rollback()
        call = db.scalar(select(Call).where(Call.vapi_call_id == vapi_call.get("id")))
    log.info("Inbound call from %s matched %s", number, ", ".join(s.roll_no for s in students) or "no student")
    return call, students


def _handle_inbound(msg: dict, db: Session) -> dict:
    """assistant-request: Vapi asks which assistant should answer an incoming call."""
    call, students = _register_inbound(msg.get("call") or {}, db)
    return vapi.assistant_payload(vapi.build_inbound_assistant(students, call.target))


def _summarize_in_background(call_id: int) -> None:
    db = SessionLocal()
    try:
        call = db.get(Call, call_id)
        if call:
            name = call.student.name if call.student else "Unknown caller"
            call.summary = summarize_call(call.transcript or "", call.reason, name)
            db.commit()
    finally:
        db.close()


@router.post("/vapi/webhook")
def vapi_webhook(
    background: BackgroundTasks,
    payload: dict = Body(...),
    x_vapi_secret: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    if not hmac.compare_digest(x_vapi_secret or "", settings.vapi_webhook_secret):
        raise HTTPException(401, "Invalid webhook secret")

    msg = payload.get("message", {})
    msg_type = msg.get("type")
    vapi_call_id = (msg.get("call") or {}).get("id")
    call = db.scalar(select(Call).where(Call.vapi_call_id == vapi_call_id)) if vapi_call_id else None
    if call is None and vapi_call_id and (msg.get("call") or {}).get("type") == "inboundPhoneCall" \
            and msg_type != "assistant-request":
        # No assistant-request came (an assistant is attached to the number in Vapi): record the call now so
        # its status, transcript and student tools still work. Run setup_vapi.py to get the full student greeting.
        log.warning("Inbound call %s arrived without assistant-request; is an assistant attached to the number?",
                    vapi_call_id)
        call, _ = _register_inbound(msg["call"], db)

    if msg_type == "assistant-request":
        return _handle_inbound(msg, db)

    if msg_type == "tool-calls":
        results = []
        for tc in msg.get("toolCallList", []):
            fn = tc.get("function", {})
            args = fn.get("arguments") or {}
            if isinstance(args, str):
                args = json.loads(args or "{}")
            try:
                result = _run_tool(fn.get("name"), args, call, db)
            except Exception as e:
                log.exception("Tool %s failed", fn.get("name"))
                result = {"error": str(e)}
            results.append({"name": fn.get("name"), "toolCallId": tc.get("id"), "result": json.dumps(result)})
        return {"results": results}

    if call is None:
        return {}

    if msg_type == "status-update":
        if msg.get("status") in STATUSES and call.status != "ended":
            call.status = msg["status"]
            db.commit()

    elif msg_type == "end-of-call-report":
        artifact = msg.get("artifact") or {}
        started, ended = _parse_time(msg.get("startedAt")), _parse_time(msg.get("endedAt"))
        call.status = "ended"
        call.ended_reason = msg.get("endedReason")
        call.transcript = artifact.get("transcript") or msg.get("transcript")
        call.duration_seconds = int((ended - started).total_seconds()) if started and ended else msg.get("durationSeconds")
        call.ended_at = datetime.now()
        db.commit()
        background.add_task(_summarize_in_background, call.id)
        background.add_task(recordings.download_in_background, call.id, artifact.get("presignedMonoUrl"))

    return {}
