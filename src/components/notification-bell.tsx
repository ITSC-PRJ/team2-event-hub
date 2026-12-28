"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Mail } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Notification } from "@/types/database";

type NotificationBellProps = {
  initialUserId?: string | null;
};

function formatTimeAgo(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return "Vừa xong";
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(ts));
}

export function NotificationBell({ initialUserId = null }: NotificationBellProps) {
  const router = useRouter();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [userId, setUserId] = useState<string | null>(initialUserId);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [markingAll, setMarkingAll] = useState(false);

  const unreadCount = items.filter((n) => !n.is_read).length;

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (response.status === 401) {
        setItems([]);
        setUserId(null);
        return;
      }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error || "Không tải được thông báo.");
      }
      setItems(Array.isArray(body?.data) ? body.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được thông báo.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    setUserId(initialUserId);
  }, [initialUserId]);

  useEffect(() => {
    if (initialUserId || !isSupabaseConfigured()) return;
    let active = true;
    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (active && data.user?.id) {
          setUserId(data.user.id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialUserId]);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) return;
    fetchNotifications();

    const supabase = createClient();
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          const incoming = payload.new as Notification;
          setItems((prev) => {
            if (prev.some((item) => item.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 30);
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          const updated = payload.new as Notification;
          setItems((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item)),
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function handleOpenNotification(item: Notification) {
    setOpen(false);
    if (!item.is_read) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)),
      );
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      }).catch(() => {});
    }
    const target = item.task_id
      ? `/events/${encodeURIComponent(item.event_id)}?task=${encodeURIComponent(item.task_id)}`
      : `/events/${encodeURIComponent(item.event_id)}`;
    router.push(target);
  }

  async function handleMarkAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mark_all: true }),
      });
      if (response.ok) {
        setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      }
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        className={cn("icon plain relative", unreadCount > 0 && "bell")}
        aria-label={
          unreadCount > 0
            ? `Thông báo (${unreadCount} chưa đọc)`
            : "Thông báo"
        }
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next && userId) fetchNotifications();
        }}
      >
        <Bell />
        {unreadCount > 0 && (
          <span
            aria-hidden
            className="absolute -right-1 -top-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Danh sách thông báo"
          className="fixed right-3 top-14 z-50 w-[360px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-2.5">
            <strong className="text-sm font-semibold text-slate-900">
              Thông báo
              {unreadCount > 0 ? ` (${unreadCount})` : ""}
            </strong>
            {userId && unreadCount > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Đọc hết
              </button>
            )}
          </div>

          <div className="max-h-[65vh] overflow-y-auto p-2">
            {!userId ? (
              <div className="space-y-2 p-3 text-center text-sm text-slate-600">
                <p>Đăng nhập để nhận thông báo Realtime khi sự kiện thay đổi.</p>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Đi tới đăng nhập
                </Link>
              </div>
            ) : loading && items.length === 0 ? (
              <p className="p-4 text-center text-sm text-slate-500">
                Đang tải thông báo…
              </p>
            ) : error ? (
              <div className="space-y-2 p-3 text-center text-sm text-rose-700">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={fetchNotifications}
                  className="rounded-md border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Thử lại
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="p-4 text-center text-sm text-slate-500">
                <p className="font-medium text-slate-700">
                  Chưa có thông báo mới
                </p>
                <p className="mt-1 text-xs">
                  Khi Lead đổi giờ hoặc thông tin sự kiện ảnh hưởng đến thẻ của
                  bạn, chuông sẽ báo ngay tại đây.
                </p>
              </div>
            ) : (
              <ul className="space-y-1">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleOpenNotification(item)}
                      className={cn(
                        "w-full rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-50",
                        !item.is_read && "bg-indigo-50/70 hover:bg-indigo-50",
                      )}
                    >
                      <div className="flex items-start gap-2">
                        <span
                          aria-hidden
                          className={cn(
                            "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                            item.is_read ? "bg-slate-200" : "bg-indigo-600",
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium leading-snug text-slate-900">
                            {item.title}
                          </p>
                          {(item.old_value || item.new_value) && (
                            <p className="mt-1 text-xs font-medium text-amber-800">
                              {item.old_value || "(trống)"} →{" "}
                              {item.new_value || "(trống)"}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span>{formatTimeAgo(item.created_at)}</span>
                            {item.email_sent && (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">
                                <Mail className="h-3 w-3" />
                                Đã gửi email
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
