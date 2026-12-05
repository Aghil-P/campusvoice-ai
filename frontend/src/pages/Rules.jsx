import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { ErrorText, Modal, formatDate, useFetch } from "../components";

const TYPES = {
  low_attendance: { label: "Attendance below", unit: "%" },
  fee_due: { label: "Pending fee due within", unit: "days" },
};

export default function Rules() {
  const { data: rules, error, reload } = useFetch(() => api.get("/rules"), []);
  const [form, setForm] = useState({ name: "", rule_type: "low_attendance", threshold: 75, target: "parent" });
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const act = (fn) => fn().then(reload).catch((e) => setActionError(e.message));
  const save = (r, changes) => act(() => api.put(`/rules/${r.id}`, { ...r, ...changes }));
  const create = () =>
    act(async () => {
      await api.post("/rules", { ...form, threshold: Number(form.threshold), name: form.name || defaultName(form) });
      setForm({ ...form, name: "" });
    });
  const runNow = (r) =>
    act(async () => {
      const res = await api.post(`/rules/${r.id}/run`);
      setMessage(res.campaign ? `Started campaign "${res.campaign.name}" with ${res.campaign.total_calls} call(s).` : res.message);
    });
  const showPreview = async (r) => setPreview({ rule: r, students: await api.get(`/rules/${r.id}/preview`) });

  return (
    <>
      <div className="page-head">
        <h1>Automated Communication</h1>
        <p className="muted">Enabled rules run automatically every day. Students called for the same reason recently are skipped.</p>
      </div>
      <ErrorText error={error || actionError} />
      {message && <p className="notice">{message} <Link to="/campaigns">View campaigns</Link></p>}

      <div className="card">
        <table>
          <thead><tr><th>Name</th><th>Condition</th><th>Calls</th><th>Last run</th><th>Enabled</th><th></th></tr></thead>
          <tbody>
            {rules?.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>{TYPES[r.rule_type].label} {r.threshold} {TYPES[r.rule_type].unit}</td>
                <td>{r.target}</td>
                <td>{formatDate(r.last_run_at)}</td>
                <td><input type="checkbox" checked={r.enabled} onChange={(e) => save(r, { enabled: e.target.checked })} /></td>
                <td className="row">
                  <button className="link" onClick={() => showPreview(r)}>Preview</button>
                  <button className="link" onClick={() => confirm(`Run "${r.name}" now and start calls?`) && runNow(r)}>Run now</button>
                  <button className="link danger" onClick={() => confirm("Delete this rule?") && act(() => api.del(`/rules/${r.id}`))}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>New rule</h3>
        <div className="row add-row">
          <select value={form.rule_type} onChange={(e) => setForm({ ...form, rule_type: e.target.value, threshold: e.target.value === "fee_due" ? 7 : 75 })}>
            <option value="low_attendance">Attendance below (%)</option>
            <option value="fee_due">Fee due within (days)</option>
          </select>
          <input type="number" value={form.threshold} onChange={(e) => setForm({ ...form, threshold: e.target.value })} />
          <select value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })}>
            <option value="parent">Call parent</option>
            <option value="student">Call student</option>
          </select>
          <input placeholder={defaultName(form)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <button onClick={create}>Add rule</button>
        </div>
      </div>

      {preview && (
        <Modal title={`Would call ${preview.students.length} student(s)`} onClose={() => setPreview(null)}>
          <ul>
            {preview.students.map((s) => (
              <li key={s.id}>{s.name} ({s.roll_no}) — {s.overall_attendance}% · ₹{s.pending_fee.toLocaleString()} pending</li>
            ))}
          </ul>
          {!preview.students.length && <p className="muted">No students match right now.</p>}
        </Modal>
      )}
    </>
  );
}

function defaultName(f) {
  return `${TYPES[f.rule_type].label} ${f.threshold} ${TYPES[f.rule_type].unit}`;
}
