import type { Event, EventStatus, Task, TaskStatus } from "@/types/database";

export const eventLabels: Record<EventStatus, string> = {
  active: "Đang triển khai",
  planning: "Lên kế hoạch",
  completed: "Đã kết thúc",
};

export const departments = {
  event: "Sự kiện",
  media: "Truyền thông",
  tech: "Tech",
} as const;

export const taskLabels: Record<TaskStatus, string> = {
  todo: "Chưa làm",
  in_progress: "Đang làm",
  in_review: "Chờ duyệt",
  approved: "Đã duyệt",
  changes_requested: "Cần sửa",
  blocked: "Đang vướng",
};

export type EventInfo = Pick<Event, "id" | "title" | "event_date" | "start_time" | "location" | "status"> & {
  kind?: string;
};
type TaskState = Pick<Task, "status" | "needs_review">;
export type EventSummary = EventInfo & {
  progress: ReturnType<typeof progressOf>;
  review: number;
  recheck: number;
  free: number;
};
export function summarize(
  event: EventInfo,
  tasks: (TaskState & { assignee_id: string | null })[],
): EventSummary {
  return {
    ...event,
    progress: progressOf(tasks),
    review: tasks.filter((t) => t.status === "in_review" && !t.needs_review).length,
    recheck: tasks.filter((t) => t.needs_review).length,
    free: tasks.filter((t) => !t.assignee_id && !complete(t)).length,
  };
}

// Optional while deployments may still use the original schema from #2.
export type BoardTask = Pick<
  Task,
  | "id"
  | "title"
  | "department"
  | "description"
  | "assignee_id"
  | "due_at"
  | "status"
  | "needs_review"
  | "checklist"
  | "blocker_note"
  | "review_note"
  | "caption_text"
  | "poster_url"
  | "used_fields"
> & {
  owner: string;
  requires_approval?: boolean;
  version?: number;
  history?: string[];
  comments?: string[];
  change?: string;
  depends_on?: string[];
};

export function complete(task: TaskState) {
  return task.status === "approved" && !task.needs_review;
}

export function progressOf(tasks: TaskState[]) {
  const done = tasks.filter(complete).length;
  return {
    done,
    total: tasks.length,
    percent: tasks.length ? Math.round((100 * done) / tasks.length) : 0,
  };
}

export function taskLabel(task: BoardTask) {
  if (task.needs_review) return "Cần rà soát";
  if (task.status === "approved" && task.requires_approval === false) return "Hoàn thành";
  return taskLabels[task.status];
}

export function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

export function eventDate(date: string) {
  return date.split("-").reverse().join("/");
}

const localTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function deadline(iso: string) {
  return localTime.format(new Date(iso));
}
