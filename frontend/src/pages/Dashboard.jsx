import { Link } from "react-router-dom";
import { api, getUser, isAdmin } from "../api";
import { COLLEGE } from "../college";
import { ClassCard } from "./Classes";
import { CallsTable, ErrorText, Loading, PageHeader, Panel, linkCls, useFetch } from "../components";
import { Icon } from "../icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const TONES = {
  violet: { chip: "bg-violet-500/12 text-violet-600 dark:text-violet-300", glow: "bg-violet-500/30" },
  amber: { chip: "bg-amber-500/14 text-amber-600 dark:text-amber-300", glow: "bg-amber-500/30" },
  rose: { chip: "bg-rose-500/12 text-rose-600 dark:text-rose-300", glow: "bg-rose-500/30" },
  blue: { chip: "bg-blue-500/12 text-blue-600 dark:text-sky-300", glow: "bg-blue-500/30" },
  cyan: { chip: "bg-cyan-500/14 text-cyan-600 dark:text-cyan-300", glow: "bg-cyan-500/30" },
  emerald: { chip: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300", glow: "bg-emerald-500/30" },
};

export default function Dashboard() {
  const { data, error } = useFetch(() => api.get("/dashboard"), [], 10000);
  const admin = isAdmin();
  const firstName = (getUser().name || "").replace(/^(Dr|Prof)\.?\s+/i, "").split(" ")[0];
  if (error) return <ErrorText error={error} />;
  if (!data) return <Loading label="Loading dashboard" />;
  const sc = data.call_status_counts;
  const live = (sc.queued || 0) + (sc.ringing || 0) + (sc["in-progress"] || 0);
  return (
    <>
      <PageHeader
        eyebrow={new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
        title={<>{greeting()}{firstName && firstName !== "Admin" ? <>, <span className="text-gradient">{firstName}</span></> : ""}</>}
        description={admin
          ? `Here's what's happening across ${COLLEGE.name} today.`
          : "Here's what's happening with the students of your class today."}
        actions={
          <Button asChild size="lg">
            <Link to="/students"><Icon name="phone" size={16} /> Start calls</Link>
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Students" value={data.total_students} to="/students" icon="students" tone="violet" />
        <Stat label="Attendance below 75%" value={data.low_attendance} to="/students?low=1" icon="chart" tone="amber" />
        <Stat label="Pending fees" value={data.pending_fees} to="/students?fee=1" icon="wallet" tone="rose" />
        <Stat label="Campaigns" value={data.total_campaigns} to="/campaigns" icon="campaign" tone="blue" />
        <Stat label="Calls in progress" value={live} to="/calls" icon="activity" tone="cyan" live={live > 0} />
        <Stat label="Completed calls" value={sc.ended || 0} to="/calls?status=ended" icon="check" tone="emerald" />
      </div>

      {admin && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <AdminLink to="/teachers" icon="teacher" label="Teacher accounts" value={data.total_teachers} />
          <AdminLink to="/classes" icon="classes" label="Classes" value={data.total_classes} />
          <AdminLink to="/classes" icon="alert" label="Classes without a tutor" value={data.unassigned_classes} warn />
        </div>
      )}

      {!admin && (
        <section className="mb-6">
          <h2 className="mb-3 text-xs font-bold tracking-[0.1em] text-muted-foreground uppercase">Your classes</h2>
          {data.classes.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {data.classes.map((c) => <ClassCard key={c.id} c={c} />)}
            </div>
          ) : (
            <Panel><p className="text-muted-foreground">You are not the class tutor of any class yet. Ask the administrator to assign you one.</p></Panel>
          )}
        </section>
      )}

      <Panel
        title="Recent calls"
        icon="phone"
        action={<Link to="/calls" className={cn(linkCls, "inline-flex items-center gap-1 text-[13px]")}>View all <Icon name="arrowRight" size={14} /></Link>}
      >
        <CallsTable calls={data.recent_calls} />
      </Panel>
    </>
  );
}

function Stat({ label, value, to, icon, tone, live }) {
  const t = TONES[tone];
  return (
    <Link
      to={to}
      className="glass group border-gradient relative block overflow-hidden rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover"
    >
      <span className={cn("absolute -top-10 -right-10 size-28 rounded-full opacity-60 blur-2xl transition-transform duration-500 group-hover:scale-150", t.glow)} />
      <div className="relative mb-4 flex items-center justify-between">
        <span className={cn("inline-flex size-10 items-center justify-center rounded-xl", t.chip)}>
          <Icon name={icon} size={20} />
        </span>
        {live && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/12 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-600 uppercase dark:text-cyan-300">
            <i className="size-1.5 animate-ping-soft rounded-full bg-current" /> Live
          </span>
        )}
      </div>
      <div className="relative text-[32px] leading-none font-extrabold tracking-tight tabular-nums">{value}</div>
      <div className="relative mt-1.5 text-[13px] font-semibold text-muted-foreground">{label}</div>
    </Link>
  );
}

function AdminLink({ to, icon, label, value, warn }) {
  const alert = warn && value > 0;
  return (
    <Link to={to} className="glass group flex items-center gap-3.5 rounded-2xl border px-4 py-3.5 transition-all hover:-translate-y-0.5 hover:shadow-card-hover">
      <span className={cn("inline-flex size-10 items-center justify-center rounded-xl", alert
        ? "bg-amber-500/14 text-amber-600 dark:text-amber-300"
        : "bg-brand-soft text-violet-600 dark:text-violet-300")}>
        <Icon name={icon} size={19} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xl leading-none font-extrabold tabular-nums">{value}</div>
        <div className="mt-1 text-[13px] font-semibold text-muted-foreground">{label}</div>
      </div>
      <Icon name="arrowRight" size={16} className="text-muted-foreground transition-transform group-hover:translate-x-1" />
    </Link>
  );
}
