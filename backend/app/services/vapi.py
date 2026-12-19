"""Vapi integration: builds a per-call assistant and starts outbound calls."""

from datetime import date

import httpx

from ..config import settings
from ..models import Student

VAPI_URL = "https://api.vapi.ai"

REASON_TEXT = {
    "low_attendance": "the student's attendance is below the required level. Explain the current attendance, "
    "mention the subjects that are low, and encourage regular attendance.",
    "fee_due": "there is a pending fee payment. Explain the pending amount and due date, "
    "and politely remind them to pay before the due date.",
    "general": "to share a general update from the college.",
}

# Tools the assistant can call during the conversation. Which students a call may read is resolved
# server-side from the call id (the student called, or the students registered to the caller's number),
# so the model can never fetch any other student's data. roll_no only picks among those.
ROLL_NO = {
    "roll_no": {
        "type": "string",
        "description": "Roll number of the student, when more than one student is registered to the caller's number.",
    }
}
TOOLS = [
    ("get_student_profile", "Get the student's profile: name, roll number, department, semester, CGPA.", ROLL_NO, []),
    ("get_attendance", "Get the student's overall and subject-wise attendance.", ROLL_NO, []),
    ("get_fee_status", "Get the student's fee details: pending amount and due dates.", ROLL_NO, []),
    (
        "search_college_info",
        "Search official college documents (policies, attendance rules, academic calendar, notices, FAQs) "
        "to answer general questions about the college.",
        {"query": {"type": "string", "description": "The question to look up, in plain words."}},
        ["query"],
    ),
]


def _server() -> dict:
    return {
        "url": f"{settings.public_base_url.rstrip('/')}/vapi/webhook",
        "headers": {"X-Vapi-Secret": settings.vapi_webhook_secret},
    }


def _tools() -> list[dict]:
    return [
        {
            "type": "function",
            "function": {
                "name": name,
                "description": desc,
                "parameters": {"type": "object", "properties": props, "required": required},
            },
            "server": _server(),
        }
        for name, desc, props, required in TOOLS
    ]


GUIDELINES = """
Guidelines:
- This is a phone call: keep replies short, clear and conversational. Say amounts and dates in a natural spoken way.
- For general questions about college rules, policies, schedules or notices, use search_college_info and answer only
  from what it returns. If nothing relevant is found, say you don't have that information and suggest contacting the college office.
- Never share information about any student other than the one(s) named above.
- When the conversation is done and there are no more questions, thank them and say goodbye."""

STUDENT_DATA_RULE = "\n- Use get_attendance, get_fee_status and get_student_profile to fetch this student's real data. Never guess numbers."
INBOUND_DATA_RULE = (
    "\n- The record summary above is current; share it when asked. For subject-wise attendance, fee due dates and other "
    "details use get_attendance, get_fee_status and get_student_profile. Never guess numbers."
)


def _listener(student: Student, target: str) -> str:
    if target == "parent":
        return f"{student.parent_name or 'the parent'}, parent of {student.name}"
    return student.name


def _record_summary(s: Student) -> str:
    """One line of the student's record, given to the assistant when the call starts."""
    attendance = f"{s.overall_attendance}%" if s.overall_attendance is not None else "not recorded"
    class_name = s.class_group.name if s.class_group else f"{s.department}, semester {s.semester}"
    return (f"- {s.name} (roll number {s.roll_no}), {class_name}. Overall attendance: {attendance}. "
            f"Pending fees: {s.pending_fee:,.0f} rupees.")


def _intro() -> str:
    return f"You are a polite voice assistant for {settings.college_name}.\nToday's date is {date.today().isoformat()}.\n"


