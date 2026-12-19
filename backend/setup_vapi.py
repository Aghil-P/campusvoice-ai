"""Point a Vapi phone number at this backend so inbound calls are handled here.

Run again whenever PUBLIC_BASE_URL changes (e.g. a new ngrok/tunnel URL):
    python setup_vapi.py [phone-number-id]   (defaults to VAPI_PHONE_NUMBER_ID)
"""

import sys

import httpx

from app.config import settings
from app.services.vapi import VAPI_URL, _server


def main():
    phone_id = sys.argv[1] if len(sys.argv) > 1 else settings.vapi_phone_number_id
    if not settings.vapi_api_key or not phone_id:
        sys.exit("Set VAPI_API_KEY and VAPI_PHONE_NUMBER_ID in .env (or pass the phone number id).")

    # No assistant, squad or workflow on the number -> Vapi sends "assistant-request" to our server for every
    # inbound call, and the backend answers with an assistant that knows the caller's student records.
    resp = httpx.patch(
        f"{VAPI_URL}/phone-number/{phone_id}",
        json={"assistantId": None, "squadId": None, "workflowId": None, "server": _server()},
        headers={"Authorization": f"Bearer {settings.vapi_api_key}"},
        timeout=30,
    )
    if resp.status_code >= 400:
        sys.exit(f"Vapi error {resp.status_code}: {resp.text}")
    data = resp.json()
    server = data.get("server") or {}
    print(f"Phone number {data.get('number')} updated")
    print(f"  server url   : {server.get('url')}")
    print(f"  secret header: {'set' if 'X-Vapi-Secret' in (server.get('headers') or {}) else 'MISSING'}")
    print(f"  assistantId  : {data.get('assistantId')}")
    attached = [k for k in ("assistantId", "squadId", "workflowId") if data.get(k)]
    if attached:
        sys.exit(f"Still attached: {', '.join(attached)}. Remove it from the number in the Vapi dashboard, "
                 "otherwise Vapi never sends assistant-request for inbound calls.")
    print("OK: inbound calls will send assistant-request to the backend.")


if __name__ == "__main__":
    main()
