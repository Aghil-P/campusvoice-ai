import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import {
  ErrorText, InfoGrid, InfoItem, Loading, PageHeader, Panel, REASONS, Spinner, StudentLink, StatusBadge,
  formatDate, formatDuration, linkCls, useFetch,
} from "../components";
import { Icon } from "../icons";
import { Button } from "@/components/ui/button";

/** Player for the call's recording. Loaded once (not on every poll of the call), with the session token. */
function Recording({ callId }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let objectUrl;
    let cancelled = false;
    api.fileUrl(`/calls/${callId}/recording`)
      .then((f) => {
        objectUrl = f?.url;
        if (f && !cancelled) setFile(f);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [callId]);

  if (error) return <p className="text-muted-foreground">{error}</p>;
  if (!file) return <p className="flex items-center gap-2 text-muted-foreground"><Spinner className="size-3.5" /> Loading recording…</p>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <audio controls preload="metadata" src={file.url} className="h-10 min-w-0 flex-1" />
      <Button variant="outline" size="sm" asChild>
        <a href={file.url} download={`call-${callId}.${file.type.includes("wav") ? "wav" : "mp3"}`}>Download</a>
      </Button>
    </div>
  );
}

export default function CallDetail() {
  const { id } = useParams();
  const { data: c, error, reload } = useFetch(() => api.get(`/calls/${id}`), [id], 5000);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  if (error) return <ErrorText error={error} />;
  if (!c) return <Loading />;

  const regenerate = async () => {
    setBusy(true);
    try {
      await api.post(`/calls/${id}/summarize`);
      reload();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow={c.direction === "inbound" ? "Incoming call" : "Outgoing call"}
        title={`Call #${c.id}`}
        actions={<StatusBadge status={c.status} />}
      />
      <Panel>
        <InfoGrid>
          <InfoItem label="Student" icon="students"><StudentLink call={c} /></InfoItem>
          <InfoItem label={c.direction === "inbound" ? "Caller" : "Called"} icon="phone"><span className="capitalize">{c.target}</span> <span className="text-muted-foreground">({c.phone || "-"})</span></InfoItem>
          <InfoItem label="Reason">{REASONS[c.reason] || c.reason}</InfoItem>
          <InfoItem label="Started">{formatDate(c.created_at)}</InfoItem>
          <InfoItem label="Duration"><span className="tabular-nums">{formatDuration(c.duration_seconds)}</span></InfoItem>
          <InfoItem label="Ended reason">{c.ended_reason || "-"}</InfoItem>
          {c.campaign_id && <InfoItem label="Campaign"><Link className={linkCls} to={`/campaigns/${c.campaign_id}`}>View campaign</Link></InfoItem>}
          {c.message && <InfoItem label="Message" span>{c.message}</InfoItem>}
        </InfoGrid>
        {c.error && <ErrorText error={c.error} className="mt-5 mb-0" />}
      </Panel>

      <Panel
        title="AI summary"
        icon="sparkles"
        className="border-gradient"
        action={c.status === "ended" && (
          <Button variant="outline" size="sm" disabled={busy} onClick={regenerate}>
            {busy ? <><Spinner className="size-3.5" /> Generating…</> : <><Icon name="sparkles" size={14} /> Regenerate</>}
          </Button>
        )}
      >
        <ErrorText error={actionError} />
        <p className="text-[15px] leading-relaxed">
          {c.summary || <span className="text-muted-foreground">{c.status === "ended" ? "Summary is being generated…" : "Available after the call ends."}</span>}
        </p>
      </Panel>

      <Panel title="Recording" icon="play">
        {c.has_recording
          ? <Recording callId={c.id} />
          : <p className="text-muted-foreground">{c.status === "ended" ? "No recording for this call." : "Available after the call ends."}</p>}
      </Panel>

      <Panel title="Transcript" icon="file">
        {c.transcript
          ? <pre className="m-0 max-h-130 overflow-auto rounded-xl border bg-muted/50 px-5 py-4 font-sans text-[13.5px] leading-7 whitespace-pre-wrap text-foreground/85">{c.transcript}</pre>
          : <p className="text-muted-foreground">No transcript yet.</p>}
      </Panel>
    </>
  );
}
