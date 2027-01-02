"use client";
import { pendingNotice } from "./task-discussion";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  CalendarDays,
  CheckSquare,
  ChevronsDownUp,
  ChevronsUpDown,
  CodeXml,
  Columns3,
  Download,
  Expand,
  FileText,
  FolderPlus,
  List,
  ListChecks,
  ListTodo,
  Megaphone,
  PencilLine,
  Plus,
  SlidersHorizontal,
  Table2,
  Users,
} from "lucide-react";
import { Navbar, ToggleMenu } from "@/components/navbar";
import { Badge, Empty, Find, Meta, Summary } from "@/components/sheet-ui";
import { TaskDetailDrawer } from "@/components/task-detail-drawer";
import { SheetTree, Kanban } from "@/components/task-row";
import { Editor } from "@/components/sheet-editor";
import { TaskScroll } from "@/components/task-scroll";
import { Filters } from "@/components/sheet-filters";
import { quickLabels, useSheet, type Quick, type SheetUI } from "@/components/use-sheet";
import { departments, progressOf, taskLabel } from "@/lib/event-view";
import { exportCsv, phases, teams, type Choice, type Sheet } from "@/lib/mastersheet";
import { cn } from "@/lib/utils";

const modes = [
  ["work", "Thực hiện", ListTodo],
  ["grid", "Bảng & bộ lọc", Table2],
  ["kanban", "Kanban", Columns3],
] as const;
const teamIcons = { media: Megaphone, event: CalendarDays, tech: CodeXml };

function Menu({ s }: { s: SheetUI }) {
  const { tasks, sections } = s.sheet;
  function choose(quick: Quick) {
    s.clear();
    s.filter({ quick });
    window.scrollTo(0, 0);
  }
  return (
    <>
      <button
        className="side-link on"
        onClick={() => {
          s.switchMode("work");
          choose("all");
        }}
      >
        <Table2 />
        Mastersheet
      </button>
      <button className="side-link" onClick={() => (s.profile ? choose("mine") : s.show({ type: "person" }))}>
        <ListChecks />
        Đến lượt tôi<small>{s.profile ? tasks.filter((t) => s.match(t, "mine")).length : ""}</small>
      </button>
      <button className="side-link" onClick={() => choose("recheck")}>
        <BellRing />
        Cần rà soát<small>{tasks.filter((t) => t.needs_review).length}</small>
      </button>
      <div className="side-title">Đi đến đầu mục</div>
      {teams.map((d) => {
        const Icon = teamIcons[d];
        return (
          <div key={d}>
            <button className="side-link" onClick={() => s.jump(d)}>
              <Icon />
              {departments[d]}
              <small>{tasks.filter((t) => t.department === d).length}</small>
            </button>
            {sections
              .filter((g) => g.parent === d)
              .map((g) => (
                <button key={g.id} className="side-link sub" onClick={() => s.jump(g.id)}>
                  {g.name}
                </button>
              ))}
          </div>
        );
      })}
    </>
  );
}

