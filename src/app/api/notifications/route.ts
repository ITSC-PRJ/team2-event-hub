import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/notifications";
import type { Notification } from "@/types/database";

export async function GET() {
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
      { error: "Bạn cần đăng nhập để xem thông báo." },
      { status: 401 },
    );
  }

  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("recipient_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30)
    .returns<Notification[]>();

  if (error) {
    return NextResponse.json(
      { error: "Không tải được danh sách thông báo." },
      { status: 500 },
    );
  }

  const items = data ?? [];
  const unreadCount = items.filter((n) => !n.is_read).length;

  return NextResponse.json({ data: items, unread_count: unreadCount });
}

export async function PATCH(request: Request) {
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
      { error: "Bạn cần đăng nhập để cập nhật thông báo." },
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

  if (body.mark_all === true) {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("recipient_id", user.id)
      .eq("is_read", false);

    if (error) {
      return NextResponse.json(
        { error: "Không cập nhật được thông báo." },
        { status: 500 },
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (!isValidUuid(body.id)) {
    return NextResponse.json(
      { error: "ID thông báo không hợp lệ." },
      { status: 400 },
    );
  }

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", body.id)
    .eq("recipient_id", user.id);

  if (error) {
    return NextResponse.json(
      { error: "Không đánh dấu đã đọc được thông báo." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
