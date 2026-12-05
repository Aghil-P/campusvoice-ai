import { useParams } from "react-router-dom";
import { api } from "../api";
import { CallsTable, ErrorText, REASONS, StatusBadge, formatDate, useFetch } from "../components";
import { Progress } from "./Campaigns";

export default function CampaignDetail() {
  const { id } = useParams();
  const { data: c, error } = useFetch(() => api.get(`/campaigns/${id}`), [id], 5000);
  if (error) return <ErrorText error={error} />;
  if (!c) return <p>Loading…</p>;
  return (
    <>
      <div className="page-head">
        <h1>{c.name}</h1>
        <StatusBadge status={c.status} />
      </div>
      <div className="card grid3">
        <div><div className="muted small">Reason</div>{REASONS[c.reason] || c.reason}</div>
        <div><div className="muted small">Calling</div>{c.target}</div>
        <div><div className="muted small">Created</div>{formatDate(c.created_at)}</div>
        {c.message && <div className="span3"><div className="muted small">Message</div>{c.message}</div>}
        <div className="span3"><Progress counts={c.status_counts} total={c.total_calls} /></div>
      </div>
      <div className="card">
        <h3>Calls</h3>
        <CallsTable calls={c.calls} />
      </div>
    </>
  );
}
