import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api, isAdmin } from "../api";
import { PROGRAMMES } from "../college";
import { Empty, ErrorText, Field, Loading, Modal, PageHeader, SimpleSelect, useConfirm, useFetch } from "../components";
import { Icon } from "../icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const NO_TUTOR = "none";

export default function Classes() {
  const admin = isAdmin();
  const confirm = useConfirm();
  const { data: classes, error, reload } = useFetch(() => api.get("/classes"), []);
  const [editing, setEditing] = useState(null);
  const [actionError, setActionError] = useState("");

  const remove = async (c) => {
    const ok = await confirm({ title: `Delete ${c.name}?`, confirmLabel: "Delete class", destructive: true,
      description: "Only empty classes can be deleted. Move its students to another class first." });
    if (!ok) return;
    try {
      await api.del(`/classes/${c.id}`);
      toast.success(`Deleted ${c.name}`);
      reload();
    } catch (e) {
      setActionError(e.message);
    }
  };

  // Group by department
  const groups = {};
  for (const c of classes || []) (groups[c.department] ||= []).push(c);

  return (
    <>
      <PageHeader
        title={admin ? "Classes" : "My classes"}
        description={admin
          ? "Every class with its class tutor. A teacher sees only the students of the classes they tutor."
          : "The classes you are class tutor of. Ask the administrator if a class is missing."}
        actions={admin && <Button onClick={() => setEditing({})}><Icon name="plus" size={16} /> Add class</Button>}
      />
      <ErrorText error={error || actionError} />
      {!classes ? <Loading label="Loading classes" /> : !classes.length ? (
        <Card className="py-6"><Empty icon="classes">{admin ? "No classes yet. Add one to get started." : "You are not the class tutor of any class yet."}</Empty></Card>
      ) : Object.entries(groups).map(([department, list]) => (
        <section key={department} className="mb-7">
          <h2 className="mb-3 text-xs font-bold tracking-[0.1em] text-muted-foreground uppercase">{department}</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((c) => <ClassCard key={c.id} c={c} admin={admin} onEdit={() => setEditing(c)} onDelete={() => remove(c)} />)}
          </div>
        </section>
      ))}
      {editing && (
        <ClassForm group={editing.id ? editing : null} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); }} />
      )}
    </>
  );
}

export function ClassCard({ c, admin, onEdit, onDelete }) {
  return (
    <Card className="group gap-0 p-0 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover">
      <Link to={`/students?class_id=${c.id}`} className="block px-5 pt-5 pb-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[17px] font-extrabold tracking-tight">{c.name}</h3>
            <div className="mt-0.5 text-xs text-muted-foreground">Batch {c.batch || "-"}</div>
          </div>
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-violet-600 dark:text-violet-300">
            <Icon name="classes" size={19} />
          </span>
        </div>
        <div className="mb-4 flex items-center gap-2 text-sm">
          <Icon name="teacher" size={15} className="text-muted-foreground" />
          {c.tutor_name
            ? <span className="truncate font-semibold">{c.tutor_name}</span>
            : <Badge variant="outline" className="border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300">No class tutor</Badge>}
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Figure label="Students" value={c.student_count} />
          <Figure label="Avg attendance" value={c.avg_attendance == null ? "-" : `${c.avg_attendance}%`} danger={c.avg_attendance != null && c.avg_attendance < 75} />
          <Figure label="Fees pending" value={c.pending_fees} danger={c.pending_fees > 0} />
        </div>
        {c.low_attendance > 0 && (
          <div className="mt-3 text-xs font-semibold text-rose-600 dark:text-rose-400">{c.low_attendance} student{c.low_attendance > 1 ? "s" : ""} below 75% attendance</div>
        )}
      </Link>
      {admin && (
        <div className="flex justify-end gap-1 border-t px-3 py-2">
          <Button variant="ghost" size="sm" onClick={onEdit}><Icon name="pencil" size={14} /> Edit</Button>
          <Button variant="ghost" size="sm" onClick={onDelete} className="text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400">
            <Icon name="trash" size={14} /> Delete
          </Button>
        </div>
      )}
    </Card>
  );
}

