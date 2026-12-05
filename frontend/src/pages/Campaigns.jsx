import { Link } from "react-router-dom";
import { api } from "../api";
import { ErrorText, REASONS, StatusBadge, formatDate, useFetch } from "../components";

export default function Campaigns() {
  const { data, error } = useFetch(() => api.get("/campaigns"), [], 8000);
  return (
    <>
      <div className="page-head">
        <h1>Campaigns</h1>
        <p className="muted">Start a new campaign by selecting students on the Students page.</p>
      </div>
      <ErrorText error={error} />
      <div className="card">
        <table>
          <thead><tr><th>Name</th><th>Reason</th><th>To</th><th>Created</th><th>Progress</th><th>Status</th></tr></thead>
          <tbody>
            {data?.map((c) => (
              <tr key={c.id}>
                <td><Link to={`/campaigns/${c.id}`}>{c.name}</Link>{c.rule_id && <span className="muted small"> (automated)</span>}</td>
                <td>{REASONS[c.reason] || c.reason}</td>
                <td>{c.target}</td>
                <td>{formatDate(c.created_at)}</td>
                <td><Progress counts={c.status_counts} total={c.total_calls} /></td>
                <td><StatusBadge status={c.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {data?.length === 0 && <p className="muted">No campaigns yet.</p>}
      </div>
    </>
  );
}

export function Progress({ counts, total }) {
  const done = (counts.ended || 0) + (counts.failed || 0);
  return (
    <div>
      <div className="progress"><div style={{ width: total ? `${(done * 100) / total}%` : 0 }} /></div>
      <div className="muted small">
        {done}/{total} done
        {counts.failed ? ` · ${counts.failed} failed` : ""}
      </div>
    </div>
  );
}
