"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Mail } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { Notification } from "@/types/database";
import "./notifications.css";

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
    if (!isSupabaseConfigured()) return;
    let active = true;
    const supabase = createClient();

    if (!initialUserId) {
      supabase.auth
        .getUser()
        .then(({ data }) => {
          if (active && data.user?.id) {
            setUserId(data.user.id);
          }
        })
        .catch(() => {});
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const nextId = session?.user?.id ?? null;
      setUserId(nextId);
      if (!nextId) {
        setItems([]);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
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
    <div ref={wrapperRef} className="notify-wrap">
      <button
        type="button"
        className="icon plain notify-trigger"
        aria-label={
          unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : "Thông báo"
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
          <span aria-hidden className="notify-badge">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Danh sách thông báo"
          className="notify-panel"
        >
          <div className="notify-head">
            <strong>
              Thông báo
              {unreadCount > 0 ? ` (${unreadCount})` : ""}
            </strong>
            {userId && unreadCount > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={handleMarkAllRead}
                className="notify-action"
              >
                <CheckCheck size={14} />
                Đọc hết
              </button>
            )}
          </div>

          <div className="notify-body">
            {!userId ? (
              <div className="notify-empty">
                <p>Đăng nhập để nhận thông báo Realtime khi sự kiện thay đổi.</p>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="notify-login-btn"
                >
                  Đi tới đăng nhập
                </Link>
              </div>
            ) : loading && items.length === 0 ? (
              <p className="notify-empty">Đang tải thông báo…</p>
            ) : error ? (
              <div className="notify-error">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={fetchNotifications}
                  className="btn"
                >
                  Thử lại
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="notify-empty">
                <strong>Chưa có thông báo mới</strong>
                <p className="small">
                  Khi Lead đổi giờ hoặc thông tin sự kiện ảnh hưởng đến thẻ của
                  bạn, chuông sẽ báo ngay tại đây.
                </p>
              </div>
            ) : (
              <ul className="notify-list">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleOpenNotification(item)}
                      className={`notify-item${item.is_read ? "" : " unread"}`}
                    >
                      <span
                        aria-hidden
                        className={`notify-dot${item.is_read ? "" : " unread"}`}
                      />
                      <div className="notify-item-content">
                        <span className="notify-title">{item.title}</span>
                        {(item.old_value || item.new_value) && (
                          <span className="notify-diff">
                            {item.old_value || "(trống)"} →{" "}
                            {item.new_value || "(trống)"}
                          </span>
                        )}
                        <div className="notify-meta">
                          <span>{formatTimeAgo(item.created_at)}</span>
                          {item.email_sent && (
                            <span className="notify-mail-tag">
                              <Mail size={12} />
                              Đã gửi email
                            </span>
                          )}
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
