import { useParams } from "react-router-dom";
import { api } from "../api";
import { CallsTable, ErrorText, InfoGrid, InfoItem, Loading, PageHeader, Panel, REASONS, StatusBadge, formatDate, useFetch } from "../components";
import { Progress } from "./Campaigns";

export default function CampaignDetail() {
  const { id } = useParams();
  const { data: c, error } = useFetch(() => api.get(`/campaigns/${id}`), [id], 5000);
  if (error) return <ErrorText error={error} />;
  if (!c) return <Loading />;
  return (
    <>
      <PageHeader eyebrow="Campaign" title={c.name} actions={<StatusBadge status={c.status} />} />
      <Panel>
        <InfoGrid>
          <InfoItem label="Reason">{REASONS[c.reason] || c.reason}</InfoItem>
          <InfoItem label="Calling"><span className="capitalize">{c.target}</span></InfoItem>
          <InfoItem label="Created">{formatDate(c.created_at)}</InfoItem>
          {c.message && <InfoItem label="Message" span>{c.message}</InfoItem>}
          <InfoItem label="Progress" span><Progress counts={c.status_counts} total={c.total_calls} className="w-full max-w-md" /></InfoItem>
        </InfoGrid>
      </Panel>
      <Panel title="Calls" icon="phone">
        <CallsTable calls={c.calls} />
      </Panel>
    </>
  );
}
