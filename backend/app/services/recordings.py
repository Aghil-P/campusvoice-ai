"""Call recordings: downloaded from Vapi when a call ends and kept on the server's disk.

Vapi's own recording links are private or expire (presigned links last ~30 minutes), so each recording is
copied into `settings.recordings_dir` as `<call id>.<ext>` and served to the dashboard by the backend.
"""

import logging
from pathlib import Path

import httpx

from ..config import BACKEND_DIR, settings
from ..database import SessionLocal
from ..models import Call
from .vapi import VAPI_URL

log = logging.getLogger(__name__)

EXTENSIONS = {"audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav"}
MEDIA_TYPES = {"mp3": "audio/mpeg", "wav": "audio/wav"}


def recordings_dir() -> Path:
    path = Path(settings.recordings_dir)
    return path if path.is_absolute() else BACKEND_DIR / path


def recording_file(call: Call) -> Path | None:
    """The stored recording of a call, if it is on disk."""
    if not call.recording_path:
        return None
    path = recordings_dir() / call.recording_path
    return path if path.is_file() else None


def media_type(path: Path) -> str:
    return MEDIA_TYPES.get(path.suffix.lstrip("."), "application/octet-stream")


def _get(url: str, headers: dict | None = None) -> httpx.Response | None:
    try:
        resp = httpx.get(url, headers=headers, follow_redirects=True, timeout=120)
    except httpx.HTTPError as e:
        log.warning("Recording download failed: %s", e)
        return None
    if resp.status_code >= 400 or not resp.content:
        log.warning("Recording download returned %s", resp.status_code)
        return None
    return resp


def download(call: Call, presigned_url: str | None = None) -> bool:
    """Save the call's recording to disk and set `call.recording_path` (caller commits). True if saved.

    Tries the presigned link from the end-of-call report first, then Vapi's authenticated artifact endpoint
    (which also works for calls that ended long ago).
    """
    resp = _get(presigned_url) if presigned_url else None
    if resp is None and call.vapi_call_id and settings.vapi_api_key:
        resp = _get(f"{VAPI_URL}/call/{call.vapi_call_id}/mono-recording",
                    {"Authorization": f"Bearer {settings.vapi_api_key}"})
    if resp is None:
        return False
    content_type = resp.headers.get("content-type", "").split(";")[0].strip().lower()
    ext = EXTENSIONS.get(content_type) or ("mp3" if resp.content[:3] == b"ID3" or resp.content[:1] == b"\xff" else "wav")
    folder = recordings_dir()
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{call.id}.{ext}"
    (folder / name).write_bytes(resp.content)
    call.recording_path = name
    log.info("Saved recording of call %s (%d KB)", call.id, len(resp.content) // 1024)
    return True


def download_in_background(call_id: int, presigned_url: str | None) -> None:
    db = SessionLocal()
    try:
        call = db.get(Call, call_id)
        if call and download(call, presigned_url):
            db.commit()
    finally:
        db.close()


def delete(call: Call) -> None:
    path = recording_file(call)
    if path:
        path.unlink(missing_ok=True)
