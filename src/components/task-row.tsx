import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  FileText,
  Waypoints,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { complete, deadline, taskLabel, type BoardTask } from "@/lib/event-view";
import type { UsedField } from "@/types/database";

const fieldNames: Record<UsedField, string> = {
  start_time: "Giờ bắt đầu",
  event_date: "Ngày tổ chức",
  location: "Địa điểm",
  speaker: "Diễn giả",
};

export function TaskBadge({ task }: { task: BoardTask }) {
  const color = task.needs_review
    ? "bg-orange-100 text-orange-900"
    : {
        approved: "bg-emerald-50 text-emerald-800",
        todo: "bg-slate-100 text-slate-600",
        in_progress: "bg-blue-50 text-blue-800",
        in_review: "bg-amber-50 text-amber-800",
        blocked: "bg-red-50 text-red-800",
        changes_requested: "bg-rose-50 text-rose-800",
      }[task.status];
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium", color)}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {taskLabel(task)}
    </span>
  );
}

type TaskProps = {
  task: BoardTask;
  byId: Map<string, BoardTask>;
  open: (id: string) => void;
};

function dependencies(t: BoardTask, byId: Map<string, BoardTask>) {
  return (t.depends_on ?? []).map((id) => byId.get(id));
}

export function TaskDetails({ task: t, byId, open }: TaskProps) {
  const links = dependencies(t, byId);
  const poster = t.poster_url?.trim();
  return (
    <div className="grid gap-5 whitespace-pre-line text-[13px] leading-relaxed [overflow-wrap:anywhere] xl:grid-cols-3 [&_h3]:mb-2 [&_h3]:font-semibold [&_h3]:text-violet-800">
      <section>
        <h3>Yêu cầu & checklist</h3>
        <p className="mb-2">{t.description || "Chưa có mô tả."}</p>
        {t.checklist.map((item, i) => (
          <div key={i} className="flex gap-2">
            {item.done ? (
              <CheckCircle2 aria-label="Đã xong" size={15} className="mt-1 shrink-0 text-emerald-600" />
            ) : (
              <Circle aria-label="Chưa xong" size={15} className="mt-1 shrink-0 text-slate-400" />
            )}
            {item.label}
          </div>
        ))}
        {t.blocker_note && <p className="mt-2 text-red-700">Vướng mắc · {t.blocker_note}</p>}
      </section>
      <section>
        <h3>Điều kiện & thông tin liên quan</h3>
        {!links.length && <p>Chưa có điều kiện đầu vào.</p>}
        {links.map((other, i) =>
          other ? (
            <button
              key={other.id}
              onClick={() => open(other.id)}
              className="mb-1 block text-left text-violet-700 hover:underline"
            >
              {other.title} · {taskLabel(other)}
            </button>
          ) : (
            <p key={i}>Không tìm thấy việc liên quan.</p>
          ),
        )}
        {!!t.used_fields.length && (
          <p className="mt-2 text-slate-600">
            Dùng thông tin · {t.used_fields.map((f) => fieldNames[f]).join(", ")}
          </p>
        )}
      </section>
      <section>
        <h3>Bản nộp & phản hồi</h3>
        {t.caption_text && <p>{t.caption_text}</p>}
        {poster &&
          (/^https?:\/\//i.test(poster) ? (
            <a
              className="font-semibold text-violet-700 underline"
              target="_blank"
              rel="noreferrer"
              href={poster}
            >
              Mở poster
            </a>
          ) : (
            <p>Liên kết poster không hợp lệ.</p>
          ))}
        {!t.caption_text && !poster && <p>Chưa có bản nộp.</p>}
        {t.review_note && <p className="mt-2">Góp ý · {t.review_note}</p>}
      </section>
    </div>
  );
}

export function TaskRow({
  task: t,
  byId,
  open,
  expanded,
  toggle,
  notes,
}: TaskProps & {
  expanded: boolean;
  toggle: () => void;
  notes: boolean;
}) {
  const links = dependencies(t, byId);
  const waiting = links.filter((dep) => !dep || !complete(dep));
  const checked = t.checklist.filter((item) => item.done).length;
  const warning = t.needs_review
    ? "Cần rà soát"
    : t.status === "blocked"
      ? "Xem vướng mắc"
      : t.status === "changes_requested"
        ? "Xem góp ý"
        : waiting.length
          ? "Chờ " + waiting.length + " việc"
          : null;

  return (
    <>
      <div className="grid grid-cols-2 items-center gap-x-3 gap-y-2 border-t bg-white p-3 text-[13px] [overflow-wrap:anywhere] hover:bg-violet-50/30 lg:grid-cols-[2.35fr_1.15fr_1fr_1.15fr_1fr_1fr_1fr_1.15fr]">
        <div className="col-span-2 flex items-start gap-2 lg:col-span-1">
          <button
            className="rounded p-1 text-violet-700 hover:bg-violet-100"
            onClick={toggle}
            aria-expanded={expanded}
            aria-label={(expanded ? "Thu gọn " : "Mở tại dòng ") + t.title}
          >
            <ChevronDown size={15} className={expanded ? "rotate-180" : ""} />
          </button>
          <div className="min-w-0">
            <button
              onClick={() => open(t.id)}
              className="text-left font-semibold leading-5 hover:text-violet-700"
            >
              {t.title}
            </button>
            {notes && t.description && <p className="mt-1 text-xs text-slate-600">{t.description}</p>}
          </div>
        </div>
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="grid size-6 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-semibold text-violet-700"
          >
            {t.assignee_id ? t.owner[0] : "–"}
          </span>
          {t.owner}
        </span>
        <time className="text-xs text-slate-600" dateTime={t.due_at}>
          {deadline(t.due_at)}
        </time>
        <div>
          <TaskBadge task={t} />
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          <span className="lg:hidden">Checklist</span>
          {t.checklist.length ? (
            <>
              <progress
                className="hidden h-1.5 w-10 appearance-none overflow-hidden rounded-full xl:inline [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:bg-violet-600"
                aria-label="Checklist"
                value={checked}
                max={t.checklist.length}
              />
              {checked}/{t.checklist.length}
            </>
          ) : (
            "—"
          )}
        </div>
        <button
          onClick={toggle}
          className="flex items-center gap-1 text-xs text-slate-600"
          aria-label={"Điều kiện của " + t.title}
        >
          <span className="lg:hidden">Điều kiện</span>
          {links.length ? (
            <>
              <Waypoints size={14} />
              {links.length - waiting.length}/{links.length}
            </>
          ) : (
            "—"
          )}
        </button>
        {t.caption_text || t.poster_url ? (
          <button className="flex items-center gap-1 text-xs text-violet-700" onClick={() => open(t.id)}>
            <FileText size={14} />
            Bản nộp
          </button>
        ) : (
          <span className="text-xs text-slate-500">
            <span className="lg:hidden">Bản nộp </span>—
          </span>
        )}
        <button
          onClick={() => open(t.id)}
          className={cn(
            "col-span-2 flex items-center gap-1 text-left text-xs font-medium lg:col-span-1",
            warning ? "text-amber-800" : "text-violet-700",
          )}
        >
          {warning ? <AlertCircle size={14} className="shrink-0" /> : <ArrowUpRight size={14} />}
          {warning || "Chi tiết"}
        </button>
      </div>
      {expanded && (
        <div className="border-t bg-slate-50 p-4">
          <TaskDetails task={t} byId={byId} open={open} />
        </div>
      )}
    </>
  );
}
