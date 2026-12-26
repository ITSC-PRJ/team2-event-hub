"use client";

import Link from "next/link";
import { CalendarDays, CalendarX2, CircleAlert, Clock3, MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/navbar";
import { eventDate, eventLabels, type EventInfo, type EventSummary } from "@/lib/event-view";
import { cn } from "@/lib/utils";

export function EventMessage({ reason }: { reason: "config" | "request" | "missing" }) {
  const [heading, note] = {
    config: [
      "Chưa kết nối Supabase",
      "Kiểm tra NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY trong .env.local hoặc Vercel, sau đó khởi động lại ứng dụng.",
    ],
    request: [
      "Không thể tải dữ liệu sự kiện",
      "Kiểm tra kết nối mạng và cấu hình Supabase rồi thử lại.",
    ],
    missing: ["Không tìm thấy sự kiện", "Sự kiện có thể đã bị xóa hoặc bạn chưa được cấp quyền xem."],
  }[reason];
  return (
    <Navbar>
      <section
        role="alert"
        className="mx-auto my-12 max-w-lg rounded-2xl border bg-white p-6 text-center"
      >
        <CircleAlert className="mx-auto mb-3 text-amber-600" />
        <h1 className="text-xl font-semibold">{heading}</h1>
        <p className="my-4 break-words text-slate-600">{note}</p>
        {reason === "missing" ? (
          <Button asChild>
            <Link href="/">Về danh sách sự kiện</Link>
          </Button>
        ) : (
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => window.location.reload()}>Thử lại</Button>
            <Button variant="outline" asChild>
              <Link href="/">Sự kiện</Link>
            </Button>
          </div>
        )}
      </section>
    </Navbar>
  );
}

export function Empty({ text, reset }: { text: string; reset?: () => void }) {
  return (
    <div
      role="status"
      className="col-span-full grid justify-items-center gap-3 rounded-xl border bg-white px-3 py-12 text-center"
    >
      <CalendarX2 className="text-violet-500" />
      <p className="font-semibold">{text}</p>
      {reset && (
        <Button variant="outline" onClick={reset}>
          Xóa bộ lọc
        </Button>
      )}
    </div>
  );
}

export function EventBadge({ status }: Pick<EventInfo, "status">) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium before:size-1.5 before:rounded-full before:bg-current",
        {
          active: "bg-emerald-50 text-emerald-800",
          planning: "bg-violet-50 text-violet-800",
          completed: "bg-slate-100 text-slate-600",
        }[status],
      )}
    >
      {eventLabels[status]}
    </span>
  );
}

export function EventMeta({ event, date = false }: { event: EventInfo; date?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-600 [&>span]:flex [&>span]:items-center [&>span]:gap-1.5 [&_svg]:shrink-0">
      {date && (
        <span>
          <CalendarDays size={14} />
          {eventDate(event.event_date)}
        </span>
      )}
      <span>
        <Clock3 size={14} />
        {event.start_time}
      </span>
      <span className="[overflow-wrap:anywhere]">
        <MapPin size={14} />
        {event.location || "Chưa chốt địa điểm"}
      </span>
    </div>
  );
}

export function Progress({ progress: p }: Pick<EventSummary, "progress">) {
  return (
    <div className="text-xs">
      <div className="mb-2 flex justify-between gap-2">
        <span>
          {p.total ? (
            <>
              <b>
                {p.done}/{p.total}
              </b>{" "}
              việc hoàn tất
            </>
          ) : (
            "Chưa có công việc"
          )}
        </span>
        <b>{p.total ? p.percent + "%" : "—"}</b>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn("h-full rounded-full", p.done === p.total ? "bg-emerald-600" : "bg-violet-600")}
          style={{ width: p.percent + "%" }}
        />
      </div>
    </div>
  );
}

export function SearchBox({
  value,
  placeholder,
  change,
}: {
  value: string;
  placeholder: string;
  change: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 items-center gap-2 rounded-lg border bg-white px-3 py-2 focus-within:ring-2 focus-within:ring-violet-400">
      <Search size={16} className="shrink-0 text-slate-500" />
      <input
        className="min-w-0 flex-1 outline-none"
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
