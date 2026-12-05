import type { CampaignStatus } from "../types";

const COLOR: Record<CampaignStatus, string> = {
  draft: "badge-gray",
  in_progress: "badge-blue",
  completed: "badge-green",
  failed: "badge-red",
};

export default function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  return <span className={`badge ${COLOR[status]}`}>{status.replace("_", " ")}</span>;
}
