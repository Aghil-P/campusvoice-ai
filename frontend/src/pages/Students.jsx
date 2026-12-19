import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, getUser, isAdmin } from "../api";
import { CallOptions, Empty, ErrorText, Field, Loading, Modal, PageHeader, Panel, SimpleSelect, linkCls, useFetch } from "../components";
import { Icon } from "../icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const EMPTY_STUDENT = {
  roll_no: "", name: "", class_id: null, email: "", phone: "",
  parent_name: "", parent_phone: "", cgpa: "",
};
const ALL = "all";

export const dangerCls = "font-bold text-rose-600 dark:text-rose-400";

export default function Students() {
  const [params, setParams] = useSearchParams();
  const admin = isAdmin();
  const classId = params.get("class_id") || ALL;
  const { data: classes } = useFetch(() => api.get("/classes"), []);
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
  if (classId !== ALL) query.set("class_id", classId);
  const { data: students, error, reload } = useFetch(() => api.get(`/students?${query}`), [q, lowOnly, feeOnly, classId]);
  const setClass = (v) => {
    const next = new URLSearchParams(params);
    if (v === ALL) next.delete("class_id"); else next.set("class_id", v);
    setParams(next, { replace: true });
    setSelected(new Set());
  };
  const myClasses = getUser().classes || [];

  const toggle = (id) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };
  const toggleAll = () =>
    setSelected(selected.size === students?.length ? new Set() : new Set((students || []).map((s) => s.id)));

  return (
    <>
      <PageHeader
        title={admin ? "Students" : "My students"}
        description={admin
          ? "Search, filter and select students to start a calling campaign."
          : myClasses.length
            ? `Students of ${myClasses.map((c) => c.name).join(", ")}. Select students to start a calling campaign.`
            : "You are not the class tutor of any class yet, so there are no students to show."}
        actions={
          <>
            <Button variant="outline" onClick={() => setShowAdd(true)}><Icon name="plus" size={16} /> Add student</Button>
            <Button disabled={!selected.size} onClick={() => setShowCampaign(true)}>
              <Icon name="phone" size={16} /> Call selected
              <span className="rounded-md bg-white/20 px-1.5 text-xs tabular-nums">{selected.size}</span>
            </Button>
          </>
        }
      />

      <Card className="mb-5 flex-row flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <div className="relative min-w-60 flex-1">
          <Icon name="search" size={16} className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by name or roll no" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {(admin || (classes?.length ?? 0) > 1) && (
          <SimpleSelect value={classId} onValueChange={setClass} className="w-full sm:w-60"
            options={[[ALL, admin ? "All classes" : "All my classes"], ...(classes || []).map((c) => [String(c.id), c.name])]} />
        )}
        <FilterCheck id="f-low" checked={lowOnly} onChange={setLowOnly}>Attendance below 75%</FilterCheck>
        <FilterCheck id="f-fee" checked={feeOnly} onChange={setFeeOnly}>Pending fees</FilterCheck>
      </Card>

      <ErrorText error={error} />
      <Panel contentClassName="px-3 sm:px-4">
        {!students ? <Loading label="Loading students" /> : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-10">
                  <Checkbox aria-label="Select all" checked={!!students.length && selected.size === students.length} onCheckedChange={toggleAll} />
                </TableHead>
                <TableHead>Roll no</TableHead><TableHead>Name</TableHead><TableHead>Class</TableHead>
                <TableHead>Attendance</TableHead><TableHead>Pending fee</TableHead><TableHead>Parent</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((s) => (
                <TableRow key={s.id} data-state={selected.has(s.id) ? "selected" : undefined}>
                  <TableCell><Checkbox aria-label={`Select ${s.name}`} checked={selected.has(s.id)} onCheckedChange={() => toggle(s.id)} /></TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{s.roll_no}</TableCell>
                  <TableCell><Link className={linkCls} to={`/students/${s.id}`}>{s.name}</Link></TableCell>
                  <TableCell>{s.class_name || <span className="text-muted-foreground">{s.department} · Sem {s.semester}</span>}</TableCell>
                  <TableCell><Attendance value={s.overall_attendance} /></TableCell>
                  <TableCell className={cn("tabular-nums", s.pending_fee > 0 && dangerCls)}>₹{s.pending_fee.toLocaleString()}</TableCell>
                  <TableCell>{s.parent_name}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {students?.length === 0 && <Empty icon="students">No students found.</Empty>}
      </Panel>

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

function FilterCheck({ id, checked, onChange, children }) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(!!v)} />
      <Label htmlFor={id} className="cursor-pointer font-semibold">{children}</Label>
    </div>
  );
}

/** Attendance value with a small meter. */
export function Attendance({ value }) {
  if (value == null) return <span className="text-muted-foreground">-</span>;
  const low = value < 75;
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", low ? "bg-gradient-to-r from-rose-500 to-amber-400" : "bg-gradient-to-r from-emerald-400 to-cyan-400")}
          style={{ width: `${Math.min(100, value)}%` }} />
      </div>
      <span className={cn("tabular-nums", low && dangerCls)}>{value}%</span>
    </div>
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
    <Modal title={`Start campaign for ${studentIds.length} student(s)`} description="The assistant will call each selected student's contact." onClose={onClose}>
      <div className="grid gap-4">
        <Field label="Campaign name" htmlFor="camp-name">
          <Input id="camp-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. November fee reminder" />
        </Field>
        <CallOptions value={opts} onChange={setOpts} />
        <ErrorText error={error} />
        <Button size="lg" onClick={submit}><Icon name="phone" size={16} /> Start calls</Button>
      </div>
    </Modal>
  );
}

export function StudentForm({ student, onClose, onSaved }) {
  const { data: classes } = useFetch(() => api.get("/classes"), []);
  const myClasses = getUser().classes || [];
  const [form, setForm] = useState(student
    ? { ...EMPTY_STUDENT, ...student }
    : { ...EMPTY_STUDENT, class_id: myClasses.length === 1 ? myClasses[0].id : null });
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async () => {
    const body = {
      ...Object.fromEntries(Object.keys(EMPTY_STUDENT).map((k) => [k, form[k] === "" ? null : form[k]])),
      // Students without a class (added before classes existed) keep their department and semester
      ...(form.class_id ? {} : { department: student?.department, semester: student?.semester }),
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
    <Field key={k} label={label} htmlFor={`sf-${k}`}>
      <Input id={`sf-${k}`} type={type} value={form[k] ?? ""} onChange={set(k)} />
    </Field>
  );

  return (
    <Modal title={student ? "Edit student" : "Add student"} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("roll_no", "Roll no")}
        {field("name", "Name")}
        <Field label="Class" htmlFor="sf-class" className="sm:col-span-2">
          <SimpleSelect id="sf-class" value={form.class_id ? String(form.class_id) : undefined} placeholder="Choose class"
            onValueChange={(v) => setForm({ ...form, class_id: Number(v) })}
            options={(classes || []).map((c) => [String(c.id), `${c.name}${c.batch ? ` (${c.batch})` : ""}`])} />
        </Field>
        {field("email", "Email")}
        {field("phone", "Student phone (+91…)")}
        {field("parent_name", "Parent name")}
        {field("parent_phone", "Parent phone (+91…)")}
        {field("cgpa", "CGPA", "number")}
      </div>
      <ErrorText error={error} />
      <Button size="lg" onClick={submit}>Save</Button>
    </Modal>
  );
}
