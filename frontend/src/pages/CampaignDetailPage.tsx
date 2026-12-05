import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import CallStatusBadge from "../components/CallStatusBadge";
import CampaignStatusBadge from "../components/CampaignStatusBadge";
import { AlertIcon, ChevronLeftIcon, RefreshIcon } from "../components/icons";
import { EmptyState } from "../components/Loading";
import type { CampaignDetail } from "../types";

export default function CampaignDetailPage() {
  const { id } = useParams();
  const campaignId = Number(id);
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  function load() {
    api
      .getCampaign(campaignId)
      .then((c) => {
        setCampaign(c);
        setError(null);
      })
      .catch(() => setError("Failed to load campaign."));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId]);

  async function retryFailed() {
    setRetrying(true);
    try {
      await api.retryCampaign(campaignId);
      load();
    } finally {
      setRetrying(false);
    }
  }

  if (error) {
    return (
      <div className="error-banner">
        <AlertIcon /> {error}
      </div>
    );
  }
  if (!campaign) {
    return (
      <div className="loading-block">
        <div className="skeleton" style={{ height: 100, borderRadius: 14 }} />
      </div>
    );
  }

  const done = campaign.progress.completed + campaign.progress.failed + campaign.progress.no_answer;
  const donePct = campaign.progress.total ? Math.round((done / campaign.progress.total) * 100) : 0;

  return (
    <div>
      <Link className="back-link" to="/campaigns">
        <ChevronLeftIcon width={14} height={14} /> Back to campaigns
      </Link>

      <div className="page-header">
        <div>
          <h2 style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {campaign.name}
            <CampaignStatusBadge status={campaign.status} />
          </h2>
          <p style={{ textTransform: "capitalize" }}>
            {campaign.purpose.replace("_", " ")} &middot; {campaign.trigger_type} trigger &middot; created{" "}
            {new Date(campaign.created_at).toLocaleString()}
          </p>
        </div>
        {campaign.progress.failed > 0 && (
          <button className="secondary" onClick={retryFailed} disabled={retrying}>
            <RefreshIcon width={14} height={14} /> {retrying ? "Retrying…" : `Retry ${campaign.progress.failed} failed`}
          </button>
        )}
      </div>

      <div className="card" style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div className="progress-bar" style={{ width: 220 }}>
          <div className="progress-bar-fill" style={{ width: `${donePct}%` }} />
        </div>
        <span className="text-secondary" style={{ fontSize: 13.5 }}>
          {done} of {campaign.progress.total} calls resolved ({donePct}%)
        </span>
        <span className="pill-row" style={{ marginLeft: "auto" }}>
          {campaign.progress.completed > 0 && <span className="badge badge-green">{campaign.progress.completed} completed</span>}
          {campaign.progress.calling + campaign.progress.queued > 0 && (
            <span className="badge badge-blue">{campaign.progress.calling + campaign.progress.queued} in progress</span>
          )}
          {campaign.progress.failed > 0 && <span className="badge badge-red">{campaign.progress.failed} failed</span>}
          {campaign.progress.no_answer > 0 && <span className="badge badge-yellow">{campaign.progress.no_answer} no answer</span>}
        </span>
      </div>

      {campaign.call_jobs.length === 0 ? (
        <div className="table-wrap">
          <EmptyState title="No call jobs" />
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Status</th>
                <th>Attempts</th>
              </tr>
            </thead>
            <tbody>
              {campaign.call_jobs.map((job) => (
                <tr key={job.id}>
                  <td>
                    <Link to={`/students/${job.student_id}`}>Student #{job.student_id}</Link>
                  </td>
                  <td>
                    <CallStatusBadge status={job.status} />
                  </td>
                  <td className="text-secondary">{job.attempt_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
