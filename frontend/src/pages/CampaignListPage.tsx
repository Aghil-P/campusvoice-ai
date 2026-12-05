import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import CampaignStatusBadge from "../components/CampaignStatusBadge";
import { AlertIcon, PlusIcon } from "../components/icons";
import { EmptyState, TableSkeleton } from "../components/Loading";
import PageHeader from "../components/PageHeader";
import type { Campaign } from "../types";

export default function CampaignListPage() {
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const campaignsRef = useRef<Campaign[]>([]);

  function load() {
    api
      .listCampaigns()
      .then((data) => {
        setCampaigns(data);
        campaignsRef.current = data;
        setError(null);
      })
      .catch(() => setError("Failed to load campaigns."));
  }

  useEffect(() => {
    load();
    const intervalId = window.setInterval(() => {
      if (campaignsRef.current.some((c) => c.status === "in_progress")) load();
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div>
      <PageHeader
        title="Campaigns"
        description="Outreach calls grouped by purpose and target."
        actions={
          <Link to="/campaigns/new">
            <button>
              <PlusIcon width={14} height={14} /> New campaign
            </button>
          </Link>
        }
      />
      {error && (
        <div className="error-banner">
          <AlertIcon /> {error}
        </div>
      )}

      {campaigns === null ? (
        <TableSkeleton rows={5} cols={4} />
      ) : campaigns.length === 0 ? (
        <div className="table-wrap">
          <EmptyState title="No campaigns yet" description="Create your first campaign to start reaching out to guardians." />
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
                <th></th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => {
                const done = c.progress.completed + c.progress.failed + c.progress.no_answer;
                const donePct = c.progress.total ? Math.round((done / c.progress.total) * 100) : 0;
                return (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 600 }}>
                      <Link to={`/campaigns/${c.id}`}>{c.name}</Link>
                    </td>
                    <td className="text-secondary" style={{ textTransform: "capitalize" }}>
                      {c.purpose.replace("_", " ")}
                    </td>
                    <td>
                      <CampaignStatusBadge status={c.status} />
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div className="progress-bar">
                          <div className="progress-bar-fill" style={{ width: `${donePct}%` }} />
                        </div>
                        <small className="text-muted">
                          {done}/{c.progress.total}
                        </small>
                      </div>
                    </td>
                    <td>
                      <Link to={`/campaigns/${c.id}`}>View &rarr;</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
