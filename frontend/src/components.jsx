import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "./icons";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

export const REASONS = {
  low_attendance: "Low attendance",
  fee_due: "Fee due",
  general: "General update",
  inbound: "Incoming call",
};

/** Class for inline text links, readable in both themes. */
export const linkCls = "font-semibold text-violet-600 hover:text-violet-500 dark:text-violet-300 dark:hover:text-violet-200";

const STATUS_TONES = {
  ended: "emerald", completed: "emerald",
  failed: "rose",
  "in-progress": "blue", running: "blue",
  ringing: "amber", queued: "amber",
};
const TONE_CLS = {
  emerald: "bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:text-emerald-300",
  rose: "bg-rose-500/12 text-rose-700 border-rose-500/25 dark:text-rose-300",
  blue: "bg-blue-500/12 text-blue-700 border-blue-500/25 dark:text-sky-300",
  amber: "bg-amber-500/14 text-amber-700 border-amber-500/25 dark:text-amber-300",
  muted: "bg-muted text-muted-foreground border-border",
};
const LIVE = new Set(["in-progress", "running", "ringing"]);

export function StatusBadge({ status }) {
  const tone = STATUS_TONES[status] || "muted";
  return (
    <Badge variant="outline" className={cn("gap-1.5 py-1 pr-2.5 pl-2 font-semibold capitalize", TONE_CLS[tone])}>
      <i className={cn("size-1.5 rounded-full bg-current", LIVE.has(status) && "animate-ping-soft")} />
      {status}
    </Badge>
  );
}

export function StudentLink({ call }) {
  return call.student_id
    ? <Link className={linkCls} to={`/students/${call.student_id}`}>{call.student_name}</Link>
    : <span className="text-muted-foreground">Unknown caller</span>;
}

