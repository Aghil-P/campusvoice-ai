import type { FeeStatus } from "../types";

const COLOR: Record<FeeStatus, string> = {
  paid: "badge-green",
  partial: "badge-yellow",
  pending: "badge-gray",
  overdue: "badge-red",
};

export default function FeeStatusBadge({ status }: { status: FeeStatus }) {
  return <span className={`badge ${COLOR[status]}`}>{status}</span>;
}
