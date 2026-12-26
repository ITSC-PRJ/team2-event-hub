"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  CodeXml,
  Columns3,
  ListTodo,
  Megaphone,
  Plus,
  Table2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/navbar";
import { Empty, EventBadge, EventMeta, Progress, SearchBox } from "@/components/event-ui";
import { TaskBadge, TaskDetails, TaskRow } from "@/components/task-row";
import {
  complete,
  deadline,
  departments,
  normalize,
  progressOf,
  taskLabels,
  type BoardTask,
  type EventInfo,
} from "@/lib/event-view";
import type { Department } from "@/types/database";
import { cn } from "@/lib/utils";

const teams = Object.keys(departments) as Department[];
const teamIcons = { event: CalendarDays, media: Megaphone, tech: CodeXml };
const teamColors = {
  event: "bg-violet-50 text-violet-900",
  media: "bg-sky-50 text-sky-900",
  tech: "bg-emerald-50 text-emerald-900",
};
const views = [
  { id: "work", label: "Thực hiện", icon: ListTodo },
  { id: "table", label: "Bảng & bộ lọc", icon: Table2 },
  { id: "kanban", label: "Kanban", icon: Columns3 },
];
const filters = {
  all: "Tất cả",
  unassigned: "Chưa giao",
  review: "Chờ duyệt",
  blocked: "Đang vướng",
  recheck: "Cần rà soát",
  done: "Đã xong",
};
type Filter = keyof typeof filters;
const lanes = ["Chưa làm", "Đang làm", "Chờ duyệt", "Đã xong"];

function lane(task: BoardTask) {
  if (complete(task)) return 3;
  if (task.needs_review) return 1;
  if (task.status === "todo") return 0;
  return task.status === "in_review" ? 2 : 1;
}

function matches(task: BoardTask, filter: Filter) {
  switch (filter) {
    case "unassigned":
      return !task.assignee_id && !complete(task);
    case "review":
      return task.status === "in_review" && !task.needs_review;
    case "blocked":
      return task.status === "blocked";
    case "recheck":
      return task.needs_review;
    case "done":
      return complete(task);
    case "all":
      return true;
  }
}

function Kanban({ tasks, open }: { tasks: BoardTask[]; open: (id: string) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {lanes.map((label, index) => {
        const cards = tasks.filter((t) => lane(t) === index);
        return (
          <section key={label} className="rounded-xl bg-slate-200/60 p-3">
            <h2 className="flex justify-between font-semibold">
              {label} <span>{cards.length}</span>
            </h2>
            {cards.map((t) => (
              <button
                key={t.id}
                className="mt-3 grid w-full gap-2 rounded-xl border bg-white p-3 text-left shadow-sm [overflow-wrap:anywhere] hover:border-violet-400"
                onClick={() => open(t.id)}
              >
                <span className="text-xs text-slate-600">{departments[t.department]}</span>
                <b>{t.title}</b>
                <span>
                  <TaskBadge task={t} />
                </span>
                <span className="text-xs">
                  {t.owner} · {deadline(t.due_at)}
                </span>
              </button>
            ))}
          </section>
        );
      })}
    </div>
  );
}

function TaskDrawer({
  task,
  byId,
  close,
  open,
}: {
  task?: BoardTask;
  byId: Map<string, BoardTask>;
  close: () => void;
  open: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="ml-auto mr-0 h-dvh max-h-none w-[480px] max-w-full text-sm text-slate-800 backdrop:bg-slate-900/40"
      aria-label="Chi tiết công việc"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current && e.clientX < ref.current.getBoundingClientRect().left) close();
      }}
    >
      <div className="sticky top-0 flex items-center justify-between border-b bg-white px-5 py-3 font-semibold">
        Chi tiết công việc
        <button className="p-2" aria-label="Đóng" onClick={close}>
          <X size={18} />
        </button>
      </div>
      {task ? (
        <div className="space-y-5 p-5 [overflow-wrap:anywhere]">
          <p className="text-violet-700">{departments[task.department]}</p>
          <h2 className="text-xl font-bold">{task.title}</h2>
          <TaskBadge task={task} />
          <p className="rounded-lg border p-3">
            {task.owner} · Hạn {deadline(task.due_at)}
          </p>
          <div className="[&>div]:!grid-cols-1">
            <TaskDetails task={task} byId={byId} open={open} />
          </div>
        </div>
      ) : (
        <p className="p-5">Không tìm thấy công việc trong sự kiện này.</p>
      )}
    </dialog>
  );
}

type BoardProps = {
  event: EventInfo;
  tasks: BoardTask[];
  createTask?: ReactNode; // #5 replaces the disabled action with CreateTaskForm.
  notificationBell?: ReactNode;
  editEvent?: ReactNode;
};

const selectStyle = "min-w-0 max-w-full rounded-lg border bg-white px-2 py-2 text-[13px]";

