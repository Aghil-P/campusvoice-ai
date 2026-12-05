import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { CallOptions, CallsTable, ErrorText, Modal, useFetch } from "../components";
import { StudentForm } from "./Students";

export default function StudentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: s, error, reload } = useFetch(() => api.get(`/students/${id}`), [id], 8000);
  const [showCall, setShowCall] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [actionError, setActionError] = useState("");

  if (error) return <ErrorText error={error} />;
  if (!s) return <p>Loading…</p>;

  const run = (fn) => fn().then(reload).catch((e) => setActionError(e.message));
  const remove = async () => {
    if (!confirm(`Delete ${s.name} and all their records?`)) return;
    await api.del(`/students/${id}`);
    navigate("/students");
  };

  return (
    <>
      <div className="page-head">
        <h1>{s.name} <span className="muted">({s.roll_no})</span></h1>
        <div className="row">
          <button className="secondary" onClick={() => setShowEdit(true)}>Edit</button>
          <button className="secondary danger-btn" onClick={remove}>Delete</button>
          <button onClick={() => setShowCall(true)}>Call now</button>
        </div>
      </div>
      <ErrorText error={actionError} />

      <div className="card grid3">
        <Info label="Department" value={s.department} />
        <Info label="Semester" value={s.semester} />
        <Info label="CGPA" value={s.cgpa ?? "-"} />
        <Info label="Student phone" value={s.phone || "-"} />
        <Info label="Parent" value={s.parent_name || "-"} />
        <Info label="Parent phone" value={s.parent_phone || "-"} />
      </div>

      <div className="card">
        <h3>Attendance — overall {s.attendance.overall_percentage ?? "-"}%</h3>
        <table>
          <thead><tr><th>Subject</th><th>Attended</th><th>Total</th><th>%</th><th></th></tr></thead>
          <tbody>
            {s.attendance.subjects.map((a) => (
              <tr key={a.id}>
                <td>{a.subject}</td><td>{a.attended_classes}</td><td>{a.total_classes}</td>
                <td className={a.percentage < 75 ? "danger" : ""}>{a.percentage}%</td>
                <td><button className="link" onClick={() => run(() => api.del(`/students/${id}/attendance/${a.id}`))}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <AddRow
          fields={[["subject", "Subject"], ["attended_classes", "Attended", "number"], ["total_classes", "Total", "number"]]}
          onAdd={(v) => run(() => api.post(`/students/${id}/attendance`, {
            subject: v.subject, attended_classes: Number(v.attended_classes), total_classes: Number(v.total_classes),
          }))}
        />
      </div>

      <div className="card">
        <h3>Fees — pending ₹{s.fees.total_pending.toLocaleString()}</h3>
        <table>
          <thead><tr><th>Description</th><th>Amount</th><th>Paid</th><th>Pending</th><th>Due date</th><th></th></tr></thead>
          <tbody>
            {s.fees.fees.map((f) => (
              <tr key={f.id}>
                <td>{f.description}</td><td>₹{f.amount.toLocaleString()}</td><td>₹{f.paid_amount.toLocaleString()}</td>
                <td className={f.pending > 0 ? "danger" : ""}>₹{f.pending.toLocaleString()}</td><td>{f.due_date}</td>
                <td><button className="link" onClick={() => run(() => api.del(`/students/${id}/fees/${f.id}`))}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <AddRow
          fields={[["description", "Description"], ["amount", "Amount", "number"], ["paid_amount", "Paid", "number"], ["due_date", "Due date", "date"]]}
          onAdd={(v) => run(() => api.post(`/students/${id}/fees`, {
            description: v.description, amount: Number(v.amount), paid_amount: Number(v.paid_amount || 0), due_date: v.due_date,
          }))}
        />
      </div>

      <div className="card">
        <h3>Communication history</h3>
        <CallsTable calls={s.calls} showStudent={false} />
      </div>

      {showCall && <CallModal student={s} onClose={() => setShowCall(false)} onDone={() => { setShowCall(false); reload(); }} />}
      {showEdit && <StudentForm student={s} onClose={() => setShowEdit(false)} onSaved={() => { setShowEdit(false); reload(); }} />}
    </>
  );
}

function Info({ label, value }) {
  return <div><div className="muted small">{label}</div><div>{value}</div></div>;
}

function AddRow({ fields, onAdd }) {
  const [v, setV] = useState({});
  return (
    <div className="row add-row">
      {fields.map(([k, label, type]) => (
        <input key={k} type={type || "text"} placeholder={label} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
      ))}
      <button className="secondary" onClick={() => { onAdd(v); setV({}); }}>Add</button>
    </div>
  );
}

function CallModal({ student, onClose, onDone }) {
  const [opts, setOpts] = useState({ reason: "general", target: "parent", message: "" });
  const [error, setError] = useState("");
  const submit = async () => {
    try {
      await api.post("/calls", { student_id: student.id, ...opts });
      onDone();
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <Modal title={`Call about ${student.name}`} onClose={onClose}>
      <CallOptions value={opts} onChange={setOpts} />
      <ErrorText error={error} />
      <button onClick={submit}>Start call</button>
    </Modal>
  );
}
