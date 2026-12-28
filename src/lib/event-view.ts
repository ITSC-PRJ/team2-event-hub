import {
  calculateProgress,
  getTaskReadiness,
  getTaskStatusLabel,
  isTaskCompleted,
} from "@/types/database";
import type {
  Event,
  EventStatus,
  ImpactResponse,
  Task,
  TaskStatus,
} from "@/types/database";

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

export const taskLabels = Object.fromEntries(
  (["todo", "in_progress", "in_review", "approved", "changes_requested", "blocked"] as TaskStatus[])
    .map((status) => [status, getTaskStatusLabel({ status, requires_approval: true })]),
);

export type EventInfo = Pick<Event, "id" | "title" | "event_date" | "start_time" | "location" | "status"> & {
  kind?: string;
  speaker?: string | null;
};
type TaskState = Pick<Task, "status" | "needs_review">;
type ReadinessRow = TaskState & Pick<Task, "id"> & Partial<Pick<Task, "event_id" | "title" | "depends_on">>;

// #11 returns reasons, but the board also needs IDs to link each pending input.
// Look up one source at a time so filtering the board never hides dependencies.
export function waitingInputs(task: ReadinessRow, byId: ReadonlyMap<string, ReadinessRow>) {
  const event_id = task.event_id ?? "";
  return [...new Set(task.depends_on)].filter((id) => {
    const source = byId.get(id);
    return !getTaskReadiness(
      { id: task.id, event_id, depends_on: [id] },
      source ? [{ ...source, title: source.title ?? "", event_id: source.event_id ?? event_id }] : [],
    ).ready;
  });
}

// Keep the event list and detail in sync when a notification updates an input
// before the linked publishing task is updated. This never writes to Supabase.
export function projectProgress<
  T extends TaskState &
    Pick<Task, "id" | "assignee_id"> & { depends_on?: string[]; requires_approval?: boolean },
>(tasks: T[]): T[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return tasks.map((t) => {
    if (!complete(t) || t.requires_approval !== false || !t.depends_on?.length) return t;
    return waitingInputs(t, byId).length ? { ...t, status: "in_progress" as const } : t;
  });
}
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

export type ResultKind = "caption" | "poster" | "combined" | "result" | "publication";
export type Submission = {
  version: number;
  retired?: boolean;
  caption?: string | null;
  poster?: string | null;
  template?: string;
  author?: string;
  sent?: string;
  reviewer?: string;
  decided?: string;
  decision?: "approved" | "changes_requested" | "in_review";
  feedback?: string | null;
};
export type TaskComment = {
  id: string;
  author: string;
  at: string;
  body: string;
  parent?: string;
  mentions: string[];
  links: string[];
  edited?: boolean;
};
export type Delivery = {
  to: string;
  target?: string;
  from: string;
  sent: string;
  version: number;
  accepted?: string;
};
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
  event_id?: string;
  change_version?: number;
  impact_response?: ImpactResponse | null;
  requires_approval?: boolean;
  version?: number;
  history?: string[];
  submissions?: Submission[];
  result_kind?: ResultKind;
  result_revision?: number;
  discussion?: TaskComment[];
  delivery?: Delivery;
  support?: { category: string; helper: string; response?: string };
  comments?: string[];
  change?: string;
  depends_on?: string[];
};

export const complete = isTaskCompleted;

export function progressOf(tasks: TaskState[]) {
  const { completed: done, total, percent } = calculateProgress(tasks);
  return { done, total, percent };
}

export function taskStatus(task: BoardTask) {
  return getTaskStatusLabel({ status: task.status, requires_approval: task.requires_approval ?? true });
}

// Text-only contexts (dependency links, CSV) cannot show the separate review badge.
export function taskLabel(task: BoardTask) {
  return taskStatus(task) + (task.needs_review ? " · Cần rà soát" : "");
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

export function deadline(iso?: string | null) {
  const ms = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(ms) ? "Chưa có hạn" : localTime.format(ms);
}
