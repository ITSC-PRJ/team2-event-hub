import { TaskScroll } from "@/components/task-scroll";
import { Fragment, useState, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  CodeXml,
  FileText,
  FolderOpen,
  Hourglass,
  Maximize2,
  Megaphone,
  Minimize2,
  Pencil,
  Plus,
  Share2,
  SlidersHorizontal,
  UserRound,
  UserRoundCheck,
  Waypoints,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { complete, deadline, departments, progressOf, taskLabel } from "@/lib/event-view";
import { assign, dayOf, sectionLead, teams, type Work } from "@/lib/mastersheet";
import { Bar, Modal } from "@/components/sheet-ui";
import { toggle, type Sort, type SheetUI } from "@/components/use-sheet";

type Props = { s: SheetUI; t: Work };
function Badge({ t }: { t: Work }) {
  const color = {
    approved: "green",
    todo: "gray",
    in_progress: "blue",
    in_review: "gold",
    changes_requested: "red",
    blocked: "red",
  }[t.status];
  return <span className={"status " + (t.needs_review ? "gold" : color)}>{taskLabel(t)}</span>;
}
function Avatar({ t }: { t: Work }) {
  return (
    <span
      className={
        "ava " + (t.assignee_id ? ["blue", "green", "gold", "lilac"][t.owner.charCodeAt(0) % 4] : "gray")
      }
    >
      {t.assignee_id ? (
        t.owner
          .split(" ")
          .map((x) => x[0])
          .slice(-2)
          .join("")
      ) : (
        <UserRound />
      )}
    </span>
  );
}
function Owner({ s, t }: Props) {
  return (
    <div className="personbox">
      <Avatar t={t} />
      <select
        className="gridinput"
        aria-label={"Phụ trách " + t.title}
        value={t.assignee_id || ""}
        onChange={(e) => s.change(t.id, assign(t, e.target.value, s.sheet.members))}
      >
        <option value="">Chưa giao</option>
        {s.sheet.members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function Details({ s, t, drawer = false }: Props & { drawer?: boolean }) {
  const reverse = s.sheet.tasks.filter((r) => r.depends_on?.includes(t.id));
  function link(id: string) {
    const r = s.byId.get(id);
    return r ? (
      <button key={id} className={cn("textlink", !complete(r) && "amber")} onClick={() => s.detail(id)}>
        {complete(r) ? <CircleCheck /> : <Hourglass />}
        {r.title} · {taskLabel(r)}
      </button>
    ) : (
      <p key={id}>Không tìm thấy đầu vào.</p>
    );
  }
  const poster = t.poster_url?.trim();
  return (
    <div className="inside">
      <div>
        <h4>Yêu cầu & checklist</h4>
        <p>{t.description || "Chưa có ghi chú."}</p>
        {t.checklist.map((c, i) => (
          <label key={i}>
            <input
              type="checkbox"
              checked={c.done}
              onChange={() =>
                s.change(t.id, {
                  checklist: t.checklist.map((x, j) => (j === i ? { ...x, done: !x.done } : x)),
                })
              }
            />
            {c.label}
          </label>
        ))}
        {t.blocker_note && <p className="danger">{t.blocker_note}</p>}
        <button className="btn" onClick={() => s.show({ type: "edit", id: t.id })}>
          <Pencil />
          Sửa việc
        </button>
      </div>
      <div>
        <h4>Điều kiện & bàn giao</h4>
        {t.depends_on?.length ? t.depends_on.map(link) : <p>Không cần chờ việc khác.</p>}
        {reverse.length > 0 && (
          <>
            <p>Việc dùng kết quả này</p>
            {reverse.map((r) => link(r.id))}
          </>
        )}
        {t.needs_review && <p className="stamp">{t.change || "Cần kiểm tra lại thông tin sự kiện."}</p>}
        {t.used_fields.length > 0 && (
          <p className="muted">
            Dùng thông tin ·{" "}
            {t.used_fields
              .map(
                (k) =>
                  ({
                    start_time: "Giờ bắt đầu",
                    event_date: "Ngày",
                    location: "Địa điểm",
                    speaker: "Diễn giả",
                  })[k],
              )
              .join(", ")}
          </p>
        )}
      </div>
      <div>
        <h4>Bản nộp & trao đổi</h4>
        {t.caption_text && <p>{t.caption_text}</p>}
        {poster &&
          (/^https?:\/\//i.test(poster) ? (
            <a className="textlink" href={poster} target="_blank" rel="noreferrer">
              Mở poster <ArrowUpRight />
            </a>
          ) : (
            <p>Liên kết poster không hợp lệ.</p>
          ))}
        {t.review_note && <p>Góp ý · {t.review_note}</p>}
        <p className="muted">{t.history?.at(-1) || "Chưa có lần duyệt nào."}</p>
        {t.comments?.map((c, i) => (
          <p key={i}>{c}</p>
        ))}
        <div className="links">
          <button className="btn" onClick={() => s.show({ type: "comment", id: t.id })}>
            Trao đổi
          </button>
          {!drawer && (
            <button className="btn tint" onClick={() => s.detail(t.id)}>
              Chi tiết <ArrowUpRight />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Workflow({ s, t }: Props) {
  function set(patch: Partial<Work>, message: string) {
    s.change(t.id, { ...patch, history: [...(t.history ?? []), message] });
    s.detail();
    s.tell(message);
  }
  const submit = (
    <button className="btn primary" onClick={() => s.show({ type: "submit", id: t.id })}>
      Nộp bản mới
    </button>
  );
  if (t.needs_review)
    return (
      <div className="links">
        <button
          className="btn"
          onClick={() => set({ needs_review: false }, "Đã rà soát, thông tin vẫn đúng")}
        >
          Xác nhận vẫn đúng
        </button>
        {t.requires_approval && submit}
      </div>
    );
  if (s.waiting(t).length)
    return (
      <p className="note warm">
        Chưa đủ điều kiện ·{" "}
        {s
          .waiting(t)
          .map((id) => s.byId.get(id)?.title || "Thiếu đầu vào")
          .join(", ")}
      </p>
    );
  if (complete(t)) return <div className="mini green">Đã hoàn tất</div>;
  if (t.status === "in_review")
    return (
      <div className="links">
        <button className="btn" onClick={() => s.show({ type: "revise", id: t.id })}>
          Trả sửa
        </button>
        <button
          className="btn primary"
          onClick={() =>
            set(
              { status: "approved", review_note: null },
              "Đã duyệt bản nộp" + (t.version ? " V" + t.version : ""),
            )
          }
        >
          <Check />
          Duyệt bản nộp
        </button>
      </div>
    );
  return (
    <div className="links">
      {t.status !== "in_progress" && (
        <button
          className="btn"
          onClick={() => set({ status: "in_progress", blocker_note: null }, "Đang thực hiện")}
        >
          {t.status === "blocked" ? "Đã gỡ vướng" : "Bắt đầu làm"}
        </button>
      )}
      {t.status !== "blocked" && (
        <button className="btn" onClick={() => s.show({ type: "block", id: t.id })}>
          Cần hỗ trợ
        </button>
      )}
      {t.requires_approval ? (
        submit
      ) : (
        <button
          className="btn primary"
          onClick={() => set({ status: "approved", blocker_note: null }, "Đã hoàn thành")}
        >
          Hoàn thành
        </button>
      )}
    </div>
  );
}
export function TaskDrawer({ s }: { s: SheetUI }) {
  const t = s.byId.get(s.taskId!);
  return (
    <Modal title="Chi tiết công việc" side close={() => s.detail()}>
      {t ? (
        <>
          <div className="hint">{s.path(t.section)}</div>
          <h2>{t.title}</h2>
          <Badge t={t} />
          <div className="panelinfo row">
            <span className="flex">
              <Avatar t={t} />
              {t.owner}
            </span>
            Hạn {deadline(t.due_at)}
          </div>
          <p className="hint">
            {s.demo ? "Thao tác trên dữ liệu mẫu" : "Thao tác thử trong bản nháp, chưa ghi vào Supabase."}
          </p>
          <Workflow s={s} t={t} />
          <div className="divider">
            <Details s={s} t={t} drawer />
          </div>
          <h3>Lịch sử</h3>
          {t.history?.length
            ? t.history.map((x, i) => (
                <p className="notice" key={i}>
                  {x}
                </p>
              ))
            : "Chưa có thay đổi."}
        </>
      ) : (
        <p>Không tìm thấy công việc trong sự kiện này.</p>
      )}
    </Modal>
  );
}

function TaskTitle({ s, t }: Props) {
  const grid = s.mode === "grid",
    expanded = s.open.includes(t.id),
    pending = s.waiting(t);
  return (
    <div className="cell">
      {(grid || s.multi) && (
        <input
          type="checkbox"
          aria-label={"Chọn " + t.title}
          checked={s.selected.includes(t.id)}
          onChange={() => s.setSelected(toggle(s.selected, t.id))}
        />
      )}
      <button
        className={cn("icon", expanded ? "tint" : "plain")}
        aria-label={(expanded ? "Thu gọn " : "Mở tại dòng ") + t.title}
        aria-expanded={expanded}
        onClick={() => s.setOpen(toggle(s.open, t.id))}
      >
        {expanded ? <ChevronUp /> : grid ? <ChevronRight /> : <ChevronDown />}
      </button>
      <div className="rowTitle">
        <button
          className={cn("lefttitle", grid && !s.wrap && "cutText")}
          title={t.title}
          onClick={() => s.detail(t.id)}
        >
          {t.title}
        </button>
        {pending.length > 0 && (
          <div className="subtext amber">
            Chờ {pending.map((id) => s.byId.get(id)?.title || "đầu vào").join(", ")}
          </div>
        )}
        {s.notes && t.description && <div className="subtext">{t.description}</div>}
      </div>
      {grid && (
        <button
          className="editTitle"
          aria-label={"Sửa " + t.title}
          onClick={() => s.show({ type: "edit", id: t.id })}
        >
          <Pencil />
        </button>
      )}
    </div>
  );
}
function Due({ s, t }: Props) {
  return (
    <button
      className={cn("actionlink duecell", s.due(t) === 1 && "late")}
      title={deadline(t.due_at)}
      onClick={() => s.show({ type: "date", id: t.id })}
    >
      <CalendarDays />
      <time dateTime={t.due_at}>{dayOf(t.due_at).split("-").reverse().slice(0, 2).join("/")}</time>
    </button>
  );
}
function Action({ s, t }: Props) {
  const n = s.waiting(t).length;
  const warning = t.needs_review
    ? "Cần rà soát"
    : t.status === "blocked"
      ? "Cần hỗ trợ"
      : t.status === "changes_requested"
        ? "Xem góp ý"
        : n
          ? "Chờ " + n + " việc"
          : s.due(t) === 1
            ? "Quá hạn"
            : "";
  if (warning)
    return (
      <button
        className={cn("textlink", s.due(t) === 1 ? "danger" : "amber")}
        onClick={() => (n ? s.setOpen(toggle(s.open, t.id)) : s.detail(t.id))}
      >
        {n ? <Hourglass /> : <AlertCircle />}
        {warning}
      </button>
    );
  if (s.mode === "grid") return <span className="muted">—</span>;
  return (
    <button className="textlink" onClick={() => s.detail(t.id)}>
      {t.status === "in_review" ? <FileText /> : <ArrowUpRight />}
      {t.status === "in_review"
        ? "Xem để duyệt"
        : complete(t)
          ? "Mở kết quả"
          : t.depends_on?.length
            ? "Đủ đầu vào"
            : !t.assignee_id
              ? "Giao việc"
              : "Cập nhật"}
    </button>
  );
}
const widths = {
  title: 212,
  brief: 215,
  owner: 137,
  day: 78,
  status: 109,
  checks: 93,
  needs: 83,
  result: 74,
  action: 128,
};
type Column = keyof typeof widths;
function Table({
  s,
  items,
  id,
  onOverflow,
}: {
  s: SheetUI;
  items: Work[];
  id: string;
  onOverflow: (overflow: boolean) => void;
}) {
  const scrollProps = { label: s.path(id), onOverflow };
  const tall = s.tall.includes(id);
  const grid = s.mode === "grid",
    brief = grid && s.brief;
  const keys = (Object.keys(widths) as Column[]).filter((k) => k !== "brief" || brief);
  if (grid && s.list)
    return (
      <TaskScroll {...scrollProps} className={cn("listRows groupWindow", tall && "tall")}>
        {items.map((t) => (
          <Fragment key={t.id}>
            <div className="listRow">
              <TaskTitle s={s} t={t} />
              <span className="flex">
                <Avatar t={t} />
                {t.owner}
              </span>
              <Due s={s} t={t} />
              <Badge t={t} />
            </div>
            {brief && <p className="muted">{t.description}</p>}
            {s.open.includes(t.id) && <Details t={t} s={s} />}
          </Fragment>
        ))}
      </TaskScroll>
    );
  function head(k: Sort, name: string) {
    const kind =
      k === "owner" ? "userFilter" : k === "status" ? "statusFilter" : k === "day" ? "dueFilter" : null;
    const active =
      k === "owner" ? s.filters.owners.length : k === "status" ? s.filters.states.length : s.filters.due;
    return !grid ? (
      name
    ) : (
      <div className="sortHead">
        <button onClick={() => s.order(k)}>
          {name}
          {s.filters.sort === k ? (s.filters.desc ? " ↓" : " ↑") : ""}
        </button>
        {kind && (
          <button
            className={active ? "filtered" : ""}
            aria-label={"Lọc cột " + name}
            onClick={() => s.show({ type: kind })}
          >
            <SlidersHorizontal />
          </button>
        )}
      </div>
    );
  }
  const labels = {
    title: head("title", grid ? "Tên công việc" : "Công việc"),
    brief: "Yêu cầu / ghi chú",
    owner: head("owner", "Phụ trách"),
    day: head("day", grid ? "Hạn chót" : "Hạn"),
    status: head("status", "Trạng thái"),
    checks: "Checklist",
    needs: "Điều kiện",
    result: "Bản nộp",
    action: grid ? "Cảnh báo" : "Cảnh báo & xử lý",
  };
  const sizes = grid
    ? {
        title: brief ? 190 : 260,
        brief: 123,
        owner: brief ? 105 : 142,
        day: 86,
        status: 108,
        checks: 82,
        needs: 74,
        result: 66,
        action: 100,
      }
    : widths;
  const sum = keys.reduce((total, k) => total + sizes[k], 0);
  return (
    <TaskScroll {...scrollProps} className={cn("tablebox groupWindow", tall && "tall")}>
      <table className={brief ? "hasBrief" : ""}>
        <colgroup>
          {keys.map((k) => (
            <col key={k} style={{ width: (sizes[k] / sum) * 100 + "%" }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {keys.map((k) => (
              <th key={k}>{labels[k]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((t) => {
            const count = t.checklist.length,
              ticked = t.checklist.filter((i) => i.done).length,
              n = t.depends_on?.length ?? 0,
              waiting = s.waiting(t).length;
            const expand = () => s.setOpen(toggle(s.open, t.id));
            const columns: Record<Column, ReactNode> = {
              title: <TaskTitle s={s} t={t} />,
              brief: (
                <span className={!s.wrap ? "cutText" : ""} title={t.description || ""}>
                  {t.description || "—"}
                </span>
              ),
              owner: <Owner s={s} t={t} />,
              day: <Due s={s} t={t} />,
              status: (
                <button onClick={() => s.detail(t.id)}>
                  <Badge t={t} />
                </button>
              ),
              checks: count ? (
                <button className="progtiny" onClick={expand}>
                  <Bar pct={(ticked / count) * 100} />
                  {ticked}/{count}
                </button>
              ) : null,
              needs: n ? (
                <button className={cn("textlink", waiting ? "amber" : "ready")} onClick={expand}>
                  <Waypoints />
                  {n - waiting}/{n}
                </button>
              ) : null,
              result:
                t.caption_text || t.poster_url ? (
                  <button className="textlink" onClick={() => s.detail(t.id)}>
                    <FileText />
                    {t.version ? "V" + t.version : "Xem"}
                  </button>
                ) : null,
              action: <Action s={s} t={t} />,
            };
            return (
              <Fragment key={t.id}>
                <tr className={s.selected.includes(t.id) ? "marked" : ""}>
                  {keys.map((k) => (
                    <td
                      key={k}
                      className={k === "title" ? "titleCell" : ""}
                      data-col={k}
                      data-empty={columns[k] ? undefined : "1"}
                    >
                      {columns[k] ?? <span className="muted">—</span>}
                    </td>
                  ))}
                </tr>
                {s.open.includes(t.id) && (
                  <tr className="expanded">
                    <td colSpan={keys.length}>
                      <Details s={s} t={t} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </TaskScroll>
  );
}

function Branch({ s, id }: { s: SheetUI; id: string }) {
  const [overflow, setOverflow] = useState(false);
  const g = s.sheet.sections.find((x) => x.id === id),
    dept = g?.department ?? (id as (typeof teams)[number]);
  const name = g?.name ?? departments[dept],
    lead = sectionLead(s.sheet, id);
  const children = s.sheet.sections.filter((x) => x.parent === id);
  const all = s.sheet.tasks.filter((t) => s.belongs(t, id)),
    items = s.visible.filter((t) => t.section === id);
  if ((s.filters.team && s.filters.team !== dept) || (s.filtered && !s.visible.some((t) => s.belongs(t, id))))
    return null;
  const p = progressOf(all),
    closed = s.folded.includes(id),
    Icon = g ? FolderOpen : { event: CalendarDays, media: Megaphone, tech: CodeXml }[dept];
  const grid = s.mode === "grid",
    tall = s.tall.includes(id);
  return (
    <section
      id={"group-" + id}
      aria-label={!g ? name : undefined}
      className={g ? "section-wrap" : "tree " + dept}
    >
      <div className={cn("heading", g ? "part" : "root")}>
        <button className="legend" aria-expanded={!closed} onClick={() => s.fold(toggle(s.folded, id))}>
          {closed ? <ChevronRight /> : <ChevronDown />}
          <Icon />
          {name}
          {!g && <small className="tag-num">{children.length} mục</small>}
        </button>
        {!closed && items.length > 0 && (overflow || tall) && (
          <button
            className="textlink resizeGroup"
            aria-label={(tall ? "Thu ngắn " : "Mở rộng ") + name}
            aria-pressed={tall}
            onClick={() => s.setTall(toggle(s.tall, id))}
          >
            {tall ? <Minimize2 /> : <Maximize2 />}
            <span>{tall ? "Thu ngắn" : "Mở rộng"}</span>
          </button>
        )}
        {g ? (
          <button className="btn" onClick={() => s.show({ type: "lead", id })}>
            <UserRoundCheck />
            Lead · {lead?.name || "Chưa giao"}
          </button>
        ) : (
          <Bar pct={p.percent} />
        )}
        {grid && g && (
          <button
            className="icon plain"
            title="Chia sẻ liên kết mục"
            aria-label={"Chia sẻ " + name}
            onClick={() => s.show({ type: "share", id })}
          >
            <Share2 />
          </button>
        )}
        <span className="measure">
          {p.done}/{p.total} xong
        </span>
        <button
          className="icon plain"
          aria-label={"Thêm vào " + name}
          onClick={() => s.show({ type: "add", id })}
        >
          <Plus />
        </button>
      </div>
      {!closed && (
        <>
          {items.length > 0 ? (
            <Table items={items} s={s} id={id} onOverflow={setOverflow} />
          ) : (
            !children.length && (
              <div className="emptyBan">
                <button className="textlink" onClick={() => s.show({ type: "edit", id })}>
                  <Plus />
                  Thêm công việc
                </button>
              </div>
            )
          )}
          {children.map((x) => (
            <Branch key={x.id} id={x.id} s={s} />
          ))}
        </>
      )}
    </section>
  );
}
export function SheetTree({ s }: { s: SheetUI }) {
  return (
    <div className={s.mode === "grid" ? "gridMode" : ""}>
      {teams.map((id) => (
        <Branch key={id} s={s} id={id} />
      ))}
    </div>
  );
}

export function Kanban({ s }: { s: SheetUI }) {
  return (
    <div className="kan">
      {["Chưa làm", "Đang làm", "Chờ duyệt", "Đã xong"].map((label, i) => {
        const tasks = s.visible.filter(
          (t) =>
            (complete(t)
              ? 3
              : t.needs_review
                ? 1
                : t.status === "in_review"
                  ? 2
                  : t.status === "todo"
                    ? 0
                    : 1) === i,
        );
        return (
          <section className="lane" key={label}>
            <div className="row">
              <b>{label}</b>
              <span>{tasks.length}</span>
            </div>
            {tasks.map((t) => (
              <button key={t.id} className="card28" onClick={() => s.detail(t.id)}>
                <span className="muted small">{s.path(t.section)}</span>
                <b>{t.title}</b>
                {s.notes && t.description}
                <Badge t={t} />
                {s.waiting(t).length > 0 && <span className="stamp">Chờ {s.waiting(t).length} việc</span>}
                <div className="row">
                  <span className="flex">
                    <Avatar t={t} />
                    {t.owner}
                  </span>
                  <small className={s.due(t) === 1 ? "danger" : ""}>{deadline(t.due_at)}</small>
                </div>
                {t.checklist.length > 0 && (
                  <small className="muted">
                    Checklist · {t.checklist.filter((x) => x.done).length}/{t.checklist.length}
                  </small>
                )}
              </button>
            ))}
            {!tasks.length && <p className="muted">Chưa có việc</p>}
          </section>
        );
      })}
    </div>
  );
}
