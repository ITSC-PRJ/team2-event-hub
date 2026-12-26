"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowRight, CalendarDays, CodeXml, GitBranch, Layers, Sparkles } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { Empty, EventBadge, EventMeta, Progress, SearchBox } from "@/components/event-ui";
import { eventDate, eventLabels, normalize, type EventSummary } from "@/lib/event-view";
import { cn } from "@/lib/utils";

const filters = { all: "Tất cả", ...eventLabels };
const covers = [
  ["from-[#5134b9] to-[#9676fc]", GitBranch],
  ["from-[#085873] to-[#26afac]", Sparkles],
  ["from-[#154498] to-[#2988dc]", CodeXml],
  ["from-[#a62e5b] to-[#ea855d]", Layers],
] as const;

function EventCard({ event, index }: { event: EventSummary; index: number }) {
  const [color, Icon] = covers[index % covers.length];
  const [year, month, day] = event.event_date.split("-");
  return (
    <Link
      href={`/events/${event.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:border-violet-300 hover:shadow-md"
    >
      <div
        className={cn(
          "relative flex h-24 items-center justify-between overflow-hidden bg-gradient-to-br px-5 text-white sm:h-28",
          color,
        )}
      >
        <div className="absolute inset-0 bg-[linear-gradient(#ffffff12_1px,transparent_1px),linear-gradient(90deg,#ffffff12_1px,transparent_1px)] bg-[size:21px_21px]" />
        <time
          dateTime={event.event_date}
          aria-label={eventDate(event.event_date)}
          className="relative flex items-center gap-3"
        >
          <b className="text-[42px] tracking-tighter">{day}</b>
          <span className="text-xs font-semibold tracking-widest">
            THÁNG {month}
            <br />
            {year}
          </span>
        </time>
        <div className="grid size-36 shrink-0 place-items-center rounded-full border border-white/20 bg-white/5 ring-[18px] ring-white/5">
          <Icon size={74} strokeWidth={1.45} className="opacity-90" />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <EventBadge status={event.status} />
        <h2 className="text-lg font-bold leading-tight tracking-tight [overflow-wrap:anywhere] group-hover:text-violet-700">
          {event.title}
        </h2>
        <EventMeta event={event} />
        <div className="mt-auto pt-2">
          <Progress progress={event.progress} />
        </div>
        <div className="flex items-center justify-between border-t pt-3 text-[13px] font-semibold text-violet-700">
          Mở Mastersheet <ArrowRight size={16} />
        </div>
      </div>
    </Link>
  );
}

export function EventList({
  events,
  notificationBell,
}: {
  events: EventSummary[];
  notificationBell?: ReactNode;
}) {
  const [scope, setScope] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("asc");
  const matches = events.filter((e) =>
    normalize([e.title, e.location, eventDate(e.event_date)].join(" ")).includes(normalize(query)),
  );
  const visible = matches.filter((e) => scope === "all" || scope === e.status);
  if (sort === "desc") visible.reverse();
  if (sort === "title") visible.sort((a, b) => a.title.localeCompare(b.title, "vi"));

  const menu = Object.entries(eventLabels).map(([key, label]) => {
    const group = events.filter((e) => e.status === key);
    return (
      group.length > 0 && (
        <div key={key} className="mt-6 border-t border-white/20 px-2 pt-4">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-violet-100">{label}</p>
          {group.map((e) => (
            <Link
              key={e.id}
              href={`/events/${e.id}`}
              className="flex items-start gap-2 rounded-lg py-2 text-[13px] hover:underline"
            >
              <CalendarDays size={15} className="mt-0.5 shrink-0" />
              <span className="[overflow-wrap:anywhere]">{e.title}</span>
            </Link>
          ))}
        </div>
      )
    );
  });

  return (
    <Navbar menu={menu} notificationBell={notificationBell}>
      <div className="mb-4 grid grid-cols-[1fr_auto] items-center gap-3 sm:grid-cols-[1fr_minmax(200px,320px)_auto]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Sự kiện</h1>
          <p className="mt-1 text-slate-600">
            {events.length} sự kiện · {events.reduce((sum, e) => sum + e.progress.total, 0)} công việc
          </p>
        </div>
        <div className="col-span-full row-start-2 sm:col-span-1 sm:col-start-2 sm:row-start-1">
          <SearchBox placeholder="Tìm tên, địa điểm hoặc ngày" value={query} change={setQuery} />
        </div>
        {events.length > 0 && (
          <select
            aria-label="Sắp xếp sự kiện"
            className="max-w-full rounded-lg border bg-white p-2 text-xs sm:text-sm"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="asc">Ngày tăng dần</option>
            <option value="desc">Ngày giảm dần</option>
            <option value="title">Tên A → Z</option>
          </select>
        )}
      </div>
      {events.length === 0 ? (
        <Empty text="Chưa có sự kiện nào. Các sự kiện mới sẽ xuất hiện tại đây." />
      ) : (
        <>
          <div className="relative mb-5 flex flex-wrap items-center justify-between gap-3 border-b">
            <div className="flex flex-wrap gap-x-4 text-[11px] min-[365px]:text-xs sm:gap-x-6 sm:text-sm">
              {Object.entries(filters).map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={scope === key}
                  onClick={() => setScope(key)}
                  className={cn(
                    "flex items-center gap-1 border-b-2 py-3 font-medium",
                    scope === key
                      ? "border-violet-600 text-violet-700"
                      : "border-transparent text-slate-600 hover:text-violet-700",
                  )}
                >
                  {label}
                  <span className="hidden rounded-full bg-slate-200/70 px-2 text-xs sm:inline">
                    {matches.filter((e) => key === "all" || e.status === key).length}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <section
            aria-label="Danh sách sự kiện"
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 min-[1600px]:grid-cols-4"
          >
            {visible.map((e) => (
              <EventCard event={e} index={events.indexOf(e)} key={e.id} />
            ))}
            {!visible.length && (
              <Empty
                text="Không tìm thấy sự kiện phù hợp"
                reset={() => {
                  setScope("all");
                  setQuery("");
                }}
              />
            )}
          </section>
        </>
      )}
    </Navbar>
  );
}
