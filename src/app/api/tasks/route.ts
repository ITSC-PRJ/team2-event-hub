import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type { Department, Task, TaskStatus, UsedField } from "@/types/database";

const departments: Department[] = ["event", "media", "tech"];
const statuses: TaskStatus[] = ["todo", "in_progress", "blocked", "in_review", "changes_requested", "approved"];
const usedFields: UsedField[] = ["start_time", "event_date", "location", "speaker"];
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function errorResponse(error: string, status: number) {
  return Response.json({ error }, { status });
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase chưa được cấu hình.", 503);
  try {
    const params = new URL(request.url).searchParams;
    const eventId = params.get("event_id");
    const department = params.get("department");
    const status = params.get("status");
    const assigneeId = params.get("assignee_id");
    if (eventId && !isUuid(eventId)) return errorResponse("event_id không hợp lệ.", 400);
    if (department && !departments.includes(department as Department))
      return errorResponse("department không hợp lệ.", 400);
    if (status && !statuses.includes(status as TaskStatus)) return errorResponse("status không hợp lệ.", 400);
    if (assigneeId && !isUuid(assigneeId)) return errorResponse("assignee_id không hợp lệ.", 400);

    const supabase = await createClient();
    let query = supabase.from("tasks").select("*");
    if (eventId) query = query.eq("event_id", eventId);
    if (department) query = query.eq("department", department);
    if (status) query = query.eq("status", status);
    if (assigneeId) query = query.eq("assignee_id", assigneeId);
    const { data, error } = await query.order("due_at").returns<Task[]>();
    if (error) return errorResponse("Không thể tải danh sách công việc.", 500);
    return Response.json({ data: data ?? [] });
  } catch {
    return errorResponse("Không thể kết nối Supabase.", 503);
  }
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("Supabase chưa được cấu hình.", 503);
  try {
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) return errorResponse("Vui lòng đăng nhập để tạo thẻ.", 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Nội dung gửi lên không phải JSON hợp lệ.", 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      return errorResponse("Dữ liệu tạo thẻ không hợp lệ.", 400);
    const input = body as Record<string, unknown>;
    const title = typeof input.title === "string" ? input.title.trim() : "";
    if (!isUuid(input.event_id)) return errorResponse("event_id không hợp lệ.", 400);
    if (!title) return errorResponse("Tên công việc không được để trống.", 400);
    if (typeof input.department !== "string" || !departments.includes(input.department as Department))
      return errorResponse("Ban không hợp lệ.", 400);
    if (typeof input.due_at !== "string" || !input.due_at.trim() || !Number.isFinite(Date.parse(input.due_at)))
      return errorResponse("Hạn hoàn thành không hợp lệ.", 400);
    if (input.description !== undefined && input.description !== null && typeof input.description !== "string")
      return errorResponse("Mô tả không hợp lệ.", 400);
    if (input.assignee_id !== undefined && input.assignee_id !== null && !isUuid(input.assignee_id))
      return errorResponse("Người phụ trách không hợp lệ.", 400);
    if (
      input.used_fields !== undefined &&
      (!Array.isArray(input.used_fields) ||
        input.used_fields.some((field) => typeof field !== "string" || !usedFields.includes(field as UsedField)))
    )
      return errorResponse("Danh sách thông tin sử dụng không hợp lệ.", 400);
    if (input.requires_approval !== undefined && typeof input.requires_approval !== "boolean")
      return errorResponse("Tùy chọn duyệt không hợp lệ.", 400);
    if (
      input.depends_on !== undefined &&
      (!Array.isArray(input.depends_on) ||
        input.depends_on.some((id) => !isUuid(id)) ||
        new Set(input.depends_on).size !== input.depends_on.length)
    )
      return errorResponse("Danh sách công việc phụ thuộc không hợp lệ.", 400);

    const { data: event, error: eventError } = await supabase
      .from("events")
      .select("id")
      .eq("id", input.event_id)
      .maybeSingle();
    if (eventError) return errorResponse("Không thể kiểm tra sự kiện.", 500);
    if (!event) return errorResponse("Không tìm thấy sự kiện.", 400);

    const dependencies = (input.depends_on as string[] | undefined) ?? [];
    if (dependencies.length) {
      const { data: rows, error: dependencyError } = await supabase
        .from("tasks")
        .select("id")
        .eq("event_id", input.event_id)
        .in("id", dependencies);
      if (dependencyError) return errorResponse("Không thể kiểm tra công việc phụ thuộc.", 500);
      if ((rows?.length ?? 0) !== dependencies.length)
        return errorResponse("Công việc phụ thuộc phải thuộc cùng sự kiện.", 400);
    }

    const { data, error } = await supabase
      .from("tasks")
      .insert({
        event_id: input.event_id,
        title,
        description: typeof input.description === "string" ? input.description.trim() || null : null,
        department: input.department,
        assignee_id: (input.assignee_id as string | null | undefined) ?? null,
        due_at: input.due_at,
        used_fields: (input.used_fields as UsedField[] | undefined) ?? [],
        requires_approval: (input.requires_approval as boolean | undefined) ?? false,
        depends_on: dependencies,
      })
      .select("*")
      .single<Task>();
    if (error || !data) return errorResponse("Không thể tạo thẻ công việc.", 400);
    return Response.json({ data }, { status: 201 });
  } catch {
    return errorResponse("Không thể kết nối Supabase.", 503);
  }
}
