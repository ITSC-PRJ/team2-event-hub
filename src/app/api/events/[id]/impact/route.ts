import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidImpactResponse, isValidUuid } from "@/lib/notifications";
import type { Task } from "@/types/database";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "ID sự kiện không hợp lệ." }, { status: 400 });
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return NextResponse.json(
      { error: "Chưa cấu hình biến môi trường Supabase." },
      { status: 500 },
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json(
      { error: "Bạn cần đăng nhập để gửi phản hồi." },
      { status: 401 },
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Payload JSON không hợp lệ." },
      { status: 400 },
    );
  }

  const taskId = body.task_id;
  const responseChoice = body.response;
  const expectedChangeVersion = body.expected_change_version;
  const note = typeof body.note === "string" ? body.note.trim() : "";

  if (!isValidUuid(taskId)) {
    return NextResponse.json({ error: "ID thẻ không hợp lệ." }, { status: 400 });
  }
  if (!isValidImpactResponse(responseChoice)) {
    return NextResponse.json(
      { error: "Lựa chọn phản hồi không hợp lệ." },
      { status: 400 },
    );
  }
  if (
    typeof expectedChangeVersion !== "number" ||
    !Number.isInteger(expectedChangeVersion) ||
    expectedChangeVersion < 0
  ) {
    return NextResponse.json(
      { error: "Phiên bản thay đổi không hợp lệ." },
      { status: 400 },
    );
  }

  const { data: task, error: fetchErr } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", taskId)
    .eq("event_id", id)
    .maybeSingle<Task>();

  if (fetchErr) {
    return NextResponse.json(
      { error: "Không tải được thông tin thẻ." },
      { status: 500 },
    );
  }
  if (!task) {
    return NextResponse.json({ error: "Không tìm thấy thẻ." }, { status: 404 });
  }

  if (task.assignee_id !== user.id) {
    return NextResponse.json(
      { error: "Chỉ người phụ trách thẻ mới có thể phản hồi thay đổi này." },
      { status: 403 },
    );
  }

  if ((task.change_version ?? 0) !== expectedChangeVersion) {
    return NextResponse.json(
      {
        error:
          "Thông tin sự kiện vừa được cập nhật mới hơn. Vui lòng tải lại trang để rà soát lại.",
      },
      { status: 409 },
    );
  }

  const updates: Partial<Task> = {
    impact_response: responseChoice,
    needs_review: responseChoice === "need_help",
  };
  if (responseChoice === "need_help" && note) {
    updates.blocker_note = note;
  }

  const { data: updated, error: updateErr } = await supabase
    .from("tasks")
    .update(updates)
    .eq("id", taskId)
    .eq("event_id", id)
    .eq("change_version", expectedChangeVersion)
    .select("*")
    .maybeSingle<Task>();

  if (updateErr) {
    return NextResponse.json(
      { error: "Không lưu được phản hồi." },
      { status: 500 },
    );
  }
  if (!updated) {
    return NextResponse.json(
      {
        error:
          "Thẻ vừa thay đổi phiên bản trong lúc gửi. Vui lòng tải lại trang.",
      },
      { status: 409 },
    );
  }

  return NextResponse.json({ data: updated });
}
