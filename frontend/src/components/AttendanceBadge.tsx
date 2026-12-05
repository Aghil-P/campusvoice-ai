export default function AttendanceBadge({ percent }: { percent: number }) {
  const cls = percent >= 75 ? "badge-green" : percent >= 60 ? "badge-yellow" : "badge-red";
  return <span className={`badge ${cls}`}>{percent.toFixed(0)}%</span>;
}
