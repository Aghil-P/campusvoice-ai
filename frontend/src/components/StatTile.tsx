import type { ReactNode } from "react";

const TONES: Record<string, { bg: string; fg: string }> = {
  accent: { bg: "var(--accent-soft)", fg: "var(--accent-strong)" },
  green: { bg: "var(--green-soft)", fg: "var(--green)" },
  red: { bg: "var(--red-soft)", fg: "var(--red)" },
  yellow: { bg: "var(--yellow-soft)", fg: "var(--yellow)" },
  blue: { bg: "var(--blue-soft)", fg: "var(--blue)" },
};

export default function StatTile({
  label,
  value,
  sub,
  icon,
  tone = "accent",
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: ReactNode;
  tone?: keyof typeof TONES;
}) {
  const t = TONES[tone];
  return (
    <div className="stat-tile">
      <div className="stat-tile-top">
        <span className="stat-tile-label">{label}</span>
        <span className="stat-tile-icon" style={{ background: t.bg, color: t.fg }}>
          {icon}
        </span>
      </div>
      <span className="stat-tile-value">{value}</span>
      {sub && <span className="stat-tile-sub">{sub}</span>}
    </div>
  );
}
