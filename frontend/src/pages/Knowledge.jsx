import { useState } from "react";
import { api, isAdmin } from "../api";
import { Empty, ErrorText, Loading, PageHeader, Panel, Spinner, formatDate, useConfirm, useFetch } from "../components";
import { Icon } from "../icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function Knowledge() {
  const admin = isAdmin();
  const confirm = useConfirm();
  const { data: docs, error, reload } = useFetch(() => api.get("/knowledge"), []);
  const [uploading, setUploading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const upload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    setUploading(true);
    setActionError("");
    try {
      await api.upload("/knowledge", fd);
      reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const remove = async (d) => {
    const ok = await confirm({
      title: `Remove ${d.filename}?`,
      description: "The assistant will no longer use this document to answer questions.",
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;
    await api.del(`/knowledge/${d.id}`);
    reload();
  };

  const search = async () => {
    if (!query.trim() || searching) return;
    setSearching(true);
    setSearchError("");
    try {
      setResult(await api.post("/knowledge/search", { query }));
    } catch (err) {
      setSearchError(err.message);
      setResult(null);
    } finally {
      setSearching(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Knowledge Base"
        description="The voice assistant answers general questions (policies, rules, calendar, notices) from these documents."
        actions={admin &&
          <Button asChild className={uploading ? "pointer-events-none opacity-70" : ""}>
            <label className="cursor-pointer">
              {uploading ? <><Spinner /> Indexing…</> : <><Icon name="upload" size={16} /> Upload PDF / TXT / MD</>}
              <input type="file" accept=".pdf,.txt,.md" hidden onChange={upload} disabled={uploading} />
            </label>
          </Button>
        }
      />
      <ErrorText error={error || actionError} />

      <Panel title="Documents" icon="book" contentClassName="px-3 sm:px-4">
        {!docs ? <Loading label="Loading documents" /> : (
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Document</TableHead><TableHead>Chunks</TableHead><TableHead>Uploaded</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {docs.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <span className="flex items-center gap-2.5 font-semibold">
                      <span className="inline-flex size-8 items-center justify-center rounded-lg bg-brand-soft text-violet-600 dark:text-violet-300"><Icon name="file" size={15} /></span>
                      {d.filename}
                    </span>
                  </TableCell>
                  <TableCell className="tabular-nums">{d.chunk_count}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(d.uploaded_at)}</TableCell>
                  <TableCell className="text-right">
                    {admin && (
                      <Button variant="ghost" size="sm" className="text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400" onClick={() => remove(d)}>
                        <Icon name="trash" size={14} /> Remove
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {docs?.length === 0 && <Empty icon="book">No documents yet. Upload your college policies to get started.</Empty>}
      </Panel>

      <Panel title="Test a question" icon="sparkles" className="border-gradient">
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-60 flex-1">
            <Icon name="search" size={16} className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Which courses does the college offer?" value={query}
              onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} />
          </div>
          <Button onClick={search} disabled={!query.trim() || searching}>
            {searching ? <><Spinner /> Searching…</> : "Search"}
          </Button>
        </div>
        <ErrorText error={searchError} />
        {result && <SearchResult result={result} />}
      </Panel>
    </>
  );
}

/** Answer (only when confident) followed by a collapsed list of the sources it came from. */
function SearchResult({ result }) {
  const { answer, generated, threshold, sources } = result;
  return (
    <div className="mt-5 grid animate-rise gap-3">
      {answer ? (
        <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.06] p-4">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-violet-700 dark:text-violet-300">
            <Icon name="sparkles" size={13} /> {generated ? "Answer" : "Best matching passage"}
          </div>
          <p className="m-0 text-[15px] leading-relaxed whitespace-pre-wrap">{answer}</p>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-4 text-sm">
          <Icon name="alert" size={18} className="mt-0.5 text-amber-600 dark:text-amber-300" />
          <div>
            <b className="block">No confident answer</b>
            <span className="text-muted-foreground">
              {sources.length
                ? "The closest passages don't actually answer this question."
                : `Nothing in your documents matched with a relevance of ${threshold} or higher.`}
            </span>
          </div>
        </div>
      )}

      {sources.length > 0 && (
        <details className="group rounded-xl border bg-muted/30">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold select-none [&::-webkit-details-marker]:hidden">
            <Icon name="arrowRight" size={14} className="transition-transform group-open:rotate-90" />
            Sources and relevance
            <span className="ml-auto text-xs font-medium text-muted-foreground">{sources.length} {sources.length === 1 ? "passage" : "passages"}</span>
          </summary>
          <ul className="m-0 grid list-none gap-2 px-3 pb-3">
            {sources.map((s, i) => (
              <li key={i}>
                <details className="group/src rounded-lg border bg-card">
                  <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm select-none [&::-webkit-details-marker]:hidden">
                    <Icon name="file" size={14} className="text-muted-foreground" />
                    <span className="font-semibold">{s.source}</span>
                    <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                        <span className="block h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400" style={{ width: `${Math.max(0, Math.min(1, s.score)) * 100}%` }} />
                      </span>
                      relevance {s.score.toFixed(2)}
                    </span>
                    <Icon name="arrowRight" size={13} className="text-muted-foreground transition-transform group-open/src:rotate-90" />
                  </summary>
                  <p className="m-0 border-t px-3 py-3 text-[13.5px] leading-relaxed whitespace-pre-wrap text-foreground/85">{s.text}</p>
                </details>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
