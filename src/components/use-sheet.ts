import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { reconcileHandoffs } from "@/lib/task-handoff";
import { isPostReady } from "@/types/database";
import { complete, departments, normalize, taskLabel } from "@/lib/event-view";
import { teams, lineage, type Panel, type Sheet, type Work } from "@/lib/mastersheet";

export const quickLabels = {
  all: "Tất cả",
  mine: "Đến lượt tôi",
  free: "Chưa giao",
  review: "Chờ duyệt",
  waiting: "Chờ đầu vào",
  recheck: "Cần rà soát",
  blocked: "Đang vướng",
  done: "Đã xong",
};
export const sorts = {
  group: "Thứ tự gốc",
  title: "Tên công việc",
  owner: "Phụ trách",
  day: "Hạn chót",
  status: "Trạng thái",
};
export const deadlines = ["Tất cả", "Quá hạn", "Sắp đến hạn", "Chưa có hạn"];
export type Quick = keyof typeof quickLabels;
export type Sort = keyof typeof sorts;
export type Mode = "work" | "grid" | "kanban";
const defaults = {
  query: "",
  team: "",
  phase: "",
  owners: [] as string[],
  states: [] as string[],
  due: 0,
  quick: "all" as Quick,
  sort: "group" as Sort,
  desc: false,
};
type Saved = { name: string; filter: typeof defaults };
export function toggle<T>(items: T[], id: T) {
  return items.includes(id) ? items.filter((k) => k !== id) : [...items, id];
}
export function useSheet(initial: Sheet, sample?: Sheet, onSampleChange?: (s: Sheet) => void) {
  const params = useSearchParams();
  const [draft, setDraft] = useState<Sheet>();
  const [confirmed, setConfirmed] = useState<Sheet>();
  const sheet = sample ?? draft ?? confirmed ?? initial;
  function commitTask(next: Work) {
    const commit = (current: Sheet) => {
      const items = current.tasks.map((t) => (t.id === next.id ? next : t));
      return { ...current, tasks: reconcileHandoffs(current.tasks, items, current.event.id, isPostReady) };
    };
    if (sample) onSampleChange?.(commit(sample));
    else setConfirmed((prev) => commit(prev ?? initial));
  }
  const { tasks, sections, event } = sheet;
  const mode: Mode =
    params.get("view") === "grid" ? "grid" : params.get("view") === "kanban" ? "kanban" : "work";
  function setMode(next: Mode) {
    const url = new URL(window.location.href);
    if (next === "work") url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    window.history.replaceState(null, "", url.href);
  }
  const [filters, setFilters] = useState(defaults);
  const [selected, setSelected] = useState<string[]>([]);
  const [multi, setMulti] = useState(false);
  const [open, setOpen] = useState<string[]>([]);
  const [closed, setClosed] = useState<string[]>([]);
  const [filteredClosed, setFilteredClosed] = useState<string[]>([]);
  const [tall, setTall] = useState<string[]>([]);
  const [notes, setNotes] = useState(false);
  const [list, setList] = useState(false);
  const [brief, setBrief] = useState(false);
  const [wrap, setWrap] = useState(false);
  const [panel, show] = useState<Panel>();
  const [message, tell] = useState("");
  const [now, setNow] = useState(0);
  const [profile, setProfile] = useState(sample ? "Gia Hội" : "");
  const [saved, setSaved] = useState<Saved[]>([]);
  const savedKey = "eventflow:filters:" + event.id;
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60000);
    try {
      const presets: Saved[] = JSON.parse(localStorage.getItem(savedKey) ?? "[]");
      if (Array.isArray(presets))
        setSaved(
          presets.filter(
            (p) => p?.name && p.filter && Array.isArray(p.filter.owners) && Array.isArray(p.filter.states),
          ),
        );
    } catch {}
    return () => clearInterval(timer);
  }, [savedKey]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => tell(""), 3600);
    return () => clearTimeout(timer);
  }, [message]);
  function save(items: Saved[]) {
    setSaved(items);
    try {
      localStorage.setItem(savedKey, JSON.stringify(items));
    } catch {
      tell("Bộ lọc chỉ được lưu trong phiên này.");
    }
  }
  function update(next: Sheet) {
    const result = { ...next, tasks: reconcileHandoffs(sheet.tasks, next.tasks, next.event.id, isPostReady) };
    if (sample) onSampleChange?.(result);
    else setDraft(result);
  }
  function resetDraft() {
    setDraft(undefined);
    onSampleChange?.(initial);
    clear();
    setSelected([]);
    setOpen([]);
    setClosed([]);
    show(undefined);
  }
  function change(id: string, patch: Partial<Work>) {
    update({ ...sheet, tasks: tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  }
  function detail(id?: string, pane?: string) {
    show(undefined);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("task", id);
    else url.searchParams.delete("task");
    if (id && pane) url.searchParams.set("pane", pane);
    else url.searchParams.delete("pane");
    window.history.replaceState(null, "", url.href);
  }
  function filter(patch: Partial<typeof defaults>) {
    document.querySelector(".sheetWindow > .taskScroll")?.scrollTo({ top: 0 });
    setFilters((f) => ({ ...f, ...patch }));
    setFilteredClosed([]);
    setSelected([]);
  }
  function clear() {
    filter(defaults);
  }
  function switchMode(next: Mode) {
    setMode(next);
    setSelected([]);
    setMulti(false);
  }
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const nodes = new Map(sections.map((g) => [g.id, lineage(sections, g.id)]));
  function path(id: string) {
    const chain = nodes.get(id) ?? [];
    return chain.length ? [departments[chain[0].department], ...chain.map((g) => g.name)].join(" / ") : "";
  }
  function belongs(t: Work, id: string) {
    return t.department === id || nodes.get(t.section)?.some((g) => g.id === id);
  }
  function waiting(t: Work) {
    return (t.depends_on ?? []).filter((id) => {
      const input = byId.get(id);
      return !input || !complete(input);
    });
  }
  function due(t: Work) {
    if (!t.due_at) return 3;
    if (!now || complete(t)) return 0;
    const ms = Date.parse(t.due_at) - now;
    return ms < 0 ? 1 : ms <= 48 * 3600000 ? 2 : 0;
  }
  const member = sheet.members.find((m) => m.id === profile);
  function match(t: Work, key: Quick) {
    switch (key) {
      case "all":
        return true;
      case "mine": {
        if (!member || complete(t)) return false;
        if (t.assignee_id === profile) return true;
        const oversees =
          member.role === "event_lead" ||
          (member.role === "dept_lead" && member.department === t.department) ||
          nodes.get(t.section)?.some((g) => g.lead === profile);
        return !!oversees && (t.status === "in_review" || t.status === "blocked" || t.needs_review);
      }
      case "free":
        return !t.assignee_id && !complete(t);
      case "review":
        return t.status === "in_review" && !t.needs_review;
      case "waiting":
        return waiting(t).length > 0;
      case "recheck":
        return t.needs_review;
      case "blocked":
        return t.status === "blocked";
      case "done":
        return complete(t);
    }
  }
  const { query, team, phase, owners, states, quick, sort, desc } = filters;
  const filtered = !!(query || phase || owners.length || states.length || filters.due || quick !== "all");
  const folded = filtered ? filteredClosed : closed;
  const fold = filtered ? setFilteredClosed : setClosed;
  const keys = [...teams, ...sections.map((g) => g.id)];
  const matches = tasks.filter(
    (t) =>
      (!phase || Number(phase) === nodes.get(t.section)?.[0]?.phase) &&
      (!owners.length || owners.includes(t.assignee_id || "none")) &&
      (!states.length || states.includes(t.status)) &&
      (!filters.due || filters.due === due(t)) &&
      normalize([t.title, t.owner, t.description, path(t.section)].join(" ")).includes(normalize(query)),
  );
  const base = matches.filter((t) => !team || t.department === team);
  const visible = base.filter((t) => match(t, quick));
  if (sort !== "group")
    visible.sort((a, b) => {
      const diff =
        sort === "day"
          ? Date.parse(a.due_at) - Date.parse(b.due_at)
          : sort === "status"
            ? taskLabel(a).localeCompare(taskLabel(b), "vi")
            : a[sort].localeCompare(b[sort], "vi");
      return desc ? -diff : diff;
    });
  function order(key: Sort) {
    filter({ sort: key, desc: sort === key && !desc });
  }
  function jump(id: string, groups = sections) {
    if (!id) return;
    clear();
    show(undefined);
    if (mode === "kanban") setMode("work");
    const chain = lineage(groups, id);
    const ancestors = [id, chain[0]?.department, ...chain.map((g) => g.id)];
    setClosed((old) => old.filter((k) => !ancestors.includes(k)));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const item = document.getElementById("group-" + id);
        const pane = item?.closest<HTMLElement>(".sheetWindow > .taskScroll");
        if (pane && item) {
          const offset = item.classList.contains("tree") ? 0 : 46;
          pane.scrollTop += item.getBoundingClientRect().top - pane.getBoundingClientRect().top - offset;
          pane.scrollIntoView({ block: "nearest" });
        }
        item?.animate([{ outline: "3px solid #976eff" }, { outline: "3px solid transparent" }], {
          duration: 900,
        });
      }),
    );
  }
  return {
    sheet,
    update,
    change,
    resetDraft,
    commitTask,
    dirty: !!draft,
    demo: !!sample,
    mode,
    switchMode,
    filters,
    filter,
    clear,
    selected,
    setSelected,
    multi,
    setMulti,
    open,
    setOpen,
    notes,
    setNotes,
    list,
    setList,
    brief,
    setBrief,
    wrap,
    setWrap,
    tall,
    setTall,
    panel,
    show,
    profile,
    setProfile,
    saved,
    save,
    detail,
    taskId: params.get("task"),
    pane: params.get("pane"),
    byId,
    path,
    belongs,
    waiting,
    due,
    match,
    filtered,
    folded,
    fold,
    keys,
    matches,
    base,
    visible,
    order,
    jump,
    tell,
    message,
  };
}
export type SheetUI = ReturnType<typeof useSheet>;
