import axios from "axios";
import type {
  Call,
  CallDetail,
  CallListResponse,
  Campaign,
  CampaignCreateRequest,
  CampaignDetail,
  FeeRecord,
  AttendanceRecord,
  Student,
  StudentDetail,
  StudentListResponse,
  TriggerRule,
} from "../types";

const baseURL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const http = axios.create({ baseURL });

export interface StudentSearchParams {
  search?: string;
  class_name?: string;
  min_attendance_below?: number;
  fee_status?: string;
  page?: number;
  page_size?: number;
}

export const api = {
  listStudents: (params: StudentSearchParams = {}) =>
    http.get<StudentListResponse>("/api/students", { params }).then((r) => r.data),

  getStudent: (id: number) => http.get<StudentDetail>(`/api/students/${id}`).then((r) => r.data),

  createStudent: (payload: Partial<StudentDetail>) =>
    http.post<StudentDetail>("/api/students", payload).then((r) => r.data),

  getStudentAttendance: (id: number) =>
    http.get<AttendanceRecord[]>(`/api/students/${id}/attendance`).then((r) => r.data),

  getStudentFees: (id: number) => http.get<FeeRecord[]>(`/api/students/${id}/fees`).then((r) => r.data),

  getStudentCalls: (id: number) => http.get<Call[]>(`/api/students/${id}/calls`).then((r) => r.data),

  listCampaigns: () => http.get<Campaign[]>("/api/campaigns").then((r) => r.data),

  getCampaign: (id: number) => http.get<CampaignDetail>(`/api/campaigns/${id}`).then((r) => r.data),

  createCampaign: (payload: CampaignCreateRequest) =>
    http.post<CampaignDetail>("/api/campaigns", payload).then((r) => r.data),

  retryCampaign: (id: number) => http.post<CampaignDetail>(`/api/campaigns/${id}/retry-failed`).then((r) => r.data),

  listCalls: (params: { student_id?: number; status?: string } = {}) =>
    http.get<CallListResponse>("/api/calls", { params }).then((r) => r.data),

  getCall: (id: number) => http.get<CallDetail>(`/api/calls/${id}`).then((r) => r.data),

  listTriggerRules: () => http.get<TriggerRule[]>("/api/trigger-rules").then((r) => r.data),

  runTriggerCheck: () => http.post("/api/trigger-rules/run-check").then((r) => r.data),
};

export function studentName(s: Pick<Student, "first_name" | "last_name">): string {
  return `${s.first_name} ${s.last_name}`;
}
