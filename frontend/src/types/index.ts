export type EnrollmentStatus = "active" | "inactive";
export type GuardianRelation = "mother" | "father" | "guardian";
export type FeeStatus = "pending" | "partial" | "paid" | "overdue";
export type CampaignPurpose = "attendance_alert" | "fee_reminder" | "general" | "custom";
export type CampaignTriggerType = "manual" | "automated";
export type CampaignStatus = "draft" | "in_progress" | "completed" | "failed";
export type CallJobStatus = "pending" | "queued" | "calling" | "completed" | "failed" | "no_answer";
export type CallStatus = "queued" | "ringing" | "in_progress" | "ended" | "failed";
export type TriggerRuleType = "attendance_below" | "fee_due_within_days";

export interface Guardian {
  id: number;
  student_id: number;
  relation: GuardianRelation;
  full_name: string;
  phone_number: string;
  email: string | null;
  is_primary_contact: boolean;
}

export interface Student {
  id: number;
  roll_number: string;
  first_name: string;
  last_name: string;
  class_name: string;
  section: string;
  enrollment_status: EnrollmentStatus;
  created_at: string;
}

export interface StudentDetail extends Student {
  guardians: Guardian[];
}

export interface StudentListResponse {
  total: number;
  items: Student[];
}

export interface SubjectAttendance {
  id: number;
  subject_name: string;
  total_classes: number;
  attended_classes: number;
  attendance_percent: number;
}

export interface AttendanceRecord {
  id: number;
  student_id: number;
  period_start: string;
  period_end: string;
  total_classes: number;
  attended_classes: number;
  attendance_percent: number;
  recorded_at: string;
  subjects: SubjectAttendance[];
}

export interface FeeRecord {
  id: number;
  student_id: number;
  fee_type: string;
  amount_due: number;
  amount_paid: number;
  due_date: string;
  status: FeeStatus;
  created_at: string;
  updated_at: string;
}

export interface CallJob {
  id: number;
  campaign_id: number;
  student_id: number;
  guardian_id: number;
  status: CallJobStatus;
  vapi_call_id: string | null;
  attempt_count: number;
  created_at: string;
}

export interface CampaignProgress {
  pending: number;
  queued: number;
  calling: number;
  completed: number;
  failed: number;
  no_answer: number;
  total: number;
}

export interface Campaign {
  id: number;
  name: string;
  purpose: CampaignPurpose;
  created_by: string;
  trigger_type: CampaignTriggerType;
  status: CampaignStatus;
  created_at: string;
  progress: CampaignProgress;
}

export interface CampaignDetail extends Campaign {
  call_jobs: CallJob[];
}

export interface CampaignTarget {
  mode: "individual" | "filter";
  student_ids?: number[];
  filter?: {
    min_attendance_below?: number;
    fee_overdue?: boolean;
  };
}

export interface CampaignCreateRequest {
  name: string;
  purpose: CampaignPurpose;
  created_by?: string;
  target: CampaignTarget;
}

export interface Call {
  id: number;
  call_job_id: number;
  vapi_call_id: string;
  status: CallStatus;
  ended_reason: string | null;
  duration_seconds: number | null;
  summary: string | null;
  recording_url: string | null;
  reason: string;
  started_at: string | null;
  ended_at: string | null;
}

export interface CallDetail extends Call {
  transcript: string | null;
}

export interface CallListResponse {
  total: number;
  items: Call[];
}

export interface TriggerRule {
  id: number;
  name: string;
  rule_type: TriggerRuleType;
  threshold_value: number;
  campaign_purpose: CampaignPurpose;
  is_active: boolean;
  last_run_at: string | null;
}
