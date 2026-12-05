import { Link } from "react-router-dom";
import { api } from "../api";
import { CallsTable, ErrorText, useFetch } from "../components";

export default function Dashboard() {
  const { data, error } = useFetch(() => api.get("/dashboard"), [], 10000);
  if (error) return <ErrorText error={error} />;
  if (!data) return <p>Loading…</p>;
  const sc = data.call_status_counts;
  return (
    <>
      <h1>Dashboard</h1>
      <div className="stats">
        <Stat label="Students" value={data.total_students} to="/students" />
        <Stat label="Attendance below 75%" value={data.low_attendance} to="/students?low=1" />
        <Stat label="Pending fees" value={data.pending_fees} to="/students?fee=1" />
        <Stat label="Campaigns" value={data.total_campaigns} to="/campaigns" />
        <Stat label="Calls in progress" value={(sc.queued || 0) + (sc.ringing || 0) + (sc["in-progress"] || 0)} to="/calls" />
        <Stat label="Completed calls" value={sc.ended || 0} to="/calls?status=ended" />
      </div>
      <div className="card">
        <h3>Recent calls</h3>
        <CallsTable calls={data.recent_calls} />
      </div>
    </>
  );
}

function Stat({ label, value, to }) {
  return (
    <Link to={to} className="card stat">
      <div className="stat-value">{value}</div>
      <div className="muted">{label}</div>
    </Link>
  );
}
