"""AI-generated call summaries with Claude."""

import logging

import anthropic

from ..config import settings

log = logging.getLogger(__name__)

SYSTEM = """You summarize phone calls between a college's voice assistant and students or parents
(either the college called them, or they called the college).
Write a short summary for the teacher (3-5 sentences) covering: who answered, what was communicated,
questions asked and answers given, any commitments made (e.g. promised payment date), and any follow-up the
teacher should do. If the call did not connect or nothing meaningful was said, say so in one sentence.
Plain text only, no headings."""

_client: anthropic.Anthropic | None = None


def _get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        # Falls back to ANTHROPIC_API_KEY / `ant auth login` profile when not set in .env
        _client = anthropic.Anthropic(api_key=settings.anthropic_api_key or None)
    return _client


def summarize_call(transcript: str, reason: str, student_name: str) -> str | None:
    if not transcript.strip():
        return "The call did not produce a conversation (no answer or ended immediately)."
    try:
        response = _get_client().beta.messages.create(
            model=settings.summary_model,
            max_tokens=16000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",  # re-run on a fallback model if the request is declined
            output_config={"effort": "low"},
            system=SYSTEM,
            messages=[
                {
                    "role": "user",
                    "content": f"Student: {student_name}\nReason for call: {reason}\n\n<transcript>\n{transcript}\n</transcript>",
                }
            ],
        )
    except anthropic.APIConnectionError:
        log.exception("Could not reach Claude API for summary")
        return None
    except anthropic.APIStatusError as e:
        log.error("Claude API error %s while summarizing: %s", e.status_code, e.message)
        return None
    except Exception:  # e.g. no credentials configured
        log.exception("Could not generate call summary")
        return None

    if response.stop_reason == "refusal":
        log.warning("Summary request was declined")
        return None
    return "".join(b.text for b in response.content if b.type == "text").strip() or None
