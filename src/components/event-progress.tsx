"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, CalendarDays, CircleCheck, ListChecks, UserRound } from "lucide-react";
import { Empty, Summary } from "@/components/sheet-ui";
import { departments, deadline, progressOf, projectProgress } from "@/lib/event-view";
import { teams } from "@/lib/mastersheet";
import { getTaskStatusLabel, isTaskCompleted, type Department, type TaskStatus } from "@/types/database";
import type { BoardTask, EventInfo } from "@/lib/event-view";

type ProgressTask = Pick<
  BoardTask,
  "id" | "title" | "department" | "assignee_id" | "due_at" | "status" | "needs_review"
> & {
  event_id?: string;
  requires_approval?: boolean;
  depends_on?: string[];
};

type FilterKey = "all" | "blocked" | "review" | "overdue" | "unassigned";

const filters: { id: FilterKey; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "blocked", label: "Đang vướng" },
  { id: "review", label: "Chờ duyệt" },
  { id: "overdue", label: "Quá hạn" },
  { id: "unassigned", label: "Chưa nhận" },
];

const validStatuses: TaskStatus[] = [
  "todo",
  "in_progress",
  "blocked",
  "in_review",
  "changes_requested",
  "approved",
];
const validDepartments: Department[] = ["event", "media", "tech"];

function isProgressTask(value: unknown): value is ProgressTask {
  if (!value || typeof value !== "object") return false;
  const task = value as Record<string, unknown>;
  return (
    typeof task.id === "string" &&
    typeof task.title === "string" &&
    typeof task.department === "string" &&
    validDepartments.includes(task.department as Department) &&
    (typeof task.assignee_id === "string" || task.assignee_id === null) &&
    typeof task.due_at === "string" &&
    typeof task.status === "string" &&
    validStatuses.includes(task.status as TaskStatus) &&
    typeof task.needs_review === "boolean"
  );
}

function matchesFilter(task: ProgressTask, filter: FilterKey, now: number) {
  if (filter === "all") return true;
  if (filter === "blocked") return task.status === "blocked";
  if (filter === "review") return task.status === "in_review" && !task.needs_review;
  if (filter === "unassigned") return task.assignee_id === null && !isTaskCompleted(task);
  const due = Date.parse(task.due_at);
  return Number.isFinite(due) && due < now && !isTaskCompleted(task);
}

export function EventProgress({ event, initialTasks }: { event: EventInfo; initialTasks: BoardTask[] }) {
  const [tasks, setTasks] = useState<ProgressTask[]>(initialTasks);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState("");
  const currentTasks = useMemo(() => projectProgress(tasks), [tasks]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function refresh() {
      try {
        const response = await fetch(`/api/tasks?event_id=${encodeURIComponent(event.id)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || !Array.isArray(body?.data) || !body.data.every(isProgressTask)) {
          throw new Error("Không thể xác nhận dữ liệu tiến độ mới nhất.");
        }
        if (active) {
          setTasks(body.data);
          setError("");
          setNow(Date.now());
        }
      } catch (cause) {
        if (!active || (cause instanceof Error && cause.name === "AbortError")) return;
        setError("Chưa tải được dữ liệu mới nhất. Các số liệu đang hiển thị từ lần tải trước.");
      }
    }

    void refresh();
    const interval = window.setInterval(() => void refresh(), 30_000);
    const focus = () => void refresh();
    const visibility = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [event.id]);

  const visible = currentTasks.filter((task) => matchesFilter(task, filter, now));
  const counts = new Map(filters.map(({ id }) => [id, currentTasks.filter((task) => matchesFilter(task, id, now)).length]));
  const overall = progressOf(currentTasks);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-medium text-violet-700">{event.title}</p>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Tiến độ theo ban</h1>
        <p className="text-sm text-slate-600">
          {overall.done}/{overall.total} thẻ hoàn thành · Tính hoàn thành khi đã duyệt và không còn cần rà soát.
        </p>
      </header>

      <section aria-label="Tiến độ từng ban" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {teams.map((department) => {
          const rows = currentTasks.filter((task) => task.department === department);
          const progress = progressOf(rows);
          return (
            <article key={department} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="font-semibold text-slate-900">{departments[department]}</h2>
                <span className="text-sm font-semibold text-violet-700">
                  {rows.length ? `${progress.percent}%` : "—"}
                </span>
              </div>
              <Summary p={progress} />
            </article>
          );
        })}
      </section>

      <section className="space-y-4" aria-label="Bộ lọc thẻ">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Điểm nghẽn</h2>
          <p className="mt-1 text-sm text-slate-600">
            Quá hạn và chưa nhận chỉ tính thẻ chưa hoàn thành; một thẻ có thể xuất hiện trong nhiều nhóm. Chờ duyệt chỉ gồm thẻ đang nộp duyệt và không có cờ cần rà soát.
          </p>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Lọc thẻ theo tình trạng">
          {filters.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={`shrink-0 rounded-full border px-3 py-2 text-sm font-medium transition ${
                filter === id
                  ? "border-violet-700 bg-violet-700 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-violet-300"
              }`}
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {label} <span className="ml-1 opacity-75">{counts.get(id) ?? 0}</span>
            </button>
          ))}
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {error}
          </p>
        )}

        {visible.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {visible.map((task) => (
              <li key={task.id}>
                <Link
                  href={`/events/${event.id}?task=${encodeURIComponent(task.id)}`}
                  className="block h-full rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-violet-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold text-slate-900">{task.title}</h3>
                    {isTaskCompleted(task) ? (
                      <CircleCheck className="shrink-0 text-emerald-600" aria-label="Hoàn thành" />
                    ) : task.status === "blocked" ? (
                      <AlertCircle className="shrink-0 text-rose-600" aria-label="Đang vướng" />
                    ) : (
                      <ListChecks className="shrink-0 text-violet-600" aria-hidden="true" />
                    )}
                  </div>
                  <p className="mt-2 text-sm text-slate-600">
                    {departments[task.department]} · {getTaskStatusLabel({
                      status: task.status,
                      requires_approval: task.requires_approval ?? true,
                    })}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5" /> Hạn {deadline(task.due_at)}
                    </span>
                    {task.assignee_id ? (
                      <span className="inline-flex items-center gap-1">
                        <UserRound className="h-3.5 w-3.5" /> Đã giao
                      </span>
                    ) : (
                      <span>Chưa nhận</span>
                    )}
                    {task.needs_review && (
                      <span className="rounded-full bg-amber-50 px-2 py-1 font-medium text-amber-800">Cần rà soát</span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Không có thẻ trong nhóm này.</Empty>
        )}
      </section>
    </div>
  );
}
