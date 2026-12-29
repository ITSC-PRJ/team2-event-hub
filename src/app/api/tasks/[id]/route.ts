import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  Department,
  ImpactResponse,
  ReviewHistoryEntry,
  Task,
  TaskStatus,
  UpdateTaskPayload,
  UsedField,
} from "@/types/database";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const departments: Department[] = ["event", "media", "tech"];
const statuses: TaskStatus[] = ["todo", "in_progress", "blocked", "in_review", "changes_requested", "approved"];
const fields: UsedField[] = ["start_time", "event_date", "location", "speaker"];
const responses: ImpactResponse[] = ["updated", "not_affected", "need_help"];
const decisions = ["submitted", "approved", "changes_requested"] as const;
const patchKeys = new Set([
  "title",
  "description",
  "department",
  "assignee_id",
  "due_at",
  "status",
  "blocker_note",
  "checklist",
  "caption_text",
  "poster_url",
  "review_note",
  "used_fields",
  "needs_review",
  "impact_response",
  "requires_approval",
  "depends_on",
  "review_history",
  "change_version",
]);

function errorResponse(error: string, status: number) {
  return Response.json({ error }, { status });
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

function validReviewHistory(value: unknown): value is ReviewHistoryEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        !!item &&
        typeof item === "object" &&
        Number.isInteger(item.version) &&
        item.version >= 1 &&
        typeof item.submitted_at === "string" &&
        (item.submitted_by === null || isUuid(item.submitted_by)) &&
        decisions.includes(item.decision) &&
        (item.caption_text === undefined || item.caption_text === null || typeof item.caption_text === "string") &&
        (item.poster_url === undefined || item.poster_url === null || typeof item.poster_url === "string") &&
        (item.review_note === undefined || item.review_note === null || typeof item.review_note === "string") &&
        (item.reviewed_by === undefined || item.reviewed_by === null || isUuid(item.reviewed_by)) &&
        (item.reviewed_at === undefined || item.reviewed_at === null || typeof item.reviewed_at === "string"),
    )
  );
}