export function EventBoard({ event, tasks, createTask, notificationBell, editEvent }: BoardProps) {
  const params = useSearchParams();
  const selected = params.get("task");
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const [view, setView] = useState("work");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [team, setTeam] = useState("");
  const [status, setStatus] = useState("");
  const [owner, setOwner] = useState("");
  const [order, setOrder] = useState("due");
  const [notes, setNotes] = useState(false);
  const [closed, setClosed] = useState<Department[]>([]);
  const [filteredClosed, setFilteredClosed] = useState<Department[]>([]);
  const [expanded, setExpanded] = useState<string[]>([]);

  function openTask(id?: string) {
    const search = new URLSearchParams(params.toString());
    if (id) search.set("task", id);
    else search.delete("task");
    const url = "/events/" + event.id + (search.size ? "?" + search : "");
    // Keep deep links in sync without re-fetching all tasks on every click.
    window.history.replaceState(null, "", url);
  }

  function clear() {
    setQuery("");
    setTeam("");
    setFilter("all");
    setStatus("");
    setOwner("");
    setClosed([]);
    setFilteredClosed([]);
    setOrder("due");
  }

  const group = (d: Department) => tasks.filter((t) => t.department === d);
  const base = tasks.filter(
    (t) =>
      (!team || team === t.department) &&
      (!status || status === t.status) &&
      (!owner || owner === t.assignee_id) &&
      normalize([t.title, t.owner, t.description, departments[t.department]].join(" ")).includes(
        normalize(query),
      ),
  );
  const visible = base.filter((t) => matches(t, filter));
  if (order === "title") visible.sort((a, b) => a.title.localeCompare(b.title, "vi"));
  if (order === "owner") visible.sort((a, b) => a.owner.localeCompare(b.owner, "vi"));
  const filtering = Boolean(query || status || owner || filter !== "all");
  const owners = new Map<string, string>();
  for (const t of tasks) if (t.assignee_id) owners.set(t.assignee_id, t.owner);

  const menu = (
    <>
      <p className="mt-4 rounded-lg bg-white px-3 py-2 font-semibold text-violet-700">Mastersheet</p>
      <p className="mb-2 mt-6 border-t border-white/20 px-3 pt-5 text-[11px] font-bold uppercase tracking-widest">
        Tiến độ theo ban
      </p>
      {teams.map((d) => {
        const Icon = teamIcons[d];
        const p = progressOf(group(d));
        return (
          <button
            key={d}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-[13px] hover:bg-white/10"
            onClick={() => {
              clear();
              setTeam(d);
              window.scrollTo(0, 0);
            }}
          >
            <Icon size={16} />
            {departments[d]}
            <span className="ml-auto">
              {p.done}/{p.total}
            </span>
          </button>
        );
      })}
    </>
  );

  function rows(items: BoardTask[]) {
    return (
      <>
        <div className="hidden grid-cols-[2.35fr_1.15fr_1fr_1.15fr_1fr_1fr_1fr_1.15fr] gap-3 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 lg:grid">
          {[
            "Công việc",
            "Phụ trách",
            "Hạn",
            "Trạng thái",
            "Checklist",
            "Điều kiện",
            "Bản nộp",
            "Xử lý",
          ].map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        {items.map((t) => (
          <TaskRow
            key={t.id}
            task={t}
            open={openTask}
            notes={notes}
            byId={byId}
            expanded={expanded.includes(t.id)}
            toggle={() =>
              setExpanded((ids) => (ids.includes(t.id) ? ids.filter((k) => k !== t.id) : [...ids, t.id]))
            }
          />
        ))}
      </>
    );
  }

  return (
    <Navbar title={event.title} menu={menu} notificationBell={notificationBell}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-2xl">
              {event.title}
            </h1>
            <EventBadge status={event.status} />
            {editEvent}
          </div>
          <EventMeta event={event} date />
        </div>
        <div className="w-full sm:w-52">
          <Progress progress={progressOf(tasks)} />
        </div>
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-3 py-2">
        <h2 className="flex items-center gap-2 font-semibold text-violet-700">
          <Table2 size={17} />
          Mastersheet
        </h2>
        {createTask ?? (
          <Button disabled size="sm" title="Chờ tích hợp form tạo thẻ" className="gap-1 bg-violet-700">
            <Plus size={15} />
            Tạo thẻ
          </Button>
        )}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex w-full justify-between gap-0.5 rounded-lg bg-slate-200/80 p-1 sm:w-auto">
          {views.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              aria-pressed={view === id}
              onClick={() => {
                setView(id);
                setStatus("");
                setOwner("");
                setOrder("due");
              }}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-1.5 py-2 text-xs font-medium sm:px-3",
                view === id ? "bg-white text-violet-700 shadow-sm" : "text-slate-600",
              )}
            >
              <Icon size={15} className="hidden min-[365px]:block" />
              {label}
            </button>
          ))}
        </div>
        <div className="min-w-0 basis-full md:min-w-48 md:flex-1">
          <SearchBox
            placeholder="Tìm việc, người hoặc ghi chú"
            value={query}
            change={(v) => {
              setQuery(v);
              setFilteredClosed([]);
            }}
          />
        </div>
        <select
          className={selectStyle}
          aria-label="Lọc ban"
          value={team}
          onChange={(e) => {
            setTeam(e.target.value);
            setClosed([]);
            setFilteredClosed([]);
          }}
        >
          <option value="">Tất cả ban</option>
          {teams.map((d) => (
            <option key={d} value={d}>
              {departments[d]}
            </option>
          ))}
        </select>
        {view !== "kanban" && (
          <Button size="sm" variant="outline" className="text-xs" onClick={() => setNotes(!notes)}>
            {notes ? "Ẩn" : "Hiện"} ghi chú
          </Button>
        )}
      </div>
      {view === "table" && (
        <div className="mb-3 flex flex-wrap gap-2">
          <select
            className={selectStyle}
            aria-label="Người phụ trách"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
          >
            <option value="">Mọi người</option>
            {Array.from(owners, ([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <select
            className={selectStyle}
            aria-label="Trạng thái"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Mọi trạng thái</option>
            {Object.entries(taskLabels).map(([id, label]) => (
              <option key={id} value={id}>
                {id === "approved" ? "Đã duyệt / hoàn thành" : label}
              </option>
            ))}
          </select>
          <select
            className={selectStyle}
            aria-label="Sắp xếp công việc"
            value={order}
            onChange={(e) => setOrder(e.target.value)}
          >
            <option value="due">Hạn gần nhất</option>
            <option value="owner">Theo người làm</option>
            <option value="title">Tên A → Z</option>
          </select>
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-1">
        {(Object.keys(filters) as Filter[]).map((k) => (
          <button
            key={k}
            aria-pressed={filter === k}
            onClick={() => {
              setFilter(k);
              setFilteredClosed([]);
            }}
            className={cn(
              "rounded-lg px-2 py-1.5 text-xs font-medium",
              filter === k ? "bg-violet-100 text-violet-800" : "text-slate-600 hover:bg-white",
            )}
          >
            {filters[k]} <span className="ml-1">{base.filter((t) => matches(t, k)).length}</span>
          </button>
        ))}
        {(team || filtering) && (
          <button onClick={clear} className="ml-2 text-xs text-violet-700 underline">
            Xóa lọc
          </button>
        )}
      </div>
      {!tasks.length && (
        <p role="status" className="mb-4 rounded-lg border bg-white p-4">
          Sự kiện chưa có công việc. Các thẻ mới sẽ được nhóm theo ban.
        </p>
      )}
      {!visible.length && (filtering || team || view !== "work") ? (
        <Empty
          text={tasks.length ? "Không có công việc phù hợp" : "Chưa có thẻ để hiển thị"}
          reset={tasks.length ? clear : undefined}
        />
      ) : view === "kanban" ? (
        <Kanban tasks={visible} open={openTask} />
      ) : view === "table" ? (
        <section className="overflow-hidden rounded-xl border">{rows(visible)}</section>
      ) : (
        teams.map((d) => {
          const items = visible.filter((t) => t.department === d);
          if ((team && team !== d) || (filtering && !items.length)) return null;
          const p = progressOf(group(d));
          const Icon = teamIcons[d];
          const collapsed = filtering ? filteredClosed : closed;
          const setCollapse = filtering ? setFilteredClosed : setClosed;
          const show = !collapsed.includes(d);
          return (
            <section
              key={d}
              aria-label={departments[d]}
              className="mb-4 overflow-hidden rounded-xl border bg-white"
            >
              <h3>
                <button
                  aria-expanded={show}
                  className={cn("flex w-full items-center gap-2 p-3 font-semibold", teamColors[d])}
                  onClick={() =>
                    setCollapse(show ? [...collapsed, d] : collapsed.filter((k) => k !== d))
                  }
                >
                  <ChevronDown size={15} className={!show ? "-rotate-90" : ""} />
                  <Icon size={16} />
                  {departments[d]}
                  <span className="ml-auto text-xs font-medium">
                    {p.done}/{p.total} xong
                  </span>
                </button>
              </h3>
              {show &&
                (items.length ? (
                  rows(items)
                ) : (
                  <p className="p-4 text-[13px] text-slate-500">Ban này chưa có thẻ.</p>
                ))}
            </section>
          );
        })
      )}
      {selected && (
        <TaskDrawer
          key={selected}
          task={byId.get(selected)}
          byId={byId}
          close={() => openTask()}
          open={openTask}
        />
      )}
    </Navbar>
  );
}
