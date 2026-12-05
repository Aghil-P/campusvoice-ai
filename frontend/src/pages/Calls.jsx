import { useSearchParams } from "react-router-dom";
import { api } from "../api";
import { CallsTable, ErrorText, useFetch } from "../components";

const STATUSES = ["", "queued", "ringing", "in-progress", "ended", "failed"];

export default function Calls() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";
  const direction = params.get("direction") || "";
  const query = new URLSearchParams(Object.entries({ status, direction }).filter(([, v]) => v));
  const { data, error } = useFetch(() => api.get(`/calls?${query}`), [status, direction], 8000);

  const setFilter = (key) => (e) => {
    const next = Object.fromEntries(query);
    if (e.target.value) next[key] = e.target.value;
    else delete next[key];
    setParams(next);
  };

  return (
    <>
      <div className="page-head">
        <h1>Call History</h1>
        <div className="row">
          <select value={direction} onChange={setFilter("direction")}>
            <option value="">Incoming & outgoing</option>
            <option value="inbound">Incoming</option>
            <option value="outbound">Outgoing</option>
          </select>
          <select value={status} onChange={setFilter("status")}>
            {STATUSES.map((s) => <option key={s} value={s}>{s || "All statuses"}</option>)}
          </select>
        </div>
      </div>
      <ErrorText error={error} />
      <div className="card"><CallsTable calls={data} /></div>
    </>
  );
}