function validatePatch(value: unknown): { patch?: UpdateTaskPayload; expectedVersion?: number; error?: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { error: "Payload không hợp lệ." };
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some((key) => key !== "expected_change_version" && !patchKeys.has(key)))
    return { error: "Payload chứa trường không được hỗ trợ." };
  const { expected_change_version: expectedVersion, ...rawPatch } = input;
  if (
    expectedVersion !== undefined &&
    (!Number.isInteger(expectedVersion) || (expectedVersion as number) < 0)
  )
    return { error: "expected_change_version không hợp lệ." };
  if (!Object.keys(rawPatch).length) return { error: "Payload không có trường cần cập nhật." };

  const patch = rawPatch as Record<string, unknown>;
  if ("title" in patch && (typeof patch.title !== "string" || !patch.title.trim()))
    return { error: "Tên công việc không được để trống." };
  if ("description" in patch && patch.description !== null && typeof patch.description !== "string")
    return { error: "Mô tả không hợp lệ." };
  if ("department" in patch && (typeof patch.department !== "string" || !departments.includes(patch.department as Department)))
    return { error: "Ban không hợp lệ." };
  if ("assignee_id" in patch && patch.assignee_id !== null && !isUuid(patch.assignee_id))
    return { error: "Người phụ trách không hợp lệ." };
  if ("due_at" in patch && (typeof patch.due_at !== "string" || !patch.due_at.trim() || !Number.isFinite(Date.parse(patch.due_at))))
    return { error: "Hạn hoàn thành không hợp lệ." };
  if ("status" in patch && (typeof patch.status !== "string" || !statuses.includes(patch.status as TaskStatus)))
    return { error: "Trạng thái không hợp lệ." };
  if ("blocker_note" in patch && patch.blocker_note !== null && typeof patch.blocker_note !== "string")
    return { error: "Mô tả vướng mắc không hợp lệ." };
  if (
    "checklist" in patch &&
    (!Array.isArray(patch.checklist) ||
      patch.checklist.some(
        (item) =>
          !item ||
          typeof item !== "object" ||
          typeof item.id !== "string" ||
          typeof item.label !== "string" ||
          typeof item.done !== "boolean",
      ))
  )
    return { error: "Checklist không hợp lệ." };
  for (const key of ["caption_text", "poster_url", "review_note"] as const) {
    if (key in patch && patch[key] !== null && typeof patch[key] !== "string")
      return { error: "Nội dung thẻ không hợp lệ." };
  }
  if (
    "used_fields" in patch &&
    (!Array.isArray(patch.used_fields) ||
      patch.used_fields.some((field) => typeof field !== "string" || !fields.includes(field as UsedField)))
  )
    return { error: "Danh sách thông tin sử dụng không hợp lệ." };
  for (const key of ["needs_review", "requires_approval"] as const) {
    if (key in patch && typeof patch[key] !== "boolean") return { error: "Tùy chọn thẻ không hợp lệ." };
  }
  if (
    "impact_response" in patch &&
    patch.impact_response !== null &&
    (typeof patch.impact_response !== "string" || !responses.includes(patch.impact_response as ImpactResponse))
  )
    return { error: "Phản hồi rà soát không hợp lệ." };
  if (
    "depends_on" in patch &&
    (!Array.isArray(patch.depends_on) ||
      patch.depends_on.some((id) => !isUuid(id)) ||
      new Set(patch.depends_on).size !== patch.depends_on.length)
  )
    return { error: "Danh sách công việc phụ thuộc không hợp lệ." };
  if ("review_history" in patch && !validReviewHistory(patch.review_history))
    return { error: "Lịch sử duyệt không hợp lệ." };
  if ("change_version" in patch && (!Number.isInteger(patch.change_version) || (patch.change_version as number) < 0))
    return { error: "change_version không hợp lệ." };

  if (typeof patch.title === "string") patch.title = patch.title.trim();
  return { patch: patch as unknown as UpdateTaskPayload, expectedVersion: expectedVersion as number | undefined };
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isSupabaseConfigured()) return errorResponse("Supabase chưa được cấu hình.", 503);

  try {
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) return errorResponse("Vui lòng đăng nhập để cập nhật thẻ.", 401);
    if (!isUuid(id)) return errorResponse("id không hợp lệ.", 400);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Nội dung gửi lên không phải JSON hợp lệ.", 400);
    }
    const validated = validatePatch(body);
    if (!validated.patch) return errorResponse(validated.error ?? "Payload không hợp lệ.", 400);

    const { data: current, error: currentError } = await supabase
      .from("tasks")
      .select("*")
      .eq("id", id)
      .maybeSingle<Task>();
    if (currentError) return errorResponse("Không thể kiểm tra thẻ.", 500);
    if (!current) return errorResponse("Không tìm thấy thẻ.", 404);
    if (validated.expectedVersion !== undefined && current.change_version !== validated.expectedVersion)
      return errorResponse("Thẻ đã thay đổi. Hãy tải lại trước khi cập nhật.", 409);

    if (validated.patch.depends_on) {
      const dependencies = validated.patch.depends_on;
      if (dependencies.includes(id)) return errorResponse("Thẻ không thể phụ thuộc vào chính nó.", 400);
      if (dependencies.length) {
        const { data: graph, error: graphError } = await supabase
          .from("tasks")
          .select("id,depends_on")
          .eq("event_id", current.event_id);
        if (graphError) return errorResponse("Không thể kiểm tra công việc phụ thuộc.", 500);
        const rows = (graph ?? []) as { id: string; depends_on: string[] | null }[];
        const byId = new Map(rows.map((row) => [row.id, row.depends_on ?? []]));
        if (dependencies.some((dependency) => !byId.has(dependency)))
          return errorResponse("Công việc phụ thuộc phải thuộc cùng sự kiện.", 400);
        function reachesTarget(start: string, visited = new Set<string>()): boolean {
          if (start === id) return true;
          if (visited.has(start)) return false;
          visited.add(start);
          return (byId.get(start) ?? []).some((next) => reachesTarget(next, visited));
        }
        if (dependencies.some((dependency) => reachesTarget(dependency)))
          return errorResponse("Công việc phụ thuộc tạo thành vòng lặp.", 400);
      }
    }

    let update = supabase.from("tasks").update(validated.patch).eq("id", id);
    if (validated.expectedVersion !== undefined)
      update = update.eq("change_version", validated.expectedVersion);
    const { data, error } = await update.select("*").maybeSingle<Task>();
    if (error) return errorResponse("Không thể cập nhật thẻ.", 500);
    if (!data) {
      const { data: stillExists } = await supabase.from("tasks").select("id").eq("id", id).maybeSingle();
      return stillExists
        ? errorResponse("Thẻ đã thay đổi. Hãy tải lại trước khi cập nhật.", 409)
        : errorResponse("Không tìm thấy thẻ.", 404);
    }
    return Response.json({ data });
  } catch {
    return errorResponse("Không thể kết nối Supabase.", 503);
  }
}
