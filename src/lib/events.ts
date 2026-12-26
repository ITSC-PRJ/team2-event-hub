import { isSupabaseConfigured } from "@/lib/supabase/client";
import { createClient } from "@/lib/supabase/server";
import { summarize, type EventInfo, type EventSummary, type BoardTask } from "@/lib/event-view";
import type { EventMember, Task } from "@/types/database";

type Result<T> = { ok: true; data: T } | { ok: false; reason: "config" | "request" };

async function read<T>(
  query: (db: Awaited<ReturnType<typeof createClient>>) => Promise<T>,
): Promise<Result<T>> {
  if (!isSupabaseConfigured()) return { ok: false, reason: "config" };
  try {
    return { ok: true, data: await query(await createClient()) };
  } catch {
    return { ok: false, reason: "request" };
  }
}

const fields = "id,title,event_date,start_time,location,status";

export function listEvents() {
  return read<EventSummary[]>(async (db) => {
    // Fetch just the fields needed for progress and counts.
    const { data, error } = await db
      .from("events")
      .select(`${fields},tasks(status,needs_review,assignee_id)`)
      .order("event_date")
      .order("start_time")
      .order("id")
      .returns<(EventInfo & { tasks: Pick<Task, "status" | "needs_review" | "assignee_id">[] })[]>();
    if (error) throw error;
    return data.map(({ tasks, ...event }) => summarize(event, tasks));
  });
}

type EventRow = EventInfo & {
  event_members: Pick<EventMember, "id" | "user_id" | "display_name" | "department" | "role">[];
  tasks: (Task & { requires_approval?: boolean; depends_on?: string[] })[];
};

export function getEvent(id: string) {
  return read(async (db) => {
    // Both embedded relations are scoped to this event by their foreign keys.
    const { data, error } = await db
      .from("events")
      .select(`${fields},event_members(id,user_id,display_name,department,role),tasks(*)`)
      .eq("id", id)
      .order("due_at", { referencedTable: "tasks" })
      .maybeSingle<EventRow>();
    if (error) throw error;
    if (!data) return null;
    const { event_members, tasks, ...event } = data;
    const names = new Map(event_members.map((m) => [m.user_id, m.display_name]));
    const board: BoardTask[] = tasks.map((t) => ({
      id: t.id,
      department: t.department,
      title: t.title,
      description: t.description,
      assignee_id: t.assignee_id,
      due_at: t.due_at,
      status: t.status,
      owner: t.assignee_id ? (names.get(t.assignee_id) ?? "Đã giao") : "Chưa giao",
      checklist: Array.isArray(t.checklist)
        ? t.checklist.filter((item) => item && typeof item.label === "string")
        : [],
      needs_review: t.needs_review,
      used_fields: t.used_fields,
      caption_text: t.caption_text,
      poster_url: t.poster_url,
      blocker_note: t.blocker_note,
      review_note: t.review_note,
      requires_approval: t.requires_approval,
      depends_on: t.depends_on ?? [],
    }));
    const members = event_members.map((m) => ({
      id: m.user_id ?? m.id,
      name: m.display_name,
      department: m.department,
      role: m.role,
    }));
    return { event, tasks: board, members };
  });
}

export function eventChoices() {
  return read(async (db) => {
    const { data, error } = await db
      .from("events")
      .select("id,title")
      .order("event_date")
      .returns<Pick<EventInfo, "id" | "title">[]>();
    if (error) throw error;
    return data;
  });
}
