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

# Tools the assistant can call during the conversation. Student identity is resolved
# server-side from the call id, so the model can never fetch another student's data.
TOOLS = [
    ("get_student_profile", "Get the student's profile: name, roll number, department, semester, CGPA.", {}),
    ("get_attendance", "Get the student's overall and subject-wise attendance.", {}),
    ("get_fee_status", "Get the student's fee details: pending amount and due dates.", {}),
    (
        "search_college_info",
        "Search official college documents (policies, attendance rules, academic calendar, notices, FAQs) "
        "to answer general questions about the college.",
        {"query": {"type": "string", "description": "The question to look up, in plain words."}},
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
                "parameters": {"type": "object", "properties": props, "required": list(props)},
            },
            "server": _server(),
        }
        for name, desc, props in TOOLS
    ]


GUIDELINES = """
Guidelines:
- This is a phone call: keep replies short, clear and conversational. Say amounts and dates in a natural spoken way.
- For general questions about college rules, policies, schedules or notices, use search_college_info and answer only
  from what it returns. If nothing relevant is found, say you don't have that information and suggest contacting the college office.
- Never share information about any student other than the one named above.
- When the conversation is done and there are no more questions, thank them and say goodbye."""

STUDENT_DATA_RULE = "\n- Use get_attendance, get_fee_status and get_student_profile to fetch this student's real data. Never guess numbers."


def _listener(student: Student, target: str) -> str:
    if target == "parent":
        return f"{student.parent_name or 'the parent'}, parent of {student.name}"
    return student.name


def build_assistant(
    student: Student | None, reason: str, target: str, message: str | None = None, inbound: bool = False
) -> dict:
    """Assistant config for one call. `student=None` means an unrecognised inbound caller."""
    intro = f"You are a polite voice assistant for {settings.college_name}.\nToday's date is {date.today().isoformat()}.\n"
    tools = _tools()

    if student is None:
        prompt = intro + (
            "Someone has called the college from a phone number that is not registered for any student. "
            "Help them with general questions about the college. You cannot access any student records on this call; "
            "if they ask about a specific student, ask them to call from the phone number registered with the college "
            "or to contact the college office."
        ) + GUIDELINES
        tools = [t for t in tools if t["function"]["name"] == "search_college_info"]
        first = f"Hello, thank you for calling {settings.college_name}. I'm the virtual assistant. How can I help you today?"
    else:
        greeting_name = student.parent_name if target == "parent" and student.parent_name else student.name
        who = f"You are speaking with {_listener(student, target)} (student roll number {student.roll_no}).\n"
        if inbound:
            purpose = (
                "They have called the college. Help them with questions about this student's attendance, fees and "
                "academic details, and with general questions about the college."
            )
            first = (f"Hello {greeting_name}, thank you for calling {settings.college_name}. "
                     f"I'm the virtual assistant. How can I help you today?")
        else:
            purpose = f"You are calling because {REASON_TEXT.get(reason, REASON_TEXT['general'])}"
            if message:
                purpose += f"\nAdditional information to convey: {message}"
            first = (f"Hello {greeting_name}, this is the virtual assistant from {settings.college_name}. "
                     f"Is this a good time to talk for a minute?")
        prompt = intro + who + purpose + GUIDELINES + STUDENT_DATA_RULE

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