function Controls({ s, createTask }: { s: SheetUI; createTask?: ReactNode }) {
  const { filters: f, sheet, mode } = s;
  const [tools, showTools] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const grid = mode === "grid";
  const many = s.multi || s.selected.length > 0;
  const pick = (
    <button
      className={cn("btn", many && "on")}
      onClick={() => {
        s.setMulti(!many);
        s.setSelected([]);
      }}
    >
      <CheckSquare />
      {many ? "Dừng chọn" : "Chọn nhiều"}
    </button>
  );
  const create = (
    <>
      <button className="btn" onClick={() => s.show({ type: "section" })}>
        <FolderPlus />
        Tạo mục
      </button>
      {createTask ?? (
        <button
          className="btn primary"
          aria-label={s.demo ? "Tạo việc" : "Tạo thẻ"}
          onClick={() => s.show({ type: "edit" })}
        >
          <Plus />
          {s.demo ? "Tạo việc" : "Tạo thẻ"}
        </button>
      )}
    </>
  );
  const search = (
    <Find value={f.query} change={(query) => s.filter({ query })} label="Tìm việc, người làm hoặc ghi chú…" />
  );
  const stage = (
    <select aria-label="Giai đoạn" value={f.phase} onChange={(e) => s.filter({ phase: e.target.value })}>
      <option value="">Giai đoạn</option>
      {phases.map((p, i) => (
        <option key={p} value={i}>
          {p}
        </option>
      ))}
    </select>
  );
  const download = (
    <button
      className="icon"
      title="Xuất CSV"
      aria-label="Xuất CSV"
      onClick={() =>
        exportCsv(
          s.selected.length ? s.visible.filter((t) => s.selected.includes(t.id)) : s.visible,
          s.path,
          taskLabel,
        )
      }
    >
      <Download />
    </button>
  );
  const leads = (
    <button className="btn" onClick={() => s.show({ type: "leads" })}>
      <Users />
      Phân quyền đầu mục
    </button>
  );
  const allClosed = teams.every((d) => s.folded.includes(d));
  return (
    <div className={tools ? "showTools" : ""}>
      <div className="actions">
        <div className="kinds">
          {modes.map(([k, label, Icon]) => (
            <button
              key={k}
              className={cn("btn", mode === k && "on")}
              aria-pressed={mode === k}
              onClick={() => s.switchMode(k)}
            >
              <Icon />
              {label}
            </button>
          ))}
        </div>
        <span className="grow" />
        <div className="desktopbtn">{leads}</div>
        {!grid && (
          <button className="btn mobile-only" onClick={() => showTools(!tools)}>
            <SlidersHorizontal />
            Lọc & công cụ
          </button>
        )}
        {create}
      </div>
      <div className="searchline">
        {search}
        {grid ? (
          <div className="toolsCompact">
            <button
              className={cn("btn", filterOpen && "on")}
              aria-expanded={filterOpen}
              onClick={() => setFilterOpen(!filterOpen)}
            >
              <SlidersHorizontal />
              Lọc
            </button>
            <button
              className={cn("icon", !s.list && "tint")}
              aria-label="Dạng bảng"
              aria-pressed={!s.list}
              onClick={() => s.setList(false)}
            >
              <Table2 />
            </button>
            <button
              className={cn("icon", s.list && "tint")}
              aria-label="Dạng danh sách"
              aria-pressed={s.list}
              onClick={() => s.setList(true)}
            >
              <List />
            </button>
            {pick}
            {download}
          </div>
        ) : (
          <div className="advancedBox">
            {stage}
            <select
              aria-label="Lọc theo ban"
              value={f.team}
              onChange={(e) => s.filter({ team: e.target.value })}
            >
              <option value="">Tất cả ban</option>
              {teams.map((d) => (
                <option key={d} value={d}>
                  {departments[d]}
                </option>
              ))}
            </select>
            {mode !== "kanban" && pick}
            <button className={cn("btn", s.notes && "on")} onClick={() => s.setNotes(!s.notes)}>
              <FileText />
              {s.notes ? "Ẩn" : "Hiện"} ghi chú
            </button>
            {download}
            <div className="mobile-only">{leads}</div>
          </div>
        )}
      </div>
      {grid && (
        <>
          <div className="deptTabs">
            {["", ...teams].map((d) => (
              <button key={d} aria-pressed={f.team === d} onClick={() => s.filter({ team: d })}>
                {d ? departments[d as keyof typeof departments] : "Tất cả"}
                <small>{sheet.tasks.filter((t) => !d || t.department === d).length}</small>
              </button>
            ))}
          </div>
          {filterOpen && <Filters s={s} stage={stage} />}
          {filterOpen && <div className="mobile-only">{leads}</div>}
        </>
      )}
      {!grid && (
        <div className="chips">
          {(Object.keys(quickLabels) as Quick[]).map((k) => (
            <button
              key={k}
              className={cn("chip", f.quick === k && "on")}
              aria-pressed={f.quick === k}
              onClick={() =>
                k === "mine" && !s.profile ? s.show({ type: "person" }) : s.filter({ quick: k })
              }
            >
              {quickLabels[k]}
              <small>{k === "mine" && !s.profile ? "" : s.base.filter((t) => s.match(t, k)).length}</small>
            </button>
          ))}
        </div>
      )}
      {many && (
        <div className="selectstrip">
          <label>
            <input
              type="checkbox"
              checked={!!s.visible.length && s.selected.length === s.visible.length}
              onChange={(e) => s.setSelected(e.target.checked ? s.visible.map((t) => t.id) : [])}
            />
            Chọn tất cả kết quả ({s.visible.length})
          </label>
          <button
            className="btn primary"
            disabled={!s.selected.length}
            onClick={() => s.show({ type: "bulk" })}
          >
            Cập nhật · {s.selected.length} việc đã chọn
          </button>
          <button className="btn" onClick={() => s.setSelected([])}>
            Bỏ chọn
          </button>
        </div>
      )}
      {grid && (
        <div className="links fullTools">
          <button className="btn" onClick={() => s.setBrief(!s.brief)}>
            {s.brief ? "Ẩn cột yêu cầu" : "Cột yêu cầu"}
          </button>
          <button
            className="btn"
            onClick={() => {
              if (!s.open.length) s.fold([]);
              s.setOpen(s.open.length ? [] : s.visible.map((t) => t.id));
            }}
          >
            {s.open.length ? "Ẩn chi tiết" : "Hiện chi tiết"}
          </button>
          <button
            className={cn("btn", s.wrap && "on")}
            onClick={() => {
              s.setBrief(true);
              s.setWrap(!s.wrap);
            }}
          >
            {s.wrap ? "Thu gọn yêu cầu" : "Hiện đủ yêu cầu"}
          </button>
        </div>
      )}
      <div className="footnav">
        <small className="muted">
          {s.visible.length}/{sheet.tasks.length} việc
        </small>
        {(s.filtered || f.sort !== "group") && (
          <button className="textlink" onClick={s.clear}>
            Xóa lọc
          </button>
        )}
        <span className="grow" />
        {mode !== "kanban" && (
          <>
            <select aria-label="Đi đến mục" value="" onChange={(e) => s.jump(e.target.value)}>
              <option value="">Đi đến mục</option>
              {teams.map((d) => (
                <optgroup key={d} label={departments[d]}>
                  {sheet.sections
                    .filter((g) => g.department === d)
                    .map((g) => (
                      <option key={g.id} value={g.id}>
                        {s.path(g.id)}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            <button className="btn" onClick={() => s.fold(allClosed ? [] : s.keys)}>
              {allClosed ? <ChevronsUpDown /> : <ChevronsDownUp />}
              {allClosed ? "Mở tất cả" : "Thu tất cả"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

type BoardProps = {
  initial: Sheet;
  choices: Choice[];
  sample?: Sheet;
  onSampleChange?: (sheet: Sheet) => void;
  createTask?: ReactNode;
  notificationBell?: ReactNode;
  editEvent?: ReactNode;
  viewerId?: string | null;
};
export function EventBoard({
  initial,
  choices,
  sample,
  onSampleChange,
  createTask,
  notificationBell,
  editEvent,
  viewerId,
}: BoardProps) {
  const s = useSheet(initial, sample, onSampleChange);
  const router = useRouter();
  const { event, tasks, members } = s.sheet;
  const profile = members.find((m) => m.id === s.profile);
  const avatar = (
    <button className="navuser flex" onClick={() => s.show({ type: "person" })}>
      <span className="ava">
        {profile
          ? profile.name
              .split(" ")
              .map((x) => x[0])
              .slice(0, 2)
              .join("")
          : "?"}
      </span>
      <div>
        <b>{profile?.name || "Chọn góc nhìn"}</b>
        <div className="soft small">
          {profile?.role === "event_lead"
            ? "Ban chủ nhiệm"
            : profile?.role === "dept_lead"
              ? "Trưởng ban"
              : "Xem theo thành viên"}
        </div>
      </div>
    </button>
  );
  const bell = notificationBell ?? (
    <button
      className={cn(
        "icon plain",
        tasks.some((t) => (s.demo ? pendingNotice(t, s.profile, tasks) : t.needs_review)) && "bell",
      )}
      aria-label={s.demo ? "Thông báo của tôi" : "Thông báo cần rà soát"}
      onClick={() => s.show({ type: "bell" })}
    >
      <Bell />
    </button>
  );
  return (
    <Navbar
      extra="boardPage"
      current={event}
      choices={choices}
      menu={<Menu s={s} />}
      notificationBell={bell}
      demo={s.demo}
      profile={avatar}
    >
      <div className="head28 row">
        <div>
          <div className="flex wrap">
            <h1>{event.title}</h1>
            <Badge status={event.status} />
            {editEvent ?? (
              <button
                className="icon plain"
                aria-label="Đổi giờ sự kiện"
                onClick={() => s.show({ type: "time" })}
              >
                <PencilLine />
              </button>
            )}
          </div>
          <Meta event={event} date />
        </div>
        <div className="progress headrating">
          <Summary p={progressOf(tasks)} />
        </div>
      </div>
      <div className="main-tabs">
        <button
          className="active"
          onClick={() => {
            s.clear();
            s.switchMode("work");
          }}
        >
          <Table2 />
          Mastersheet
        </button>
        <button onClick={() => s.show({ type: "overview" })}>
          <Expand />
          Xem nhanh
        </button>
        <button onClick={() => router.push(`/events/${event.id}/progress`)}>
          <ListChecks />
          Tiến độ
        </button>
        <span className="grow" />
        <ToggleMenu />
      </div>
      {!s.demo && !s.dirty && (
        <p className="hint" style={{ marginBottom: 10 }}>
          Dữ liệu Supabase · Mở chi tiết thẻ để cập nhật. Thao tác thử trên bảng chỉ tạo bản nháp.
        </p>
      )}
      {s.dirty && (
        <div className="local row">
          Bản nháp trên máy · Chưa ghi vào Supabase
          <button className="linkBtn" onClick={() => s.show({ type: "reset" })}>
            Bỏ bản nháp
          </button>
        </div>
      )}
      <Controls s={s} createTask={createTask} />
      {!tasks.length && <p className="note">Sự kiện chưa có công việc. Các thẻ mới sẽ được nhóm theo ban.</p>}
      {!s.visible.length && s.filtered ? (
        <Empty clear={s.clear}>Không có công việc phù hợp</Empty>
      ) : (
        <TaskScroll className="sheetWindow" label="Danh sách công việc" key={s.mode}>
          {s.mode === "kanban" ? <Kanban s={s} /> : <SheetTree s={s} />}
        </TaskScroll>
      )}
      <div className="foot flex">
        {s.demo
          ? "Dữ liệu mẫu · Lưu trong thẻ trình duyệt này"
          : "Dữ liệu Supabase · Chỉ lưu thay đổi đã được máy chủ xác nhận trong chi tiết thẻ."}
        {s.demo && (
          <button className="textlink" onClick={() => s.show({ type: "reset" })}>
            Đặt lại mẫu
          </button>
        )}
      </div>
      {s.taskId && !s.panel && <TaskDetailDrawer s={s} key={s.taskId} viewerId={viewerId} />}
      {s.panel && <Editor key={s.panel.type + (s.panel.id || "")} s={s} panel={s.panel} />}
      {s.message && (
        <div className="toast" role="status">
          {s.message}
        </div>
      )}
    </Navbar>
  );
}
