"""Short answers to knowledge-base questions, written by Claude from the retrieved passages only."""

import logging

import anthropic

from ..config import settings
from . import rag
from .summary import _get_client

log = logging.getLogger(__name__)

NO_ANSWER = "NO_ANSWER"

SYSTEM = f"""You answer questions from college staff using only the numbered passages from the college's own
documents that are given with each question. Reply with the answer alone in 1-3 plain sentences, no preamble,
no headings, and no mention of "the passages". If the passages do not contain the answer, reply with exactly
{NO_ANSWER} and nothing else; never use outside knowledge or guess."""


def _generate(question: str, passages: list[dict]) -> str | None:
    """Claude's answer, NO_ANSWER when the passages don't cover it, or None if Claude can't be reached."""
    context = "\n\n".join(f"[{i}] ({p['source']})\n{p['text']}" for i, p in enumerate(passages, 1))
    try:
        response = _get_client().beta.messages.create(
            model=settings.summary_model,
            max_tokens=16000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",  # re-run on a fallback model if the request is declined
            output_config={"effort": "low"},
            system=SYSTEM,
            messages=[{"role": "user", "content": f"<passages>\n{context}\n</passages>\n\nQuestion: {question}"}],
        )
    except anthropic.APIConnectionError:
        log.exception("Could not reach Claude API for knowledge answer")
        return None
    except anthropic.APIStatusError as e:
        log.error("Claude API error %s while answering: %s", e.status_code, e.message)
        return None
    except Exception:  # e.g. no credentials configured
        log.exception("Could not generate knowledge answer")
        return None

    if response.stop_reason == "refusal":
        log.warning("Knowledge answer request was declined")
        return None
    return "".join(b.text for b in response.content if b.type == "text").strip() or None


def answer_question(question: str) -> dict:
    """Answer only when at least one passage clears the confidence threshold.

    Returns {answer, generated, threshold, sources}: answer is None when nothing is confident enough or the
    passages don't contain it; generated is False when the best passage is shown because Claude was unavailable.
    """
    sources = rag.search(question)
    out = {"answer": None, "generated": False, "threshold": settings.rag_min_score, "sources": sources}
    if not sources:
        return out
    text = _generate(question, sources)
    if text is None:  # Claude unavailable: fall back to the best passage
        out["answer"] = sources[0]["text"]
    elif text != NO_ANSWER:
        out.update(answer=text, generated=True)
    return out
