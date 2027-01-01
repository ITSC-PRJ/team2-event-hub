import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  buildEventChangeEmail,
  buildNotificationTitle,
  buildTaskDeepLink,
  filterAffectedTasks,
  isValidUuid,
  normalizeEventFieldValue,
  sendResendEmail,
  summarizeEmailStatus,
  validateEventFieldChange,
  type ResendEmailResult,
} from "@/lib/notifications";
import type { Event, EventMember, Task } from "@/types/database";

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
      { error: "Bạn cần đăng nhập để thực hiện thao tác này." },
      { status: 401 },
    );
  }

  const { data: membership, error: memberErr } = await supabase
    .from("event_members")
    .select("role")
    .eq("event_id", id)
    .eq("user_id", user.id)
    .maybeSingle<Pick<EventMember, "role">>();

  if (memberErr) {
    return NextResponse.json(
      { error: "Không kiểm tra được quyền thành viên." },
      { status: 500 },
    );
  }

  if (!membership || membership.role !== "event_lead") {
    return NextResponse.json(
      {
        error:
          "Chỉ Lead sự kiện (event_lead) mới có quyền đổi thông tin và gửi thông báo.",
      },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Payload JSON không hợp lệ." },
      { status: 400 },
    );
  }

  const validation = validateEventFieldChange(
    body.field,
    body.old_value,
    body.new_value,
  );
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const previewOnly = body.preview_only === true;
  const { field, oldValue, newValue } = validation;

  const [eventRes, tasksRes, membersRes] = await Promise.all([
    supabase
      .from("events")
      .select("id,title,event_date,start_time,location,speaker,status,shared_notes,created_by,created_at")
      .eq("id", id)
      .maybeSingle<Event>(),
    supabase
      .from("tasks")
      .select("*")
      .eq("event_id", id)
      .order("due_at", { ascending: true })
      .returns<Task[]>(),
    supabase
      .from("event_members")
      .select("id,event_id,user_id,display_name,email,department,role")
      .eq("event_id", id)
      .returns<EventMember[]>(),
  ]);

  if (eventRes.error) {
    return NextResponse.json(
      { error: "Không tải được thông tin sự kiện." },
      { status: 500 },
    );
  }
  if (!eventRes.data) {
    return NextResponse.json(
      { error: "Không tìm thấy sự kiện." },
      { status: 404 },
    );
  }
  if (tasksRes.error || membersRes.error) {
    return NextResponse.json(
      { error: "Không tải được danh sách công việc hoặc thành viên." },
      { status: 500 },
    );
  }

  const event = eventRes.data;
  const affectedTasks = filterAffectedTasks(tasksRes.data ?? [], field);

  if (previewOnly) {
    return NextResponse.json({ affected_tasks: affectedTasks });
  }

  const currentValue = normalizeEventFieldValue(field, event[field]);
  if (currentValue !== oldValue) {
    return NextResponse.json(
      {
        error:
          "Thông tin sự kiện đã thay đổi trước đó. Vui lòng tải lại trang trước khi gửi.",
      },
      { status: 409 },
    );
  }

  const rawCurrentValue = event[field];
  let updateQuery = supabase
    .from("events")
    .update({ [field]: newValue })
    .eq("id", id);

  updateQuery =
    rawCurrentValue === null
      ? updateQuery.is(field, null)
      : updateQuery.eq(field, rawCurrentValue);

  const { data: updatedEvent, error: updateEventErr } = await updateQuery
    .select("id")
    .maybeSingle();

  if (updateEventErr) {
    return NextResponse.json(
      { error: "Không lưu được thay đổi sự kiện." },
      { status: 500 },
    );
  }
  if (!updatedEvent) {
    return NextResponse.json(
      {
        error:
          "Thông tin sự kiện vừa được cập nhật bởi thao tác khác. Vui lòng tải lại trang trước khi gửi.",
      },
      { status: 409 },
    );
  }

  if (affectedTasks.length === 0) {
    return NextResponse.json({
      affected_count: 0,
      notified_user_ids: [],
      email_status: "skipped",
    });
  }

  const updateTaskErrors: string[] = [];
  await Promise.all(
    affectedTasks.map(async (task) => {
      const { error } = await supabase
        .from("tasks")
        .update({
          needs_review: true,
          impact_response: null,
          change_version: (task.change_version ?? 0) + 1,
        })
        .eq("id", task.id)
        .eq("event_id", id);
      if (error) updateTaskErrors.push(task.id);
    }),
  );

  if (updateTaskErrors.length > 0) {
    return NextResponse.json(
      {
        error: `Đã đổi sự kiện nhưng lỗi gắn cờ rà soát cho ${updateTaskErrors.length} thẻ.`,
      },
      { status: 500 },
    );
  }

  const memberByUserId = new Map<string, EventMember>();
  for (const member of membersRes.data ?? []) {
    if (member.user_id) {
      memberByUserId.set(member.user_id, member);
    }
  }

  const requestOrigin = new URL(request.url).origin;
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "").trim() || requestOrigin;
  const resendApiKey = process.env.RESEND_API_KEY ?? "";
  const resendFrom = process.env.RESEND_FROM_EMAIL ?? "";
  const notificationTitle = buildNotificationTitle(
    event.title,
    field,
    oldValue,
    newValue,
  );

  const deliverableTasks = affectedTasks.filter(
    (task): task is Task & { assignee_id: string } =>
      typeof task.assignee_id === "string" && task.assignee_id.length > 0,
  );

  const emailResults: ResendEmailResult[] = [];
  const notificationsToInsert: {
    event_id: string;
    task_id: string;
    recipient_id: string;
    type: "event_changed";
    title: string;
    old_value: string;
    new_value: string;
    is_read: boolean;
    email_sent: boolean;
  }[] = [];

  let realEmailCalls = 0;
  for (const task of deliverableTasks) {
    const member = memberByUserId.get(task.assignee_id);
    let emailSent = false;

    if (member?.email) {
      if (realEmailCalls > 0) {
        await new Promise((resolve) => setTimeout(resolve, 550));
      }
      const taskUrl = buildTaskDeepLink(baseUrl, id, task.id);
      const email = buildEventChangeEmail({
        eventTitle: event.title,
        taskTitle: task.title,
        recipientName: member.display_name,
        field,
        oldValue,
        newValue,
        taskUrl,
      });
      const result = await sendResendEmail({
        to: member.email,
        subject: email.subject,
        text: email.text,
        html: email.html,
        apiKey: resendApiKey,
        from: resendFrom,
      });
      if (result.status !== "skipped") {
        realEmailCalls += 1;
      }
      emailResults.push(result);
      emailSent = result.status === "sent";
    } else {
      emailResults.push({
        ok: false,
        status: "skipped",
        reason: "missing_member_email",
      });
    }

    notificationsToInsert.push({
      event_id: id,
      task_id: task.id,
      recipient_id: task.assignee_id,
      type: "event_changed",
      title: notificationTitle,
      old_value: oldValue,
      new_value: newValue,
      is_read: false,
      email_sent: emailSent,
    });
  }

  let notifiedUserIds: string[] = [];
  if (notificationsToInsert.length > 0) {
    const { error: notifyInsertErr } = await supabase
      .from("notifications")
      .insert(notificationsToInsert);

    if (notifyInsertErr) {
      return NextResponse.json(
        {
          error:
            "Đã cập nhật sự kiện và gắn cờ rà soát, nhưng không ghi được thông báo Realtime.",
        },
        { status: 500 },
      );
    }

    notifiedUserIds = Array.from(
      new Set(notificationsToInsert.map((n) => n.recipient_id)),
    );
  }

  return NextResponse.json({
    affected_count: affectedTasks.length,
    notified_user_ids: notifiedUserIds,
    email_status: summarizeEmailStatus(emailResults),
  });
}
