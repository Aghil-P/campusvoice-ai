import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import CampaignStatusBadge from "../components/CampaignStatusBadge";
import { AlertIcon, CampaignsIcon, FeeIcon, PhoneIcon, StudentsIcon } from "../components/icons";
import { EmptyState, TableSkeleton } from "../components/Loading";
import PageHeader from "../components/PageHeader";
import StatTile from "../components/StatTile";
import type { Campaign } from "../types";

interface Stats {
  totalStudents: number;
  lowAttendanceCount: number;
  activeCampaigns: number;
  totalCalls: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.listStudents({ page_size: 1 }),
      api.listStudents({ min_attendance_below: 75, page_size: 1 }),
      api.listCampaigns(),
      api.listCalls(),
    ])
      .then(([students, lowAttendance, campaignsList, calls]) => {
        setStats({
          totalStudents: students.total,
          lowAttendanceCount: lowAttendance.total,
          activeCampaigns: campaignsList.filter((c) => c.status === "in_progress").length,
          totalCalls: calls.total,
        });
        setCampaigns(campaignsList.slice(0, 6));
        setError(null);
      })
      .catch(() => setError("Failed to load dashboard data. Is the backend running?"));
  }, []);

  return (
    <div>
      <PageHeader
        title="Overview"
        description="A snapshot of students, campaigns, and outreach activity."
        actions={
          <Link to="/campaigns/new">
            <button>New campaign</button>
          </Link>
        }
      />

      {error && <div className="error-banner"><AlertIcon /> {error}</div>}

      {!stats ? (
        <div className="stat-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div className="stat-tile" key={i}>
              <div className="skeleton" style={{ height: 60 }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="stat-grid">
          <StatTile label="Total students" value={stats.totalStudents} icon={<StudentsIcon />} tone="accent" />
          <StatTile
            label="Below 75% attendance"
            value={stats.lowAttendanceCount}
            icon={<AlertIcon />}
            tone="red"
            sub={stats.lowAttendanceCount > 0 ? "Needs outreach" : "All clear"}
          />
          <StatTile label="Active campaigns" value={stats.activeCampaigns} icon={<CampaignsIcon />} tone="blue" />
          <StatTile label="Total calls placed" value={stats.totalCalls} icon={<PhoneIcon />} tone="green" />
        </div>
      )}

      <div className="card-title" style={{ marginTop: 4 }}>
        Recent campaigns
      </div>
      {campaigns === null ? (
        <TableSkeleton rows={4} cols={4} />
      ) : campaigns.length === 0 ? (
        <div className="table-wrap">
          <EmptyState title="No campaigns yet" description="Create your first campaign to start reaching out." />
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Purpose</th>
                <th>Status</th>
                <th>Progress</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link to={`/campaigns/${c.id}`}>{c.name}</Link>
                  </td>
                  <td className="text-secondary">{c.purpose.replace("_", " ")}</td>
                  <td>
                    <CampaignStatusBadge status={c.status} />
                  </td>
                  <td>
                    <span className="text-secondary">
                      {c.progress.completed + c.progress.failed + c.progress.no_answer}/{c.progress.total}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card" style={{ marginTop: 18, display: "flex", gap: 24 }}>
        <QuickLink to="/students" icon={<StudentsIcon />} label="Manage students" />
        <QuickLink to="/campaigns/new" icon={<CampaignsIcon />} label="Launch a campaign" />
        <QuickLink to="/students?min_attendance_below=75" icon={<FeeIcon />} label="Review fee status" />
      </div>
    </div>
  );
}

function QuickLink({ to, icon, label }: { to: string; icon: ReactNode; label: string }) {
  return (
    <Link to={to} style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-primary)", fontWeight: 600, fontSize: 13.5 }}>
      <span style={{ color: "var(--accent)" }}>{icon}</span>
      {label}
    </Link>
  );
}
