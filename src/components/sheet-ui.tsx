import { useEffect, useRef, type ReactNode } from "react";
import { CalendarDays, Clock3, MapPin, Search, X } from "lucide-react";
import { eventDate, eventLabels, type EventInfo, type EventSummary } from "@/lib/event-view";

export function Modal({
  title,
  children,
  close,
  side = false,
  locked = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  side?: boolean;
  locked?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      className={side ? "side" : ""}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
      onClick={(e) => {
        if (locked || e.target !== ref.current) return;
        const b = e.currentTarget.getBoundingClientRect();
        if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) close();
      }}
    >
      <div className="modal-head row">
        <h3>{title}</h3>
        <button className="icon plain" disabled={locked} onClick={close} aria-label="Đóng">
          <X />
        </button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
export function Badge({ status }: { status: EventInfo["status"] }) {
  return (
    <span className={"status " + { active: "green", completed: "gray", planning: "lilac" }[status]}>
      {eventLabels[status]}
    </span>
  );
}
export function Meta({ event: e, date = false }: { event: EventInfo; date?: boolean }) {
  return (
    <div className="meta">
      {date && (
        <span className="flex">
          <CalendarDays />
          {eventDate(e.event_date)}
        </span>
      )}
      <span className="flex">
        <Clock3 />
        {e.start_time}
      </span>
      <span className="flex loc">
        <MapPin />
        {e.location || "Chưa chốt địa điểm"}
      </span>
    </div>
  );
}
export function Bar({ pct }: { pct: number }) {
  return (
    <div className="track">
      <div className={"bar " + (pct === 100 ? "done" : "")} style={{ width: pct + "%" }} />
    </div>
  );
}
export function Summary({ p }: { p: EventSummary["progress"] }) {
  return (
    <>
      <div className="row">
        <span className="muted">
          {p.total ? (
            <>
              <b className="text-slate-900">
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
      <Bar pct={p.percent} />
    </>
  );
}
export function Find({
  value,
  change,
  label,
}: {
  value: string;
  change: (s: string) => void;
  label: string;
}) {
  return (
    <label className="search">
      <Search />
      <input
        type="search"
        value={value}
        aria-label={label}
        placeholder={label}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
export function Empty({ children, clear }: { children: ReactNode; clear?: () => void }) {
  return (
    <div className="empty" role="status">
      <h3>{children}</h3>
      {clear && (
        <button className="btn tint" onClick={clear}>
          Xóa bộ lọc
        </button>
      )}
    </div>
  );
}
