/**
 * Hợp đồng kiểu dữ liệu TypeScript cho ITSC EventFlow.
 * Đồng bộ 100% với `supabase/schema.sql` và `docs/design.md`.
 * Tên field giữ nguyên `snake_case` khớp cột PostgreSQL để Frontend/API không cần map qua lại.
 */

export type EventStatus = "planning" | "active" | "completed";

export type Department = "event" | "media" | "tech";

export type MemberRole = "event_lead" | "dept_lead" | "member";

export type TaskStatus =
  | "todo"
  | "in_progress"
  | "blocked"
  | "in_review"
  | "changes_requested"
  | "approved";

export type UsedField = "start_time" | "event_date" | "location" | "speaker";

export type ImpactResponse = "updated" | "not_affected" | "need_help";

export type NotificationType =
  | "event_changed"
  | "task_assigned"
  | "review_result";

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface Event {
  id: string;
  title: string;
  event_date: string;
  start_time: string;
  location: string;
  speaker: string | null;
  status: EventStatus;
  shared_notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface EventMember {
  id: string;
  event_id: string;
  user_id: string | null;
  display_name: string;
  email: string;
  department: Department;
  role: MemberRole;
}

export interface Task {
  id: string;
  event_id: string;
  title: string;
  description: string | null;
  department: Department;
  assignee_id: string | null;
  due_at: string;
  status: TaskStatus;
  blocker_note: string | null;
  checklist: ChecklistItem[];
  caption_text: string | null;
  poster_url: string | null;
  review_note: string | null;
  used_fields: UsedField[];
  needs_review: boolean;
  impact_response: ImpactResponse | null;
  created_at: string;
}

export interface Notification {
  id: string;
  event_id: string;
  task_id: string | null;
  recipient_id: string;
  type: NotificationType;
  title: string;
  old_value: string | null;
  new_value: string | null;
  is_read: boolean;
  email_sent: boolean;
  created_at: string;
}

/** Payload cho POST /api/tasks */
export interface CreateTaskPayload {
  event_id: string;
  title: string;
  description?: string | null;
  department: Department;
  assignee_id?: string | null;
  due_at: string;
  used_fields?: UsedField[];
}

/** Payload cập nhật 1 phần cho PATCH /api/tasks/[id] */
export interface UpdateTaskPayload {
  title?: string;
  description?: string | null;
  department?: Department;
  assignee_id?: string | null;
  due_at?: string;
  status?: TaskStatus;
  blocker_note?: string | null;
  checklist?: ChecklistItem[];
  caption_text?: string | null;
  poster_url?: string | null;
  review_note?: string | null;
  used_fields?: UsedField[];
  needs_review?: boolean;
  impact_response?: ImpactResponse | null;
}

/** Payload cho POST /api/events/[id]/notify (Tech Challenge) */
export interface NotifyEventChangePayload {
  field: UsedField;
  old_value: string;
  new_value: string;
  preview_only?: boolean;
}

export interface NotifyEventChangePreviewResult {
  affected_tasks: Task[];
}

export interface NotifyEventChangeResult {
  affected_count: number;
  notified_user_ids: string[];
  email_status: "sent" | "partial" | "skipped" | "failed";
}

/** Quy tắc kiểm tra thẻ Truyền thông đạt trạng thái "Bài đăng sẵn sàng". */
export function isPostReady(task: Task): boolean {
  return Boolean(
    task.caption_text?.trim() &&
      task.poster_url?.trim() &&
      task.status === "approved" &&
      !task.needs_review
  );
}
