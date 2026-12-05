import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

export const REASONS = {
  low_attendance: "Low attendance",
  fee_due: "Fee due",
  general: "General update",
  inbound: "Incoming call",
};

export function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{status}</span>;
}

export function StudentLink({ call }) {
  return call.student_id
    ? <Link to={`/students/${call.student_id}`}>{call.student_name}</Link>
    : <span className="muted">Unknown caller</span>;
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="link" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ErrorText({ error }) {
  return error ? <p className="error">{error}</p> : null;
}

/** Fetch data from the API, optionally polling every `interval` ms. */
export function useFetch(fn, deps = [], interval = 0) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = () => fn().then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    load();
    if (!interval) return;
    const t = setInterval(load, interval);
    return () => clearInterval(t);
  }, deps);
  return { data, error, reload: load };
}

export function formatDuration(sec) {
  if (sec == null) return "-";
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
}

export function formatDate(iso) {
  return iso ? new Date(iso).toLocaleString() : "-";
}

export function CallsTable({ calls, showStudent = true }) {
  if (!calls?.length) return <p className="muted">No calls yet.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th>Date</th>
          {showStudent && <th>Student</th>}
          <th>Type</th>
          <th>Reason</th>
          <th>With</th>
          <th>Status</th>
          <th>Duration</th>
          <th>Summary</th>
        </tr>
      </thead>
      <tbody>
        {calls.map((c) => (
          <tr key={c.id}>
            <td><Link to={`/calls/${c.id}`}>{formatDate(c.created_at)}</Link></td>
            {showStudent && <td><StudentLink call={c} /></td>}
            <td>{c.direction === "inbound" ? "Incoming" : "Outgoing"}</td>
            <td>{REASONS[c.reason] || c.reason}</td>
            <td>{c.target}</td>
            <td><StatusBadge status={c.status} />{c.ended_reason && <div className="muted small">{c.ended_reason}</div>}</td>
            <td>{formatDuration(c.duration_seconds)}</td>
            <td className="summary-cell">{c.summary || c.error || <span className="muted">-</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Reason / target / message fields shared by single calls and campaigns. */
export function CallOptions({ value, onChange }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  const outboundReasons = Object.entries(REASONS).filter(([k]) => k !== "inbound");
  return (
    <>
      <label>Reason
        <select value={value.reason} onChange={set("reason")}>
          {outboundReasons.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label>Call
        <select value={value.target} onChange={set("target")}>
          <option value="parent">Parent</option>
          <option value="student">Student</option>
        </select>
      </label>
      <label>Additional message for the assistant to convey (optional)
        <textarea rows={3} value={value.message} onChange={set("message")}
          placeholder="e.g. Parent-teacher meeting on Saturday at 10 AM" />
      </label>
    </>
  );
}
