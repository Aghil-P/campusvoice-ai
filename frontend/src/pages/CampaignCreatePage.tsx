import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { AlertIcon, ChevronLeftIcon } from "../components/icons";
import type { CampaignPurpose } from "../types";

interface NavState {
  studentIds?: number[];
  filter?: { min_attendance_below?: number; fee_overdue?: boolean };
}

export default function CampaignCreatePage() {
  const location = useLocation();
  const navState = (location.state as NavState) || {};
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState<CampaignPurpose>("attendance_alert");
  const [mode, setMode] = useState<"individual" | "filter">(navState.studentIds ? "individual" : "filter");
  const [studentIdsInput, setStudentIdsInput] = useState(navState.studentIds?.join(",") ?? "");
  const [minAttendanceBelow, setMinAttendanceBelow] = useState(
    navState.filter?.min_attendance_below?.toString() ?? "",
  );
  const [feeOverdue, setFeeOverdue] = useState(navState.filter?.fee_overdue ?? false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const campaign = await api.createCampaign({
        name,
        purpose,
        target:
          mode === "individual"
            ? { mode: "individual", student_ids: studentIdsInput.split(",").map((s) => Number(s.trim())).filter(Boolean) }
            : {
                mode: "filter",
                filter: {
                  min_attendance_below: minAttendanceBelow ? Number(minAttendanceBelow) : undefined,
                  fee_overdue: feeOverdue || undefined,
                },
              },
      });
      navigate(`/campaigns/${campaign.id}`);
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? "Failed to create campaign.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <Link className="back-link" to="/campaigns">
        <ChevronLeftIcon width={14} height={14} /> Back to campaigns
      </Link>
      <div className="page-header">
        <div>
          <h2>New campaign</h2>
          <p>Target specific students, or reach everyone matching a filter.</p>
        </div>
      </div>

      {error && (
        <div className="error-banner">
          <AlertIcon /> {error}
        </div>
      )}

      <div className="card" style={{ maxWidth: 520 }}>
        <form className="form-grid" onSubmit={submit}>
          <label>
            Campaign name
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Low attendance follow-up" required />
          </label>
          <label>
            Purpose
            <select value={purpose} onChange={(e) => setPurpose(e.target.value as CampaignPurpose)}>
              <option value="attendance_alert">Attendance alert</option>
              <option value="fee_reminder">Fee reminder</option>
              <option value="general">General</option>
              <option value="custom">Custom</option>
            </select>
          </label>
          <label>
            Target
            <select value={mode} onChange={(e) => setMode(e.target.value as "individual" | "filter")}>
              <option value="individual">Specific students</option>
              <option value="filter">Filter (by attendance / fee status)</option>
            </select>
          </label>

          {mode === "individual" ? (
            <label>
              Student IDs (comma-separated)
              <input value={studentIdsInput} onChange={(e) => setStudentIdsInput(e.target.value)} placeholder="1, 4, 12" required />
            </label>
          ) : (
            <>
              <label>
                Attendance below (%)
                <input
                  type="number"
                  value={minAttendanceBelow}
                  onChange={(e) => setMinAttendanceBelow(e.target.value)}
                  placeholder="75"
                />
              </label>
              <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  style={{ width: "auto" }}
                  checked={feeOverdue}
                  onChange={(e) => setFeeOverdue(e.target.checked)}
                />
                Fee overdue / pending
              </label>
            </>
          )}

          <button type="submit" disabled={submitting} style={{ justifySelf: "start" }}>
            {submitting ? "Creating…" : "Create & dispatch campaign"}
          </button>
        </form>
      </div>
    </div>
  );
}
