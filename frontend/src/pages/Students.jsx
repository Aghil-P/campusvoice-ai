import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { CallOptions, ErrorText, Modal, useFetch } from "../components";

const EMPTY_STUDENT = {
  roll_no: "", name: "", department: "", semester: 1, email: "", phone: "",
  parent_name: "", parent_phone: "", cgpa: "",
};

export default function Students() {
  const [params] = useSearchParams();
  const [q, setQ] = useState("");
  const [lowOnly, setLowOnly] = useState(params.get("low") === "1");
  const [feeOnly, setFeeOnly] = useState(params.get("fee") === "1");
  const [selected, setSelected] = useState(new Set());
  const [showCampaign, setShowCampaign] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (lowOnly) query.set("max_attendance", "75");
  if (feeOnly) query.set("has_pending_fee", "true");
  const { data: students, error, reload } = useFetch(() => api.get(`/students?${query}`), [q, lowOnly, feeOnly]);

  const toggle = (id) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };
  const toggleAll = () =>
    setSelected(selected.size === students?.length ? new Set() : new Set((students || []).map((s) => s.id)));

  return (
    <>
      <div className="page-head">
        <h1>Students</h1>
        <div className="row">
          <button className="secondary" onClick={() => setShowAdd(true)}>Add student</button>
          <button disabled={!selected.size} onClick={() => setShowCampaign(true)}>
            Call selected ({selected.size})
          </button>
        </div>
      </div>

      <div className="card row filters">
        <input placeholder="Search by name or roll no" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="check"><input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} /> Attendance below 75%</label>
        <label className="check"><input type="checkbox" checked={feeOnly} onChange={(e) => setFeeOnly(e.target.checked)} /> Pending fees</label>
      </div>

      <ErrorText error={error} />
      <div className="card">
        <table>
          <thead>
            <tr>
              <th><input type="checkbox" checked={!!students?.length && selected.size === students.length} onChange={toggleAll} /></th>
              <th>Roll no</th><th>Name</th><th>Department</th><th>Sem</th>
              <th>Attendance</th><th>Pending fee</th><th>Parent</th>
            </tr>
          </thead>
          <tbody>
            {students?.map((s) => (
              <tr key={s.id}>
                <td><input type="checkbox" checked={selected.has(s.id)} onChange={() => toggle(s.id)} /></td>
                <td>{s.roll_no}</td>
                <td><Link to={`/students/${s.id}`}>{s.name}</Link></td>
                <td>{s.department}</td>
                <td>{s.semester}</td>
                <td className={s.overall_attendance != null && s.overall_attendance < 75 ? "danger" : ""}>
                  {s.overall_attendance != null ? `${s.overall_attendance}%` : "-"}
                </td>
                <td className={s.pending_fee > 0 ? "danger" : ""}>₹{s.pending_fee.toLocaleString()}</td>
                <td>{s.parent_name}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {students?.length === 0 && <p className="muted">No students found.</p>}
      </div>

      {showCampaign && (
        <CampaignModal studentIds={[...selected]} onClose={() => setShowCampaign(false)} />
      )}
      {showAdd && (
        <StudentForm
          onClose={() => setShowAdd(false)}
          onSaved={() => { setShowAdd(false); reload(); }}
        />
      )}
    </>
  );
}

function CampaignModal({ studentIds, onClose }) {
  const [name, setName] = useState("");
  const [opts, setOpts] = useState({ reason: "general", target: "parent", message: "" });
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const submit = async () => {
    try {
      const c = await api.post("/campaigns", { name: name || "Campaign", ...opts, student_ids: studentIds });
      navigate(`/campaigns/${c.id}`);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <Modal title={`Start campaign for ${studentIds.length} student(s)`} onClose={onClose}>
      <label>Campaign name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. November fee reminder" /></label>
      <CallOptions value={opts} onChange={setOpts} />
      <ErrorText error={error} />
      <button onClick={submit}>Start calls</button>
    </Modal>
  );
}

export function StudentForm({ student, onClose, onSaved }) {
  const [form, setForm] = useState(student ? { ...EMPTY_STUDENT, ...student } : EMPTY_STUDENT);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async () => {
    const body = {
      ...Object.fromEntries(Object.keys(EMPTY_STUDENT).map((k) => [k, form[k] === "" ? null : form[k]])),
      semester: Number(form.semester),
      cgpa: form.cgpa === "" || form.cgpa == null ? null : Number(form.cgpa),
    };
    try {
      if (student) await api.put(`/students/${student.id}`, body);
      else await api.post("/students", body);
      onSaved();
    } catch (e) {
      setError(e.message);
    }
  };

  const field = (k, label, type = "text") => (
    <label key={k}>{label}<input type={type} value={form[k] ?? ""} onChange={set(k)} /></label>
  );

  return (
    <Modal title={student ? "Edit student" : "Add student"} onClose={onClose}>
      <div className="grid2">
        {field("roll_no", "Roll no")}
        {field("name", "Name")}
        {field("department", "Department")}
        {field("semester", "Semester", "number")}
        {field("email", "Email")}
        {field("phone", "Student phone (+91…)")}
        {field("parent_name", "Parent name")}
        {field("parent_phone", "Parent phone (+91…)")}
        {field("cgpa", "CGPA", "number")}
      </div>
      <ErrorText error={error} />
      <button onClick={submit}>Save</button>
    </Modal>
  );
}
