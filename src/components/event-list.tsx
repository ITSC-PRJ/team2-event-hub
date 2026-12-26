"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowRight, CircleAlert, CircleCheck, FileCheck2, UserRound, ListChecks } from "lucide-react";
import { eventLink, Navbar } from "@/components/navbar";
import { Cover } from "@/components/event-cover";
import { Empty, Find, Meta, Badge, Summary } from "@/components/sheet-ui";
import { eventDate, eventLabels, normalize, type EventSummary } from "@/lib/event-view";

const filters = { all: "Tất cả", ...eventLabels };
function Note({ e }: { e: EventSummary }) {
  if (e.recheck)
    return (
      <span className="flex amber">
        <CircleAlert />
        {e.recheck} cần rà soát
      </span>
    );
  if (e.review)
    return (
      <span className="flex purple">
        <FileCheck2 />
        {e.review} chờ duyệt
      </span>
    );
  if (e.progress.percent === 100)
    return (
      <span className="flex ready">
        <CircleCheck />
        Đã hoàn tất
      </span>
    );
  if (e.free)
    return (
      <span className="flex muted">
        <UserRound />
        {e.free} chưa giao
      </span>
    );
  return (
    <span className="flex muted">
      <ListChecks />
      Xem phân công
    </span>
  );
}
export function EventList({
  events,
  demo = false,
  notificationBell,
}: {
  events: EventSummary[];
  demo?: boolean;
  notificationBell?: ReactNode;
}) {
  const [scope, filter] = useState("all"),
    [search, query] = useState(""),
    [order, sort] = useState("status");
  const matches = events.filter((e) =>
    normalize([e.title, e.location, eventDate(e.event_date), e.kind].join(" ")).includes(normalize(search)),
  );
  const visible = matches.filter((e) => scope === "all" || e.status === scope);
  if (order === "status")
    visible.sort((a, b) => Object.keys(filters).indexOf(a.status) - Object.keys(filters).indexOf(b.status));
  else if (order === "title") visible.sort((a, b) => a.title.localeCompare(b.title, "vi"));
  else visible.sort((a, b) => a.event_date.localeCompare(b.event_date) * (order === "desc" ? -1 : 1));
  const menu = Object.entries(eventLabels).map(([key, label]) => {
    const list = events.filter((e) => e.status === key);
    return list.length ? (
      <div key={key}>
        <div className="side-title">{label}</div>
        {list.map((e) => (
          <Link key={e.id} className="side-link shortEvent" href={eventLink(e.id, demo)}>
            <span
              className="sideDot"
              style={{
                background: ["#c3afff", "#90eafa", "#ffcc9d", "#84f4c2", "#ffc3ed"][events.indexOf(e) % 5],
              }}
            />
            {e.title}
          </Link>
        ))}
      </div>
    ) : null;
  });
  return (
    <Navbar count={events.length} menu={menu} demo={demo} notificationBell={notificationBell}>
      <div className="hubTop row">
        <div>
          <h1>Sự kiện</h1>
          <p className="muted">
            {events.length} sự kiện{demo ? " mẫu" : ""} ·{" "}
            {events.reduce((sum, e) => sum + e.progress.total, 0)} công việc
          </p>
        </div>
        <Find label="Tìm tên, địa điểm hoặc ngày" value={search} change={query} />
      </div>
      <div className="hubTools row">
        <div className="tabs">
          {Object.entries(filters).map(([key, label]) => (
            <button
              key={key}
              className={"tab " + (scope === key ? "chosen" : "")}
              aria-pressed={scope === key}
              onClick={() => filter(key)}
            >
              {label}
              <span className="count">{matches.filter((e) => key === "all" || e.status === key).length}</span>
            </button>
          ))}
        </div>
        <select aria-label="Sắp xếp sự kiện" value={order} onChange={(e) => sort(e.target.value)}>
          <option value="status">Theo trạng thái</option>
          <option value="asc">Ngày tăng dần</option>
          <option value="desc">Ngày giảm dần</option>
          <option value="title">Tên A → Z</option>
        </select>
      </div>
      <section className="cards28" aria-label="Danh sách sự kiện">
        {visible.map((e) => (
          <Link className="eventCard" key={e.id} href={eventLink(e.id, demo)}>
            <Cover date={e.event_date} index={events.indexOf(e)} />
            <div className="cardbody">
              <div className="row">
                <Badge status={e.status} />
                <span className="muted small">{e.kind}</span>
              </div>
              <h2>{e.title}</h2>
              <Meta event={e} />
              <div className="progress">
                <Summary p={e.progress} />
              </div>
              <div className="row eventFoot">
                <Note e={e} />
                <span className="flex purple">
                  Mastersheet <ArrowRight />
                </span>
              </div>
            </div>
          </Link>
        ))}
        {!events.length ? (
          <Empty>Chưa có sự kiện nào.</Empty>
        ) : (
          !visible.length && (
            <Empty
              clear={() => {
                query("");
                filter("all");
              }}
            >
              Không tìm thấy sự kiện phù hợp
            </Empty>
          )
        )}
      </section>
      {demo && <div className="foot">Dữ liệu mẫu · Tải lại trang để đặt lại thay đổi</div>}
    </Navbar>
  );
}
