import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { ErrorText, REASONS, StudentLink, StatusBadge, formatDate, formatDuration, useFetch } from "../components";

export default function CallDetail() {
  const { id } = useParams();
  const { data: c, error, reload } = useFetch(() => api.get(`/calls/${id}`), [id], 5000);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  if (error) return <ErrorText error={error} />;
  if (!c) return <p>Loading…</p>;

  const regenerate = async () => {
    setBusy(true);
    try {
      await api.post(`/calls/${id}/summarize`);
      reload();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>Call #{c.id}</h1>
        <StatusBadge status={c.status} />
      </div>
      <div className="card grid3">
        <div><div className="muted small">Student</div><StudentLink call={c} /></div>
        <div><div className="muted small">{c.direction === "inbound" ? "Caller" : "Called"}</div>{c.target} ({c.phone || "-"})</div>
        <div><div className="muted small">Reason</div>{REASONS[c.reason] || c.reason}</div>
        <div><div className="muted small">Started</div>{formatDate(c.created_at)}</div>
        <div><div className="muted small">Duration</div>{formatDuration(c.duration_seconds)}</div>
        <div><div className="muted small">Ended reason</div>{c.ended_reason || "-"}</div>
        {c.campaign_id && <div><div className="muted small">Campaign</div><Link to={`/campaigns/${c.campaign_id}`}>View campaign</Link></div>}
        {c.message && <div className="span3"><div className="muted small">Message</div>{c.message}</div>}
        {c.error && <div className="span3 error">{c.error}</div>}
      </div>

      <div className="card">
        <div className="page-head">
          <h3>AI summary</h3>
          {c.status === "ended" && (
            <button className="secondary" disabled={busy} onClick={regenerate}>{busy ? "Generating…" : "Regenerate"}</button>
          )}
        </div>
        <ErrorText error={actionError} />
        <p>{c.summary || <span className="muted">{c.status === "ended" ? "Summary is being generated…" : "Available after the call ends."}</span>}</p>
      </div>

      <div className="card">
        <h3>Transcript</h3>
        {c.transcript ? <pre className="transcript">{c.transcript}</pre> : <p className="muted">No transcript yet.</p>}
      </div>
    </>
  );
}
