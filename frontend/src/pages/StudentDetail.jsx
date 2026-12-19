import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, isAdmin } from "../api";
import { CallOptions, CallsTable, ErrorText, InfoGrid, InfoItem, Loading, Modal, Panel, useConfirm, useFetch } from "../components";
import { Icon } from "../icons";
import { Attendance, StudentForm, dangerCls } from "./Students";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
}

export default function StudentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { data: s, error, reload } = useFetch(() => api.get(`/students/${id}`), [id], 8000);
  const [showCall, setShowCall] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [actionError, setActionError] = useState("");

  if (error) return <ErrorText error={error} />;
  if (!s) return <Loading />;

  const run = (fn) => fn().then(reload).catch((e) => setActionError(e.message));
  const remove = async () => {
    const ok = await confirm({
      title: `Delete ${s.name}?`,
      description: "This removes the student and all their attendance, fee and call records. This can't be undone.",
      confirmLabel: "Delete student",
      destructive: true,
    });
    if (!ok) return;
    await api.del(`/students/${id}`);
    navigate("/students");
  };

  const lowAttendance = s.attendance.overall_percentage != null && s.attendance.overall_percentage < 75;

  return (
    <>
      <Card className="border-gradient mb-5 flex-row flex-wrap items-center gap-5 overflow-hidden px-6 py-6">
        <span className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-violet-500/20 blur-3xl" />
        <span className="relative inline-flex size-16 shrink-0 items-center justify-center rounded-2xl bg-brand text-xl font-extrabold text-white shadow-glow">
          {initials(s.name)}
        </span>
        <div className="relative min-w-0 flex-1">
          <h1 className="text-[26px] leading-tight font-extrabold tracking-tight">{s.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="font-mono">{s.roll_no}</span>
            <span>·</span><span>{s.class_name || `${s.department} · Semester ${s.semester}`}</span>
            {s.class_tutor && <><span>·</span><span>Class tutor: {s.class_tutor}</span></>}
          </div>
        </div>
        <div className="relative flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setShowEdit(true)}><Icon name="pencil" size={15} /> Edit</Button>
          {isAdmin() && <Button variant="destructive" onClick={remove}><Icon name="trash" size={15} /> Delete</Button>}
          <Button onClick={() => setShowCall(true)}><Icon name="phone" size={15} /> Call now</Button>
        </div>
      </Card>
      <ErrorText error={actionError} />

      <Panel>
        <InfoGrid>
          <InfoItem label="Class" icon="classes">{s.class_name || "-"}</InfoItem>
          <InfoItem label="Class tutor" icon="teacher">{s.class_tutor || "-"}</InfoItem>
          <InfoItem label="Department">{s.department} · Semester {s.semester}</InfoItem>
          <InfoItem label="CGPA">{s.cgpa ?? "-"}</InfoItem>
          <InfoItem label="Student phone" icon="phone">{s.phone || "-"}</InfoItem>
          <InfoItem label="Parent" icon="students">{s.parent_name || "-"}</InfoItem>
          <InfoItem label="Parent phone" icon="phone">{s.parent_phone || "-"}</InfoItem>
        </InfoGrid>
      </Panel>

      <Panel
        title={<>Attendance <span className={cn("ml-1 text-sm", lowAttendance ? dangerCls : "text-muted-foreground")}>overall {s.attendance.overall_percentage ?? "-"}%</span></>}
        icon="chart"
        contentClassName="px-3 sm:px-4"
      >
        <Table>
          <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Subject</TableHead><TableHead>Attended</TableHead><TableHead>Total</TableHead><TableHead>%</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {s.attendance.subjects.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-semibold">{a.subject}</TableCell>
                <TableCell className="tabular-nums">{a.attended_classes}</TableCell>
                <TableCell className="tabular-nums">{a.total_classes}</TableCell>
                <TableCell><Attendance value={a.percentage} /></TableCell>
                <TableCell className="text-right"><RemoveButton onClick={() => run(() => api.del(`/students/${id}/attendance/${a.id}`))} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <AddRow
          fields={[["subject", "Subject"], ["attended_classes", "Attended", "number"], ["total_classes", "Total", "number"]]}
          onAdd={(v) => run(() => api.post(`/students/${id}/attendance`, {
            subject: v.subject, attended_classes: Number(v.attended_classes), total_classes: Number(v.total_classes),
          }))}
        />
      </Panel>

      <Panel
        title={<>Fees <span className={cn("ml-1 text-sm", s.fees.total_pending > 0 ? dangerCls : "text-muted-foreground")}>pending ₹{s.fees.total_pending.toLocaleString()}</span></>}
        icon="wallet"
        contentClassName="px-3 sm:px-4"
      >
        <Table>
          <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Description</TableHead><TableHead>Amount</TableHead><TableHead>Paid</TableHead><TableHead>Pending</TableHead><TableHead>Due date</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {s.fees.fees.map((f) => (
              <TableRow key={f.id}>
                <TableCell className="font-semibold">{f.description}</TableCell>
                <TableCell className="tabular-nums">₹{f.amount.toLocaleString()}</TableCell>
                <TableCell className="tabular-nums">₹{f.paid_amount.toLocaleString()}</TableCell>
                <TableCell className={cn("tabular-nums", f.pending > 0 && dangerCls)}>₹{f.pending.toLocaleString()}</TableCell>
                <TableCell>{f.due_date}</TableCell>
                <TableCell className="text-right"><RemoveButton onClick={() => run(() => api.del(`/students/${id}/fees/${f.id}`))} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <AddRow
          fields={[["description", "Description"], ["amount", "Amount", "number"], ["paid_amount", "Paid", "number"], ["due_date", "Due date", "date"]]}
          onAdd={(v) => run(() => api.post(`/students/${id}/fees`, {
            description: v.description, amount: Number(v.amount), paid_amount: Number(v.paid_amount || 0), due_date: v.due_date,
          }))}
        />
      </Panel>

      <Panel title="Communication history" icon="activity">
        <CallsTable calls={s.calls} showStudent={false} />
      </Panel>

      {showCall && <CallModal student={s} onClose={() => setShowCall(false)} onDone={() => { setShowCall(false); reload(); }} />}
      {showEdit && <StudentForm student={s} onClose={() => setShowEdit(false)} onSaved={() => { setShowEdit(false); reload(); }} />}
    </>
  );
}

function RemoveButton({ onClick }) {
  return (
    <Button variant="ghost" size="sm" className="text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400" onClick={onClick}>
      <Icon name="trash" size={14} /> Remove
    </Button>
  );
}

function AddRow({ fields, onAdd }) {
  const [v, setV] = useState({});
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-dashed pt-4">
      {fields.map(([k, label, type]) => (
        <Input key={k} className="w-full sm:w-40" type={type || "text"} placeholder={label} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
      ))}
      <Button variant="outline" onClick={() => { onAdd(v); setV({}); }}><Icon name="plus" size={15} /> Add</Button>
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
    <Modal title={`Call about ${student.name}`} description="The assistant will place the call right away." onClose={onClose}>
      <CallOptions value={opts} onChange={setOpts} />
      <ErrorText error={error} />
      <Button size="lg" onClick={submit}><Icon name="phone" size={16} /> Start call</Button>
    </Modal>
  );
}