function Figure({ label, value, danger }) {
  return (
    <div className="rounded-xl bg-muted/50 px-2 py-2">
      <div className={cn("text-lg leading-tight font-extrabold tabular-nums", danger && "text-rose-600 dark:text-rose-400")}>{value}</div>
      <div className="text-[11px] font-semibold text-muted-foreground">{label}</div>
    </div>
  );
}

function ClassForm({ group, onClose, onSaved }) {
  const { data: teachers } = useFetch(() => api.get("/teachers"), []);
  const [form, setForm] = useState(group
    ? { name: group.name, programme: group.programme, department: group.department, semester: group.semester, batch: group.batch || "", tutor_id: group.tutor_id }
    : { name: "", programme: "", department: "", semester: 1, batch: "", tutor_id: null });
  const [error, setError] = useState("");
  const spec = PROGRAMMES.find(([p]) => p === form.programme);
  const autoName = (programme, semester) => `${programme} - Semester ${semester}`;

  // Picking a programme or semester fills in the department and a standard class name
  const change = (patch) => setForm((f) => {
    const next = { ...f, ...patch };
    const p = PROGRAMMES.find(([name]) => name === next.programme);
    if (patch.programme && p) next.department = p[1];
    if ((patch.programme || patch.semester) && (!f.name || f.name === autoName(f.programme, f.semester))) {
      next.name = autoName(next.programme, next.semester);
    }
    return next;
  });

  const submit = async (e) => {
    e.preventDefault();
    const body = { ...form, semester: Number(form.semester), batch: form.batch || null };
    try {
      if (group) await api.put(`/classes/${group.id}`, body);
      else await api.post("/classes", body);
      toast.success(`Saved ${form.name}`);
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  };

  const tutorOptions = [[NO_TUTOR, "No class tutor"], ...(teachers || [])
    .filter((t) => t.is_active)
    .map((t) => [String(t.id), `${t.name}${t.department ? ` · ${t.department}` : ""}`])];

  return (
    <Modal title={group ? `Edit ${group.name}` : "Add class"} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Programme" htmlFor="cf-prog">
          <SimpleSelect id="cf-prog" value={form.programme || undefined} onValueChange={(v) => change({ programme: v })} placeholder="Choose programme"
            options={PROGRAMMES.map(([p]) => [p, p])} />
        </Field>
        <Field label="Semester" htmlFor="cf-sem">
          <SimpleSelect id="cf-sem" value={String(form.semester)} onValueChange={(v) => change({ semester: Number(v) })}
            options={Array.from({ length: spec?.[2] || 8 }, (_, i) => [String(i + 1), `Semester ${i + 1}`])} />
        </Field>
        <Field label="Class name" htmlFor="cf-name" className="sm:col-span-2">
          <Input id="cf-name" value={form.name} onChange={(e) => change({ name: e.target.value })} required />
        </Field>
        <Field label="Department" htmlFor="cf-dept"><Input id="cf-dept" value={form.department} onChange={(e) => change({ department: e.target.value })} required /></Field>
        <Field label="Batch" htmlFor="cf-batch"><Input id="cf-batch" value={form.batch} onChange={(e) => change({ batch: e.target.value })} placeholder="e.g. 2025-29" /></Field>
        <Field label="Class tutor" htmlFor="cf-tutor" className="sm:col-span-2">
          <SimpleSelect id="cf-tutor" value={form.tutor_id ? String(form.tutor_id) : NO_TUTOR}
            onValueChange={(v) => change({ tutor_id: v === NO_TUTOR ? null : Number(v) })} options={tutorOptions} />
        </Field>
        <ErrorText error={error} className="my-0 sm:col-span-2" />
        <Button size="lg" type="submit" className="sm:col-span-2" disabled={!form.programme}>Save</Button>
      </form>
    </Modal>
  );
}
