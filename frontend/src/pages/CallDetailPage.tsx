import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import CallStatusBadge from "../components/CallStatusBadge";
import { AlertIcon, ChevronLeftIcon } from "../components/icons";
import TranscriptViewer from "../components/TranscriptViewer";
import type { CallDetail } from "../types";

export default function CallDetailPage() {
  const { id } = useParams();
  const callId = Number(id);
  const [call, setCall] = useState<CallDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getCall(callId)
      .then(setCall)
      .catch(() => setError("Failed to load call."));
  }, [callId]);

  if (error) {
    return (
      <div className="error-banner">
        <AlertIcon /> {error}
      </div>
    );
  }
  if (!call) {
    return (
      <div className="loading-block">
        <div className="skeleton" style={{ height: 100, borderRadius: 14 }} />
      </div>
    );
  }

  return (
    <div>
      <Link className="back-link" to="/campaigns">
        <ChevronLeftIcon width={14} height={14} /> Back
      </Link>
      <div className="page-header">
        <div>
          <h2 style={{ display: "flex", alignItems: "center", gap: 10 }}>
            Call #{call.id}
            <CallStatusBadge status={call.status} />
          </h2>
          <p style={{ textTransform: "capitalize" }}>{call.reason.replace("_", " ")}</p>
        </div>
      </div>

      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(3, minmax(140px, 1fr))" }}>
        <div className="stat-tile">
          <span className="stat-tile-label">Duration</span>
          <span className="stat-tile-value" style={{ fontSize: 20 }}>
            {call.duration_seconds ? `${Math.round(call.duration_seconds)}s` : "—"}
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile-label">Ended reason</span>
          <span className="stat-tile-value" style={{ fontSize: 16, textTransform: "capitalize" }}>
            {call.ended_reason?.replace(/-/g, " ") ?? "—"}
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile-label">Vapi call ID</span>
          <span style={{ fontSize: 12.5, fontFamily: "monospace", color: "var(--text-secondary)", wordBreak: "break-all" }}>
            {call.vapi_call_id}
          </span>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Summary</div>
        <p style={{ margin: 0, color: call.summary ? "var(--text-primary)" : "var(--text-muted)" }}>
          {call.summary || "No summary available yet."}
        </p>
      </div>
      <div className="card">
        <div className="card-title">Transcript</div>
        <TranscriptViewer transcript={call.transcript} />
      </div>
    </div>
  );
}
