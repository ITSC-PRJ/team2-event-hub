import { isSupabaseConfigured } from "@/lib/supabase/client";
import { createClient } from "@/lib/supabase/server";
import {
  projectProgress,
  summarize,
  type EventInfo,
  type EventSummary,
  type BoardTask,
} from "@/lib/event-view";
import { reviewLog } from "@/lib/task-handoff";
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
    type CountRow = Pick<Task, "id" | "status" | "needs_review" | "assignee_id"> & {
      requires_approval?: boolean;
      depends_on?: string[];
    };
    const query = (extra: string) =>
      db
        .from("events")
        .select(`${fields},tasks(id,status,needs_review,assignee_id${extra})`)
        .order("event_date")
        .order("start_time")
        .order("id")
        .returns<(EventInfo & { tasks: CountRow[] })[]>();
    const first = await query(",requires_approval,depends_on");
    const { data, error } = first.error?.code === "42703" ? await query("") : first;
    if (error) throw error;
    return data.map(({ tasks, ...event }) => summarize(event, projectProgress(tasks)));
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
      .select(`${fields},speaker,event_members(id,user_id,display_name,department,role),tasks(*)`)
      .eq("id", id)
      .order("due_at", { referencedTable: "tasks" })
      .maybeSingle<EventRow>();
    if (error) throw error;
    if (!data) return null;
    const {
      data: { user },
    } = await db.auth.getUser();
    const { event_members, tasks, ...event } = data;
    const viewer = event_members.find((m) => m.user_id === user?.id);
    const names = new Map(event_members.map((m) => [m.user_id, m.display_name]));
    const board: BoardTask[] = tasks.map((t) => ({
      id: t.id,
      event_id: t.event_id,
      change_version: t.change_version,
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
      impact_response: t.impact_response ?? null,
      used_fields: t.used_fields,
      caption_text: t.caption_text,
      poster_url: t.poster_url,
      blocker_note: t.blocker_note,
      review_note: t.review_note,
      requires_approval: t.requires_approval,
      depends_on: t.depends_on ?? [],
      ...(viewer &&
      (viewer.user_id === t.assignee_id ||
        viewer.role === "event_lead" ||
        (viewer.role === "dept_lead" && viewer.department === t.department))
        ? reviewLog(t)
        : {}),
    }));
    const members = event_members.map((m) => ({
      id: m.user_id ?? m.id,
      name: m.display_name,
      department: m.department,
      role: m.role,
      assignable: !!m.user_id,
    }));
    const viewerId = viewer?.user_id ?? null;
    return {
      event,
      tasks: projectProgress(board),
      members,
      viewerId,
      authUserId: user?.id ?? null,
      viewerRole: viewer?.role ?? null,
    };
  });
}

export async function getAuthUserId(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const db = await createClient();
    const {
      data: { user },
    } = await db.auth.getUser();
    return user?.id ?? null;
  } catch {
    return null;
  }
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
