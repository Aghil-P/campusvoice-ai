import { Link } from "react-router-dom";
import { api } from "../api";
import { Empty, ErrorText, Loading, PageHeader, Panel, REASONS, StatusBadge, formatDate, linkCls, useFetch } from "../components";
import { Icon } from "../icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress as ProgressBar } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export default function Campaigns() {
  const { data, error } = useFetch(() => api.get("/campaigns"), [], 8000);
  return (
    <>
      <PageHeader
        title="Campaigns"
        description="Start a new campaign by selecting students on the Students page."
        actions={<Button asChild variant="outline"><Link to="/students"><Icon name="plus" size={16} /> New campaign</Link></Button>}
      />
      <ErrorText error={error} />
      <Panel contentClassName="px-3 sm:px-4">
        {!data ? <Loading label="Loading campaigns" /> : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Name</TableHead><TableHead>Reason</TableHead><TableHead>To</TableHead>
                <TableHead>Created</TableHead><TableHead>Progress</TableHead><TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link className={linkCls} to={`/campaigns/${c.id}`}>{c.name}</Link>
                    {c.rule_id && <Badge variant="outline" className="ml-2 gap-1 border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300"><Icon name="bolt" size={11} /> Automated</Badge>}
                  </TableCell>
                  <TableCell>{REASONS[c.reason] || c.reason}</TableCell>
                  <TableCell className="capitalize">{c.target}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(c.created_at)}</TableCell>
                  <TableCell><Progress counts={c.status_counts} total={c.total_calls} /></TableCell>
                  <TableCell><StatusBadge status={c.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {data?.length === 0 && <Empty icon="campaign">No campaigns yet. Select students on the Students page to start one.</Empty>}
      </Panel>
    </>
  );
}

export function Progress({ counts, total, className }) {
  const done = (counts.ended || 0) + (counts.failed || 0);
  const pct = total ? (done * 100) / total : 0;
  return (
    <div className={cn("w-40", className)}>
      <ProgressBar value={pct} className="mb-1.5 h-2" />
      <div className="text-xs text-muted-foreground tabular-nums">
        <span className="font-semibold text-foreground">{done}/{total}</span> done
        {counts.failed ? <span className="text-rose-600 dark:text-rose-400"> · {counts.failed} failed</span> : ""}
      </div>
    </div>
  );
}
