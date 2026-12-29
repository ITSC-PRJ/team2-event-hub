import type { Department, MemberRole } from "@/types/database";
import type { BoardTask, EventInfo } from "@/lib/event-view";

export const teams: Department[] = ["media", "event", "tech"];
export const phases = ["Trước sự kiện", "Trong sự kiện", "Sau sự kiện"];
export type Member = {
  id: string;
  name: string;
  role?: MemberRole;
  department?: Department;
  assignable?: boolean;
};
export type Group = {
  id: string;
  name: string;
  department: Department;
  parent: string;
  phase: number;
  lead: string;
};
export type Work = BoardTask & { section: string };
export type Sheet = { event: EventInfo; tasks: Work[]; members: Member[]; sections: Group[] };
export type Choice = Pick<EventInfo, "id" | "title">;
export type Panel = {
  type:
    | "overview"
    | "progress"
    | "bell"
    | "person"
    | "leads"
    | "lead"
    | "section"
    | "add"
    | "edit"
    | "time"
    | "date"
    | "bulk"
    | "userFilter"
    | "statusFilter"
    | "dueFilter"
    | "share"
    | "save"
    | "reset";
  id?: string;
};

// Event dates and deadline inputs always use Vietnam time.
function localIso(iso?: string | null) {
  if (!iso) return "";
  const date = new Date(Date.parse(iso) + 7 * 3600000);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
export function dayOf(iso?: string | null) {
  return localIso(iso).slice(0, 10);
}
export function localDue(day: string, prior?: string) {
  const time = localIso(prior).slice(11, 19) || "18:00:00";
  return day + "T" + time + "+07:00";
}

// The current schema has no persisted sections. These are presentation groups only.
// Explicit assignments inside the sheet take priority over this initial grouping.
export function groupEvent(event: EventInfo, tasks: BoardTask[], members: Member[]): Sheet {
  const sections: Group[] = teams.flatMap((d) =>
    phases.map((name, i) => ({
      id: d + i,
      department: d,
      name,
      parent: d,
      phase: i,
      lead: members.find((m) => m.department === d && m.role === "dept_lead")?.id ?? "",
    })),
  );
  const rows = tasks.map((t) => {
    const day = dayOf(t.due_at),
      phase = day === event.event_date ? 1 : day < event.event_date ? 0 : 2;
    let section = t.department + phase;
    if (t.caption_text || t.poster_url) {
      const key = section + "-assets";
      if (!sections.some((g) => g.id === key))
        sections.push({
          id: key,
          department: t.department,
          phase,
          name: "Ấn phẩm truyền thông",
          parent: section,
          lead: "",
        });
      section = key;
    }
    return { ...t, section };
  });
  return { event, tasks: rows, members, sections };
}

export function lineage(groups: Group[], id: string): Group[] {
  const group = groups.find((g) => g.id === id);
  return group ? [...lineage(groups, group.parent), group] : [];
}
export function sectionLead(sheet: Sheet, id: string) {
  const lead = lineage(sheet.sections, id)
    .reverse()
    .find((g) => g.lead)?.lead;
  return sheet.members.find((m) => m.id === lead);
}
export function assign(t: Work, id: string, members: Member[]) {
  const person = members.find((m) => m.id === id);
  return { ...t, assignee_id: person?.id ?? null, owner: person?.name ?? "Chưa giao" };
}
export function canUseInput(
  tasks: Work[],
  target: string,
  source: string,
  seen = new Set<string>(),
): boolean {
  if (source === target) return false;
  if (seen.has(source)) return true;
  seen.add(source);
  return (tasks.find((t) => t.id === source)?.depends_on ?? []).every((id) =>
    canUseInput(tasks, target, id, seen),
  );
}
export function exportCsv(tasks: Work[], path: (id: string) => string, label: (task: Work) => string) {
  const rows = [
    ["Đầu mục", "Công việc", "Phụ trách", "Hạn", "Trạng thái", "Checklist"],
    ...tasks.map((t) => [
      path(t.section),
      t.title,
      t.owner,
      dayOf(t.due_at),
      label(t),
      t.checklist.filter((c) => c.done).length + "/" + t.checklist.length,
    ]),
  ];
  const csv = rows
    .map((row) =>
      row.map((x) => '"' + x.replace(/^(\s*[=+@-])/, "'$1").replaceAll('"', '""') + '"').join(","),
    )
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  link.download = "EventFlow-Mastersheet.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
