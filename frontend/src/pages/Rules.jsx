import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api } from "../api";
import { Empty, ErrorText, Field, Loading, Modal, PageHeader, Panel, SimpleSelect, formatDate, useConfirm, useFetch } from "../components";
import { Icon } from "../icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const TYPES = {
  low_attendance: { label: "Attendance below", unit: "%" },
  fee_due: { label: "Pending fee due within", unit: "days" },
};

export default function Rules() {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { data: rules, error, reload } = useFetch(() => api.get("/rules"), []);
  const [form, setForm] = useState({ name: "", rule_type: "low_attendance", threshold: 75, target: "parent" });
  const [preview, setPreview] = useState(null);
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
      toast.success(res.campaign ? `Started campaign "${res.campaign.name}" with ${res.campaign.total_calls} call(s).` : res.message, {
        action: { label: "View campaigns", onClick: () => navigate("/campaigns") },
      });
    });
  const showPreview = async (r) => setPreview({ rule: r, students: await api.get(`/rules/${r.id}/preview`) });

  return (
    <>
      <PageHeader
        title="Automated Communication"
        description="Enabled rules run automatically every day. Students called for the same reason recently are skipped."
      />
      <ErrorText error={error || actionError} />

      <Panel title="Rules" icon="bolt" contentClassName="px-3 sm:px-4">
        {!rules ? <Loading label="Loading rules" /> : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Name</TableHead><TableHead>Condition</TableHead><TableHead>Calls</TableHead>
                <TableHead>Last run</TableHead><TableHead>Enabled</TableHead><TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-semibold">{r.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="border-violet-500/25 bg-violet-500/8 font-semibold text-violet-700 dark:text-violet-300">
                      {TYPES[r.rule_type].label} {r.threshold} {TYPES[r.rule_type].unit}
                    </Badge>
                  </TableCell>
                  <TableCell className="capitalize">{r.target}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(r.last_run_at)}</TableCell>
                  <TableCell><Switch checked={r.enabled} onCheckedChange={(v) => save(r, { enabled: v })} aria-label={`Enable ${r.name}`} /></TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => showPreview(r)}><Icon name="eye" size={14} /> Preview</Button>
                      <Button variant="ghost" size="sm" className="text-violet-700 dark:text-violet-300"
                        onClick={async () => (await confirm({ title: `Run "${r.name}" now?`, description: "This starts calls immediately for every matching student.", confirmLabel: "Run now" })) && runNow(r)}>
                        <Icon name="play" size={14} /> Run now
                      </Button>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${r.name}`} className="text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                            onClick={async () => (await confirm({ title: "Delete this rule?", description: `"${r.name}" will stop running.`, confirmLabel: "Delete", destructive: true })) && act(() => api.del(`/rules/${r.id}`))}>
                            <Icon name="trash" size={14} />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Delete rule</TooltipContent>
                      </Tooltip>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {rules?.length === 0 && <Empty icon="bolt">No rules yet. Create one below.</Empty>}
      </Panel>

      <Panel title="New rule" icon="plus">
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.6fr_1fr_1.5fr_auto]">
          <Field label="Condition" htmlFor="r-type">
            <SimpleSelect id="r-type" value={form.rule_type}
              onValueChange={(v) => setForm({ ...form, rule_type: v, threshold: v === "fee_due" ? 7 : 75 })}
              options={[["low_attendance", "Attendance below (%)"], ["fee_due", "Fee due within (days)"]]} />
          </Field>
          <Field label="Threshold" htmlFor="r-threshold">
            <Input id="r-threshold" type="number" value={form.threshold} onChange={(e) => setForm({ ...form, threshold: e.target.value })} />
          </Field>
          <Field label="Who to call" htmlFor="r-target">
            <SimpleSelect id="r-target" value={form.target} onValueChange={(v) => setForm({ ...form, target: v })}
              options={[["parent", "Call parent"], ["student", "Call student"]]} />
          </Field>
          <Field label="Name (optional)" htmlFor="r-name">
            <Input id="r-name" placeholder={defaultName(form)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Button className="h-10" onClick={create}><Icon name="plus" size={16} /> Add rule</Button>
        </div>
      </Panel>

      {preview && (
        <Modal title={`Would call ${preview.students.length} student(s)`} description={preview.rule.name} onClose={() => setPreview(null)}>
          <ul className="grid gap-2">
            {preview.students.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/40 px-4 py-2.5">
                <span className="font-semibold">{s.name} <span className="font-mono text-xs text-muted-foreground">{s.roll_no}</span></span>
                <span className="text-sm text-muted-foreground tabular-nums">{s.overall_attendance}% · ₹{s.pending_fee.toLocaleString()} pending</span>
              </li>
            ))}
          </ul>
          {!preview.students.length && <p className="text-muted-foreground">No students match right now.</p>}
        </Modal>
      )}
    </>
  );
}

function defaultName(f) {
  return `${TYPES[f.rule_type].label} ${f.threshold} ${TYPES[f.rule_type].unit}`;
}
