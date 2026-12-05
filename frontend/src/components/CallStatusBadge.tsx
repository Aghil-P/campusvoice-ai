import type { CallJobStatus, CallStatus } from "../types";

const COLOR: Record<string, string> = {
  pending: "badge-gray",
  queued: "badge-blue",
  calling: "badge-blue",
  ringing: "badge-blue",
  in_progress: "badge-blue",
  completed: "badge-green",
  ended: "badge-green",
  failed: "badge-red",
  no_answer: "badge-yellow",
};

export default function CallStatusBadge({ status }: { status: CallJobStatus | CallStatus }) {
  return <span className={`badge ${COLOR[status] ?? "badge-gray"}`}>{status.replace("_", " ")}</span>;
}