/** Page title block with optional eyebrow, description and actions. */
export function PageHeader({ eyebrow, title, description, actions, className }) {
  return (
    <div className={cn("mb-7 flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        {eyebrow && <div className="text-gradient mb-1.5 text-xs font-bold tracking-[0.1em] uppercase">{eyebrow}</div>}
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight sm:text-[32px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-xl text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Glass card section with an optional header (title, icon, action). */
export function Panel({ title, icon, action, children, className, contentClassName }) {
  return (
    <Card className={cn("mb-5 gap-4 py-5", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6">
          <h3 className="flex items-center gap-2.5 text-base font-bold tracking-tight">
            {icon && (
              <span className="inline-flex size-8 items-center justify-center rounded-lg bg-brand-soft text-violet-600 dark:text-violet-300">
                <Icon name={icon} size={16} />
              </span>
            )}
            {title}
          </h3>
          {action}
        </div>
      )}
      <div className={cn("px-5 sm:px-6", contentClassName)}>{children}</div>
    </Card>
  );
}

/** Label + control stacked. */
export function Field({ label, htmlFor, children, className }) {
  return (
    <div className={cn("grid gap-2", className)}>
      <Label htmlFor={htmlFor} className="text-[13px] font-semibold text-foreground/80">{label}</Label>
      {children}
    </div>
  );
}

/** Grid of small labelled facts used on detail pages. */
export function InfoGrid({ children, className }) {
  return <div className={cn("grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3", className)}>{children}</div>;
}
export function InfoItem({ label, children, span, icon }) {
  return (
    <div className={cn("min-w-0", span && "sm:col-span-2 lg:col-span-3")}>
      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold tracking-[0.07em] text-muted-foreground uppercase">
        {icon && <Icon name={icon} size={13} />}{label}
      </div>
      <div className="font-semibold break-words">{children}</div>
    </div>
  );
}

export function Modal({ title, description, onClose, children, className }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn("max-h-[90vh] overflow-y-auto sm:max-w-xl", className)}>
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-tight">{title}</DialogTitle>
          <DialogDescription className={description ? "" : "sr-only"}>{description || title}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function ErrorText({ error, className }) {
  if (!error) return null;
  return (
    <Alert variant="destructive" className={cn("my-3 animate-shake border-destructive/30 bg-destructive/8", className)}>
      <Icon name="alert" size={16} />
      <AlertDescription className="font-semibold">{error}</AlertDescription>
    </Alert>
  );
}

export function Spinner({ className }) {
  return <span className={cn("inline-block size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent", className)} />;
}

export function Loading({ label = "Loading" }) {
  return (
    <div className="animate-rise space-y-5 py-2">
      <div className="flex items-center gap-3 font-semibold text-muted-foreground">
        <Spinner className="text-violet-500" /> {label}…
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}

export function Empty({ icon = "sparkles", children }) {
  return (
    <div className="flex flex-col items-center px-4 pt-8 pb-4 text-center text-muted-foreground">
      <span className="relative inline-flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-violet-600 ring-1 ring-violet-500/20 dark:text-violet-300">
        <span className="absolute inset-0 rounded-2xl bg-violet-500/20 blur-xl" />
        <Icon name={icon} size={24} className="relative" />
      </span>
      <p className="mt-4 max-w-sm font-semibold">{children}</p>
    </div>
  );
}

/** Fetch data from the API, optionally polling every `interval` ms. */
export function useFetch(fn, deps = [], interval = 0) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = () => fn().then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    load();
    if (!interval) return;
    const t = setInterval(load, interval);
    return () => clearInterval(t);
  }, deps);
  return { data, error, reload: load };
}

export function formatDuration(sec) {
  if (sec == null) return "-";
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
}

export function formatDate(iso) {
  return iso ? new Date(iso).toLocaleString() : "-";
}

export function CallsTable({ calls, showStudent = true }) {
  if (!calls) return <Loading />;
  if (!calls.length) return <Empty icon="phone">No calls yet.</Empty>;
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Date</TableHead>
          {showStudent && <TableHead>Student</TableHead>}
          <TableHead>Type</TableHead>
          <TableHead>Reason</TableHead>
          <TableHead>With</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Duration</TableHead>
          <TableHead>Summary</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {calls.map((c) => (
          <TableRow key={c.id}>
            <TableCell>
              <Link className={linkCls} to={`/calls/${c.id}`}>{c.created_at ? new Date(c.created_at).toLocaleDateString() : "-"}</Link>
              {c.created_at && <div className="text-xs text-muted-foreground tabular-nums">{new Date(c.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>}
            </TableCell>
            {showStudent && <TableCell><StudentLink call={c} /></TableCell>}
            <TableCell>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Icon name={c.direction === "inbound" ? "inbound" : "outbound"} size={14} />
                {c.direction === "inbound" ? "Incoming" : "Outgoing"}
              </span>
            </TableCell>
            <TableCell>{REASONS[c.reason] || c.reason}</TableCell>
            <TableCell className="capitalize">{c.target}</TableCell>
            <TableCell>
              <StatusBadge status={c.status} />
              {c.ended_reason && <div className="mt-1 text-xs text-muted-foreground">{c.ended_reason}</div>}
            </TableCell>
            <TableCell className="tabular-nums">{formatDuration(c.duration_seconds)}</TableCell>
            <TableCell className="max-w-[380px] min-w-50 text-[13px] whitespace-normal text-muted-foreground">
              {c.summary || c.error ? <div className="line-clamp-3" title={c.summary || c.error}>{c.summary || c.error}</div> : "-"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Radix Select with a simple `options` list of [value, label]. */
export function SimpleSelect({ value, onValueChange, options, placeholder, className, id }) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger id={id} className={cn("w-full", className)}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/** Reason / target / message fields shared by single calls and campaigns. */
export function CallOptions({ value, onChange }) {
  const set = (k) => (v) => onChange({ ...value, [k]: v });
  const outboundReasons = Object.entries(REASONS).filter(([k]) => k !== "inbound");
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Reason" htmlFor="call-reason">
          <SimpleSelect id="call-reason" value={value.reason} onValueChange={set("reason")} options={outboundReasons} />
        </Field>
        <Field label="Call" htmlFor="call-target">
          <SimpleSelect id="call-target" value={value.target} onValueChange={set("target")} options={[["parent", "Parent"], ["student", "Student"]]} />
        </Field>
      </div>
      <Field label="Additional message for the assistant to convey (optional)" htmlFor="call-message">
        <Textarea id="call-message" rows={3} value={value.message} onChange={(e) => set("message")(e.target.value)}
          placeholder="e.g. Parent-teacher meeting on Saturday at 10 AM" />
      </Field>
    </div>
  );
}

/* ---------- Confirm dialog (replaces window.confirm) ---------- */
const ConfirmContext = createContext(async () => false);

export function ConfirmProvider({ children }) {
  const [opts, setOpts] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback((options) => {
    setOpts(typeof options === "string" ? { title: options } : options);
    return new Promise((resolve) => { resolver.current = resolve; });
  }, []);

  const close = (result) => {
    resolver.current?.(result);
    resolver.current = null;
    setOpts(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AlertDialog open={!!opts} onOpenChange={(open) => !open && close(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{opts?.title}</AlertDialogTitle>
            <AlertDialogDescription>{opts?.description || "Please confirm to continue."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => close(false)}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant={opts?.destructive ? "danger" : "default"} onClick={() => close(true)}>
              {opts?.confirmLabel || "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmContext.Provider>
  );
}

/** `const confirm = useConfirm(); if (await confirm({ title, destructive: true })) …` */
export const useConfirm = () => useContext(ConfirmContext);
