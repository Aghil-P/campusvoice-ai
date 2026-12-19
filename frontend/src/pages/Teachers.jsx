import { useState } from "react";
import { toast } from "sonner";
import { api, getUser } from "../api";
import { DEPARTMENTS } from "../college";
import { Empty, ErrorText, Field, Loading, Modal, PageHeader, Panel, SimpleSelect, useConfirm, useFetch } from "../components";
import { Icon } from "../icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const DESIGNATIONS = [
  "Principal", "Head of Department", "Professor", "Associate Professor", "Assistant Professor", "Guest Lecturer", "Office Staff",
];
const EMPTY = {
  name: "", staff_id: "", email: "", phone: "", department: "", designation: "Assistant Professor",
  role: "teacher", is_active: true, password: "", class_ids: [],
};

/** A readable random password, e.g. "kite-4821". */
function generatePassword() {
  const words = ["lotus", "river", "kite", "maple", "coral", "amber", "cedar", "delta", "ember", "orbit", "pearl", "tulip"];
  const n = crypto.getRandomValues(new Uint32Array(2));
  return `${words[n[0] % words.length]}-${String(1000 + (n[1] % 9000))}`;
}

export default function Teachers() {
  const confirm = useConfirm();
  const me = getUser();
  const { data: teachers, error, reload } = useFetch(() => api.get("/teachers"), []);
  const { data: classes, reload: reloadClasses } = useFetch(() => api.get("/classes"), []);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null); // {} for a new teacher, or the teacher being edited
  const [resetting, setResetting] = useState(null);
  const [credentials, setCredentials] = useState(null);
  const [actionError, setActionError] = useState("");

  const refresh = () => { reload(); reloadClasses(); };
  const needle = q.trim().toLowerCase();
  const shown = (teachers || []).filter((t) =>
    !needle || [t.name, t.staff_id, t.email, t.department, ...t.classes.map((c) => c.name)]
      .some((v) => v?.toLowerCase().includes(needle)));
  const tutors = (teachers || []).filter((t) => t.classes.length).length;

  const remove = async (t) => {
    const ok = await confirm({
      title: `Delete ${t.name}'s account?`,
      description: t.classes.length
        ? `${t.classes.map((c) => c.name).join(", ")} will have no class tutor until you assign one. This can't be undone.`
        : "They will no longer be able to sign in. This can't be undone.",
      confirmLabel: "Delete account",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.del(`/teachers/${t.id}`);
      toast.success(`Deleted ${t.name}`);
      refresh();
    } catch (e) {
      setActionError(e.message);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Teachers"
        description="Create sign-in IDs and passwords for teachers, and choose the classes each one tutors. A teacher sees only the students of their own classes."
        actions={<Button onClick={() => setEditing({})}><Icon name="plus" size={16} /> Add teacher</Button>}
      />

      <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        <MiniStat label="Accounts" value={teachers?.length} icon="teacher" />
        <MiniStat label="Class tutors" value={tutors} icon="classes" />
        <MiniStat label="Classes without a tutor" value={classes?.filter((c) => !c.tutor_id).length} icon="alert" warn />
        <MiniStat label="Administrators" value={teachers?.filter((t) => t.role === "admin").length} icon="shield" />
      </div>

      <Card className="mb-5 flex-row items-center px-4 py-3">
        <div className="relative min-w-60 flex-1">
          <Icon name="search" size={16} className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by name, staff ID, department or class" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </Card>

      <ErrorText error={error || actionError} />
      <Panel contentClassName="px-3 sm:px-4">
        {!teachers ? <Loading label="Loading teachers" /> : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Teacher</TableHead><TableHead>Staff ID</TableHead><TableHead>Department</TableHead>
                <TableHead>Class tutor of</TableHead><TableHead>Access</TableHead><TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((t) => (
                <TableRow key={t.id} className={cn(!t.is_active && "opacity-55")}>
                  <TableCell>
                    <div className="font-semibold">{t.name}</div>
                    <div className="text-xs text-muted-foreground">{t.designation || (t.role === "admin" ? "Administrator" : "-")}</div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{t.staff_id || <span className="text-muted-foreground">{t.email}</span>}</TableCell>
                  <TableCell>{t.department || "-"}</TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="flex max-w-[260px] flex-wrap gap-1">
                      {t.classes.length ? t.classes.map((c) => (
                        <Badge key={c.id} variant="outline" className="border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300">{c.name}</Badge>
                      )) : <span className="text-muted-foreground">-</span>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {t.role === "admin"
                        ? <Badge variant="outline" className="border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300"><Icon name="shield" size={11} /> Admin</Badge>
                        : <Badge variant="outline">Teacher</Badge>}
                      {!t.is_active && <Badge variant="outline" className="border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300">Disabled</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(t)}><Icon name="pencil" size={14} /> Edit</Button>
                    <Button variant="ghost" size="sm" onClick={() => setResetting(t)}><Icon name="key" size={14} /> Password</Button>
                    {t.id !== me.id && (
                      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${t.name}`} onClick={() => remove(t)}
                        className="text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400">
                        <Icon name="trash" size={14} />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {teachers && !shown.length && <Empty icon="teacher">{q ? "No teachers match your search." : "No teachers yet."}</Empty>}
      </Panel>

      {editing && (
        <TeacherForm
          teacher={editing.id ? editing : null}
          classes={classes || []}
          onClose={() => setEditing(null)}
          onSaved={(saved, password) => {
            setEditing(null);
            refresh();
            if (password) setCredentials({ ...saved, password });
            else toast.success(`Saved ${saved.name}`);
          }}
        />
      )}
      {resetting && (
        <PasswordForm
          teacher={resetting}
          onClose={() => setResetting(null)}
          onSaved={(password) => { setCredentials({ ...resetting, password }); setResetting(null); }}
        />
      )}
      {credentials && <Credentials data={credentials} onClose={() => setCredentials(null)} />}
    </>
  );
}

function MiniStat({ label, value, icon, warn }) {
  const alert = warn && value > 0;
  return (
    <Card className="flex-row items-center gap-3 px-4 py-3.5">
      <span className={cn("inline-flex size-9 items-center justify-center rounded-xl", alert
        ? "bg-amber-500/14 text-amber-600 dark:text-amber-300"
        : "bg-brand-soft text-violet-600 dark:text-violet-300")}>
        <Icon name={icon} size={17} />
      </span>
      <div>
        <div className="text-xl leading-none font-extrabold tabular-nums">{value ?? "–"}</div>
        <div className="mt-1 text-xs font-semibold text-muted-foreground">{label}</div>
      </div>
    </Card>
  );
}

function PasswordInput({ id, value, onChange, placeholder }) {
  return (
    <div className="flex gap-2">
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete="new-password" className="font-mono" />
      <Button type="button" variant="outline" onClick={() => onChange(generatePassword())}><Icon name="shuffle" size={15} /> Generate</Button>
    </div>
  );
}

function TeacherForm({ teacher, classes, onClose, onSaved }) {
  const [form, setForm] = useState(teacher
    ? { ...EMPTY, ...teacher, email: teacher.email || "", phone: teacher.phone || "", department: teacher.department || "",
        designation: teacher.designation || "", password: "", class_ids: teacher.classes.map((c) => c.id) }
    : { ...EMPTY, password: generatePassword() });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));
  const toggleClass = (id) => set("class_ids")(form.class_ids.includes(id) ? form.class_ids.filter((x) => x !== id) : [...form.class_ids, id]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const body = { ...form, email: form.email || null, phone: form.phone || null, department: form.department || null,
      designation: form.designation || null, password: form.password || null };
    try {
      const saved = teacher ? await api.put(`/teachers/${teacher.id}`, body) : await api.post("/teachers", body);
      onSaved(saved, form.password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  // Classes of the teacher's department first
  const sorted = [...classes].sort((a, b) =>
    (b.department === form.department) - (a.department === form.department) || a.name.localeCompare(b.name));

  return (
    <Modal title={teacher ? `Edit ${teacher.name}` : "Add teacher"} onClose={onClose} className="sm:max-w-2xl"
      description={teacher ? undefined : "The teacher signs in with this staff ID and password. You can share them once the account is created."}>
      <form onSubmit={submit} className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="tf-name"><Input id="tf-name" value={form.name} onChange={set("name")} required autoFocus /></Field>
          <Field label="Staff ID (used to sign in)" htmlFor="tf-staff">
            <Input id="tf-staff" value={form.staff_id} onChange={set("staff_id")} placeholder="e.g. SNDP-T040" required className="font-mono" />
          </Field>
          <Field label={teacher ? "New password (leave empty to keep the current one)" : "Password"} htmlFor="tf-pass" className="sm:col-span-2">
            <PasswordInput id="tf-pass" value={form.password} onChange={set("password")} placeholder={teacher ? "Unchanged" : "At least 6 characters"} />
          </Field>
          <Field label="Department" htmlFor="tf-dept">
            <SimpleSelect id="tf-dept" value={form.department || undefined} onValueChange={set("department")} placeholder="Choose department"
              options={DEPARTMENTS.map((d) => [d, d])} />
          </Field>
          <Field label="Designation" htmlFor="tf-desig">
            <SimpleSelect id="tf-desig" value={form.designation || undefined} onValueChange={set("designation")} placeholder="Choose designation"
              options={DESIGNATIONS.map((d) => [d, d])} />
          </Field>
          <Field label="Email (optional, for Google sign-in)" htmlFor="tf-email"><Input id="tf-email" type="email" value={form.email} onChange={set("email")} /></Field>
          <Field label="Phone (optional)" htmlFor="tf-phone"><Input id="tf-phone" value={form.phone} onChange={set("phone")} placeholder="+91…" /></Field>
          <Field label="Access" htmlFor="tf-role">
            <SimpleSelect id="tf-role" value={form.role} onValueChange={set("role")}
              options={[["teacher", "Teacher – own classes only"], ["admin", "Administrator – everything"]]} />
          </Field>
          {teacher && (
            <div className="flex items-center gap-3 self-end pb-2">
              <Switch id="tf-active" checked={form.is_active} onCheckedChange={set("is_active")} />
              <Label htmlFor="tf-active" className="cursor-pointer font-semibold">{form.is_active ? "Can sign in" : "Disabled"}</Label>
            </div>
          )}
        </div>

        <div>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <Label className="text-[13px] font-semibold text-foreground/80">Class tutor of</Label>
            <span className="text-xs text-muted-foreground">{form.class_ids.length} selected</span>
          </div>
          <div className="grid max-h-56 gap-1 overflow-y-auto rounded-xl border p-2 sm:grid-cols-2">
            {sorted.map((c) => {
              const other = c.tutor_id && c.tutor_id !== teacher?.id ? c.tutor_name : null;
              return (
                <label key={c.id} className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-accent">
                  <Checkbox checked={form.class_ids.includes(c.id)} onCheckedChange={() => toggleClass(c.id)} className="mt-0.5" />
                  <span className="min-w-0 text-sm">
                    <span className="font-semibold">{c.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {other ? `Now: ${other} (will move)` : c.tutor_id ? "Current tutor" : "No tutor yet"}
                    </span>
                  </span>
                </label>
              );
            })}
            {!classes.length && <p className="p-2 text-sm text-muted-foreground">No classes yet. Add them on the Classes page.</p>}
          </div>
        </div>

        <ErrorText error={error} className="my-0" />
        <Button size="lg" type="submit" disabled={busy}>{teacher ? "Save changes" : <><Icon name="plus" size={16} /> Create account</>}</Button>
      </form>
    </Modal>
  );
}

function PasswordForm({ teacher, onClose, onSaved }) {
  const [password, setPassword] = useState(generatePassword);
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/teachers/${teacher.id}/password`, { password });
      onSaved(password);
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <Modal title={`Reset password for ${teacher.name}`} description="Their current password stops working right away." onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="New password" htmlFor="pw-new"><PasswordInput id="pw-new" value={password} onChange={setPassword} /></Field>
        <ErrorText error={error} className="my-0" />
        <Button size="lg" type="submit"><Icon name="key" size={16} /> Set password</Button>
      </form>
    </Modal>
  );
}

/** Shown once after creating an account or resetting a password, so the admin can pass the details on. */
function Credentials({ data, onClose }) {
  const login = data.staff_id || data.email;
  const text = `CampusVoice sign-in\nStaff ID: ${login}\nPassword: ${data.password}\nOpen: ${window.location.origin}/login`;
  const copy = () => navigator.clipboard.writeText(text).then(() => toast.success("Copied sign-in details"));
  return (
    <Modal title={`Sign-in details for ${data.name}`} description="Share these with the teacher. The password isn't shown again." onClose={onClose}>
      <div className="grid gap-2 rounded-xl border bg-muted/40 p-4 font-mono text-sm">
        <div><span className="text-muted-foreground">Staff ID: </span><b>{login}</b></div>
        <div><span className="text-muted-foreground">Password: </span><b>{data.password}</b></div>
        {data.classes?.length > 0 && <div className="font-sans text-xs text-muted-foreground">Class tutor of {data.classes.map((c) => c.name).join(", ")}</div>}
      </div>
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={copy}><Icon name="copy" size={15} /> Copy</Button>
        <Button className="flex-1" onClick={onClose}>Done</Button>
      </div>
    </Modal>
  );
}
