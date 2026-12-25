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

export interface ReviewHistoryEntry {
  version: number;
  submitted_at: string;
  submitted_by: string | null;
  caption_text?: string | null;
  poster_url?: string | null;
  decision: "submitted" | "approved" | "changes_requested";
  review_note?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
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
  requires_approval: boolean;
  depends_on: string[];
  review_history: ReviewHistoryEntry[];
  change_version: number;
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
  requires_approval?: boolean;
  depends_on?: string[];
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
  requires_approval?: boolean;
  depends_on?: string[];
  review_history?: ReviewHistoryEntry[];
  change_version?: number;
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

export interface ProgressSummary {
  completed: number;
  total: number;
  needsReview: number;
  percent: number;
}

export interface PostReadiness {
  ready: boolean;
  missingReasons: string[];
}

/** Một thẻ được tính hoàn tất khi đã `approved` và không còn cờ `needs_review`. */
export function isTaskCompleted(
  task: Pick<Task, "status" | "needs_review">
): boolean {
  return task.status === "approved" && !task.needs_review;
}

/** Nhãn hiển thị dùng chung cho 6 status (phân biệt việc thường vs việc cần duyệt). */
export function getTaskStatusLabel(
  task: Pick<Task, "status" | "requires_approval">
): string {
  switch (task.status) {
    case "todo":
      return "Chưa làm";
    case "in_progress":
      return "Đang làm";
    case "blocked":
      return "Đang vướng";
    case "in_review":
      return "Chờ duyệt";
    case "changes_requested":
      return "Cần sửa lại";
    case "approved":
      return task.requires_approval ? "Đã duyệt" : "Hoàn thành";
  }
}

/** Công thức tính tiến độ dùng chung cho `/`, `/events/[id]` và `/events/[id]/progress`. */
export function calculateProgress(
  tasks: Pick<Task, "status" | "needs_review">[]
): ProgressSummary {
  const total = tasks.length;
  const completed = tasks.filter(isTaskCompleted).length;
  const needsReview = tasks.filter((task) => task.needs_review).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, total, needsReview, percent };
}

/** Truy vấn ngược "Ai đang chờ mình" từ danh sách task hiện có (không lưu trùng 2 nơi). */
export function getTaskDependents(taskId: string, allTasks: Task[]): Task[] {
  return allTasks.filter((task) => task.depends_on.includes(taskId));
}

/** Kiểm tra điều kiện "Bài đăng sẵn sàng" kèm danh sách lý do còn thiếu. */
export function getPostReadiness(
  task: Task,
  allTasks?: Task[]
): PostReadiness {
  const missingReasons: string[] = [];

  if (!task.caption_text?.trim()) {
    missingReasons.push("Thiếu caption");
  }
  if (!task.poster_url?.trim()) {
    missingReasons.push("Thiếu link poster");
  }
  if (task.status !== "approved") {
    missingReasons.push("Chưa được duyệt");
  }
  if (task.needs_review) {
    missingReasons.push("Cần rà soát sau khi đổi thông tin sự kiện");
  }

  if (allTasks && task.depends_on.length > 0) {
    for (const depId of task.depends_on) {
      const dep = allTasks.find((item) => item.id === depId);
      if (!dep || !isTaskCompleted(dep)) {
        missingReasons.push(
          dep
            ? `Đang chờ: ${dep.title}`
            : "Đang chờ thẻ phụ thuộc chưa hoàn thành"
        );
      }
    }
  }

  return {
    ready: missingReasons.length === 0,
    missingReasons,
  };
}

/** Quy tắc kiểm tra thẻ Truyền thông đạt trạng thái "Bài đăng sẵn sàng". */
export function isPostReady(task: Task, allTasks?: Task[]): boolean {
  return getPostReadiness(task, allTasks).ready;
}
