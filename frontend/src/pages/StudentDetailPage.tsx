import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import AttendanceBadge from "../components/AttendanceBadge";
import CallStatusBadge from "../components/CallStatusBadge";
import FeeStatusBadge from "../components/FeeStatusBadge";
import { AlertIcon, ChevronLeftIcon, PhoneIcon } from "../components/icons";
import { EmptyState } from "../components/Loading";
import type { AttendanceRecord, Call, FeeRecord, StudentDetail } from "../types";

export default function StudentDetailPage() {
  const { id } = useParams();
  const studentId = Number(id);
  const navigate = useNavigate();

  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [calls, setCalls] = useState<Call[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.getStudent(studentId),
      api.getStudentAttendance(studentId),
      api.getStudentFees(studentId),
      api.getStudentCalls(studentId),
    ])
      .then(([s, a, f, c]) => {
        setStudent(s);
        setAttendance(a);
        setFees(f);
        setCalls(c);
      })
      .catch(() => setError("Failed to load student details."));
  }, [studentId]);

  function callNow() {
    navigate("/campaigns/new", { state: { studentIds: [studentId] } });
  }

  if (error) {
    return (
      <div className="error-banner">
        <AlertIcon /> {error}
      </div>
    );
  }
  if (!student) {
    return (
      <div className="loading-block">
        <div className="skeleton" style={{ height: 100, borderRadius: 14 }} />
      </div>
    );
  }

  const latestAttendance = attendance[0];

  return (
    <div>
      <Link className="back-link" to="/students">
        <ChevronLeftIcon width={14} height={14} /> Back to students
      </Link>

      <div className="page-header">
        <div>
          <h2 style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {student.first_name} {student.last_name}
            {latestAttendance && <AttendanceBadge percent={latestAttendance.attendance_percent} />}
          </h2>
          <p>
            Roll No. {student.roll_number} &middot; Class {student.class_name} {student.section}
          </p>
        </div>
        <button onClick={callNow}>
          <PhoneIcon width={14} height={14} /> Call guardian now
        </button>
      </div>

      <div className="card">
        <div className="card-title">Guardians</div>
        {student.guardians.length === 0 ? (
          <EmptyState title="No guardians on file" />
        ) : (
          <ul className="guardian-list">
            {student.guardians.map((g) => (
              <li key={g.id}>
                <span>
                  <strong>{g.full_name}</strong> <span className="text-muted">({g.relation})</span>
                </span>
                <span className="pill-row">
                  <span className="text-secondary">{g.phone_number}</span>
                  {g.is_primary_contact && <span className="badge badge-blue">primary</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <div className="card-title">Attendance history</div>
        {attendance.length === 0 ? (
          <EmptyState title="No attendance records yet" />
        ) : (
          <div className="table-wrap" style={{ boxShadow: "none", border: "1px solid var(--border)" }}>
            <table>
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Overall</th>
                  <th>Subjects</th>
                </tr>
              </thead>
              <tbody>
                {attendance.map((a) => (
                  <tr key={a.id}>
                    <td className="text-secondary">
                      {a.period_start} &ndash; {a.period_end}
                    </td>
                    <td>
                      <AttendanceBadge percent={a.attendance_percent} />
                    </td>
                    <td className="text-secondary">
                      {a.subjects.map((s) => `${s.subject_name} ${s.attendance_percent.toFixed(0)}%`).join(", ") || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-title">Fees</div>
        {fees.length === 0 ? (
          <EmptyState title="No fee records" />
        ) : (
          <div className="table-wrap" style={{ boxShadow: "none", border: "1px solid var(--border)" }}>
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Due date</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {fees.map((f) => (
                  <tr key={f.id}>
                    <td style={{ textTransform: "capitalize" }}>{f.fee_type}</td>
                    <td className="text-secondary">{f.due_date}</td>
                    <td>
                      {f.amount_paid} / {f.amount_due}
                    </td>
                    <td>
                      <FeeStatusBadge status={f.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-title">Call history</div>
        {calls.length === 0 ? (
          <EmptyState title="No calls yet" description="Calls placed to this student's guardian will appear here." />
        ) : (
          <div className="table-wrap" style={{ boxShadow: "none", border: "1px solid var(--border)" }}>
            <table>
              <thead>
                <tr>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Duration</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {calls.map((c) => (
                  <tr key={c.id}>
                    <td style={{ textTransform: "capitalize" }}>{c.reason.replace("_", " ")}</td>
                    <td>
                      <CallStatusBadge status={c.status} />
                    </td>
                    <td className="text-secondary">{c.duration_seconds ? `${Math.round(c.duration_seconds)}s` : "—"}</td>
                    <td>
                      <Link to={`/calls/${c.id}`}>{c.summary ? c.summary.slice(0, 50) + "…" : "View details →"}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