def build_inbound_assistant(students: list[Student], target: str) -> dict:
    """Assistant for an incoming call, given the students registered to the caller's number (may be none)."""
    first = f"thank you for calling {settings.college_name}. I'm the virtual assistant. How can I help you today?"
    if not students:
        prompt = _intro() + (
            "Someone has called the college from a phone number that is not registered for any student. "
            "Help them with general questions about the college. You cannot access any student records on this call; "
            "if they ask about a specific student, ask them to call from the phone number registered with the college "
            "or to contact the college office."
        ) + GUIDELINES
        tools = [t for t in _tools() if t["function"]["name"] == "search_college_info"]
        return _assemble(prompt, f"Hello, {first}", tools)

    records = "\n".join(_record_summary(s) for s in students)
    if len(students) == 1:
        s = students[0]
        greeting_name = s.parent_name if target == "parent" and s.parent_name else s.name
        who = f"You are speaking with {_listener(s, target)}. The college's record for this student:\n{records}\n"
    else:
        parent_names = {s.parent_name for s in students if s.parent_name}
        greeting_name = parent_names.pop() if target == "parent" and len(parent_names) == 1 else None
        who = (
            f"The caller's phone number is registered with the college as the {target}'s number for these students:\n"
            f"{records}\n"
            "If it is not clear which of them the caller is asking about, ask before sharing any details, and pass that "
            "student's roll_no to the tools.\n"
        )
    purpose = (
        "They have called the college. Help them with questions about the student's attendance, fees and academic "
        "details, and with general questions about the college."
    )
    hello = f"Hello {greeting_name}" if greeting_name else "Hello"
    return _assemble(_intro() + who + purpose + GUIDELINES + INBOUND_DATA_RULE, f"{hello}, {first}", _tools())


def build_assistant(student: Student, reason: str, target: str, message: str | None = None) -> dict:
    """Assistant config for an outbound call to a student or their parent."""
    greeting_name = student.parent_name if target == "parent" and student.parent_name else student.name
    who = f"You are speaking with {_listener(student, target)} (student roll number {student.roll_no}).\n"
    purpose = f"You are calling because {REASON_TEXT.get(reason, REASON_TEXT['general'])}"
    if message:
        purpose += f"\nAdditional information to convey: {message}"
    first = (f"Hello {greeting_name}, this is the virtual assistant from {settings.college_name}. "
             f"Is this a good time to talk for a minute?")
    return _assemble(_intro() + who + purpose + GUIDELINES + STUDENT_DATA_RULE, first, _tools())


def _assemble(prompt: str, first: str, tools: list[dict]) -> dict:
    assistant = {
        "name": "CampusVoice Assistant",
        "firstMessage": first,
        "model": {
            "provider": settings.vapi_llm_provider
            or ("anthropic" if settings.vapi_llm_model.startswith("claude") else "openai"),
            "model": settings.vapi_llm_model,
            "messages": [{"role": "system", "content": prompt}],
            "tools": tools,
        },
        "server": _server(),
        "serverMessages": ["status-update", "end-of-call-report", "tool-calls"],
        "endCallFunctionEnabled": True,
        # mp3 keeps recordings small and plays in every browser
        "artifactPlan": {"recordingEnabled": True, "recordingFormat": "mp3"},
    }
    if settings.vapi_voice_provider and settings.vapi_voice_id:
        assistant["voice"] = {"provider": settings.vapi_voice_provider, "voiceId": settings.vapi_voice_id}
    return assistant


def assistant_payload(assistant: dict) -> dict:
    """Either a full inline assistant, or the saved assistant (voice/transcriber) with per-call overrides."""
    if settings.vapi_assistant_id:
        overrides = {k: v for k, v in assistant.items() if k != "name"}
        return {"assistantId": settings.vapi_assistant_id, "assistantOverrides": overrides}
    return {"assistant": assistant}


def start_call(student: Student, phone: str, reason: str, target: str, message: str | None) -> str:
    """Start an outbound call and return the Vapi call id. Raises on failure."""
    if not settings.vapi_api_key or not settings.vapi_phone_number_id:
        raise RuntimeError("Vapi is not configured: set VAPI_API_KEY and VAPI_PHONE_NUMBER_ID in .env")
    body = {
        "phoneNumberId": settings.vapi_phone_number_id,
        "customer": {"number": phone, "name": student.name},
        **assistant_payload(build_assistant(student, reason, target, message)),
    }
    resp = httpx.post(
        f"{VAPI_URL}/call",
        json=body,
        headers={"Authorization": f"Bearer {settings.vapi_api_key}"},
        timeout=30,
    )
    if resp.status_code >= 400:
        raise RuntimeError(f"Vapi error {resp.status_code}: {resp.text[:500]}")
    return resp.json()["id"]
