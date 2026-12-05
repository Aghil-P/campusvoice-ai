"""Single endpoint Vapi calls for tool calls, status updates and end-of-call reports."""

import hmac
import json
import logging
from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Body, Depends, Header, HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import SessionLocal, get_db
from ..models import Call, Student
from ..serializers import attendance_info, fee_info, student_profile
from ..services import rag, vapi
from ..services.summary import summarize_call

router = APIRouter(tags=["vapi"])
log = logging.getLogger(__name__)

STATUSES = {"queued", "ringing", "in-progress", "ended"}


def _run_tool(name: str, args: dict, call: Call | None) -> dict:
    if name == "search_college_info":
        results = rag.search(args.get("query", ""))
        return {"results": results} if results else {"results": [], "note": "No relevant documents found."}
    if call is None or call.student is None:
        return {"error": "This call is not linked to a student record."}
    student = call.student
    if name == "get_student_profile":
        return student_profile(student)
    if name == "get_attendance":
        return attendance_info(student)
    if name == "get_fee_status":
        return fee_info(student)
    return {"error": f"Unknown tool {name}"}


def _parse_time(value: str | None) -> datetime | None:
    return datetime.fromisoformat(value.replace("Z", "+00:00")) if value else None


def _handle_inbound(msg: dict, db: Session) -> dict:
    """Inbound call: identify the caller by phone number and return the assistant for this call."""
    vapi_call = msg.get("call") or {}
    number = (vapi_call.get("customer") or {}).get("number") or ""
    student = db.scalar(
        select(Student).where(or_(Student.parent_phone == number, Student.phone == number)).limit(1)
    ) if number else None
    target = "unknown" if student is None else ("parent" if student.parent_phone == number else "student")
    db.add(Call(
        student_id=student.id if student else None,
        direction="inbound",
        vapi_call_id=vapi_call.get("id"),
        reason="inbound",
        target=target,
        phone=number,
        status="ringing",
    ))
    db.commit()
    log.info("Inbound call from %s matched %s", number, student.name if student else "no student")
    return vapi.assistant_payload(vapi.build_assistant(student, "inbound", target, inbound=True))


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
                result = _run_tool(fn.get("name"), args, call)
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

    return {}
