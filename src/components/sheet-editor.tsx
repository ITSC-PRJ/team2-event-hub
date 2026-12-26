import { useState, type ReactNode } from "react";
import { departments, normalize, progressOf, taskLabel } from "@/lib/event-view";
import {
  assign,
  canUseInput,
  dayOf,
  localDue,
  phases,
  teams,
  type Panel,
  type Work,
} from "@/lib/mastersheet";
import { Modal, Summary } from "@/components/sheet-ui";
import { ColumnFilter } from "@/components/sheet-filters";
import type { SheetUI } from "@/components/use-sheet";

function uid() {
  return crypto.randomUUID();
}
function make(
  s: SheetUI,
  section: string,
  title: string,
  day: string,
  owner: string,
  description: string,
): Work {
  const work: Work = {
    id: uid(),
    title,
    section,
    department: s.sheet.sections.find((g) => g.id === section)!.department,
    owner: "Chưa giao",
    assignee_id: null,
    description,
    due_at: localDue(day),
    status: "todo",
    needs_review: false,
    requires_approval: false,
    depends_on: [],
    checklist: [],
    used_fields: [],
    blocker_note: null,
    review_note: null,
    poster_url: null,
    caption_text: null,
  };
  return assign(work, owner, s.sheet.members);
}

type Props = { s: SheetUI; panel: Panel };
export function Editor({ s, panel }: Props) {
  const { id, type } = panel;
  const { sheet } = s;
  const { event, members, sections, tasks } = sheet;
  const close = () => s.show(undefined);
  const t = id ? s.byId.get(id) : undefined;
  const g = sections.find((x) => x.id === id);
  const [error, fail] = useState("");
  const [paste, setPaste] = useState("");
  const [preview, setPreview] = useState<FormData>();
  const [group, pick] = useState(
    t?.section ??
      g?.id ??
      sections.find(
        (x) =>
          (!s.filters.team || x.department === s.filters.team) &&
          (!s.filters.phase || String(x.phase) === s.filters.phase),
      )?.id ??
      sections[0].id,
  );
  const [parent, setParent] = useState(id || s.filters.team || teams[0]);
  const notice = (
    <p className="note">
      {s.demo
        ? "Dữ liệu mẫu · Thay đổi chỉ ở phiên này."
        : "Bản nháp cục bộ · Các thay đổi chỉ để thử trên trang này. Không ghi vào Supabase hoặc gửi thông báo."}
    </p>
  );
  const people = members.map((m) => (
    <option key={m.id} value={m.id}>
      {m.name}
    </option>
  ));
  const paths = sections.map((x) => (
    <option value={x.id} key={x.id}>
      {s.path(x.id)}
    </option>
  ));
  const target = (
    <label>
      Đầu mục
      <select className="field" name="section" value={group} onChange={(e) => pick(e.target.value)}>
        {paths}
      </select>
    </label>
  );
  function dialog(title: string, children: ReactNode, side = false) {
    return (
      <Modal title={title} close={close} side={side}>
        {children}
      </Modal>
    );
  }
  function form(
    title: string,
    fields: ReactNode,
    apply: (data: FormData) => void,
    save = "Lưu",
    disabled = false,
    inform = true,
  ) {
    return dialog(
      title,
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fail("");
          apply(new FormData(e.currentTarget));
        }}
      >
        {inform && notice}
        {fields}
        {error && (
          <p className="formError" role="alert">
            {error}
          </p>
        )}
        <div className="row divider">
          <button type="button" className="btn" onClick={close}>
            Hủy
          </button>
          <button className="btn primary" disabled={disabled}>
            {save}
          </button>
        </div>
      </form>,
    );
  }
  if (["userFilter", "statusFilter", "dueFilter"].includes(type)) return <ColumnFilter s={s} kind={type} />;
  if (type === "reset")
    return form(
      "Bỏ bản nháp",
      "Khôi phục dữ liệu ban đầu của sự kiện này?",
      s.resetDraft,
      "Bỏ bản nháp",
      false,
      false,
    );
  if (type === "save")
    return form(
      "Lưu bộ lọc",
      <>
        <label>
          Tên bộ lọc
          <input className="field" name="name" required maxLength={50} />
        </label>
        <p className="hint">Lưu bộ lọc và cách sắp xếp trên thiết bị này, trừ từ khóa tìm kiếm.</p>
      </>,
      (f) => {
        const name = String(f.get("name")).trim();
        if (!name || s.saved.some((v) => normalize(v.name) === normalize(name)))
          return fail("Nhập tên mới, không trùng bộ lọc đã có.");
        s.save([...s.saved, { name, filter: { ...s.filters, query: "" } }]);
        close();
      },
      "Lưu bộ lọc",
      false,
      false,
    );

  if (type === "progress")
    return dialog(
      "Tiến độ theo ban",
      <>
        {teams.map((d) => (
          <div key={d}>
            <h3>{departments[d]}</h3>
            <Summary p={progressOf(tasks.filter((x) => x.department === d))} />
            <button className="textlink" onClick={() => s.jump(d)}>
              Xem công việc
            </button>
          </div>
        ))}
        <p className="note">Việc đã duyệt nhưng cần rà soát sẽ được tính lại sau khi xác nhận.</p>
      </>,
    );
  if (type === "overview" || type === "bell") {
    const list = type === "bell" ? tasks.filter((x) => x.needs_review) : s.visible;
    return dialog(
      type === "bell" ? "Việc cần rà soát" : "Xem nhanh · " + list.length + " việc",
      list.length
        ? list.map((x) => (
            <button key={x.id} className="option" onClick={() => s.detail(x.id)}>
              <div>
                <b>{x.title}</b>
                <p className="hint">
                  {x.owner} · {taskLabel(x)} · {x.change || s.path(x.section)}
                </p>
              </div>
            </button>
          ))
        : "Không có việc phù hợp.",
      true,
    );
  }
  if (type === "person")
    return dialog(
      "Xem theo thành viên",
      <>
        <p className="hint">
          Chọn góc nhìn cho “Đến lượt tôi”. Thao tác này không đổi tài khoản hay quyền truy cập.
        </p>
        {members.map((m) => (
          <button
            className="option"
            key={m.id}
            onClick={() => {
              s.setProfile(m.id);
              s.clear();
              s.filter({ quick: "mine" });
              close();
            }}
          >
            {m.name}
          </button>
        ))}
        {!members.length && <p>Chưa có thành viên.</p>}
      </>,
    );
  if (type === "leads")
    return dialog(
      "Phân quyền đầu mục",
      <>
        {notice}
        <p>Chọn một đầu mục để giao Lead. Mục con kế thừa Lead trừ khi được giao riêng.</p>
        {sections.map((x) => (
          <button className="option" key={x.id} onClick={() => s.show({ type: "lead", id: x.id })}>
            {s.path(x.id)} · {members.find((m) => m.id === x.lead)?.name || "Kế thừa"}
          </button>
        ))}
      </>,
    );
  if (type === "lead" && g)
    return form(
      "Giao Lead",
      <label>
        {s.path(g.id)}
        <select name="lead" className="field" defaultValue={g.lead}>
          <option value="">Theo mục cha / ban</option>
          {people}
        </select>
      </label>,
      (f) => {
        s.update({
          ...sheet,
          sections: sections.map((x) => (x === g ? { ...x, lead: String(f.get("lead")) } : x)),
        });
        close();
      },
    );
  if (type === "share" && g) {
    const url = new URL(window.location.href);
    url.hash = "group-" + g.id;
    return dialog(
      "Chia sẻ đầu mục",
      g.id.length > 30 ? (
        <p>Đầu mục mới chỉ có trong bản nháp.</p>
      ) : (
        <>
          <p>Đường dẫn mở mục gốc, không chia sẻ quyền hay thay đổi cục bộ.</p>
          <input className="field" value={url.href} readOnly onFocus={(e) => e.target.select()} />
          <button
            className="btn primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url.href);
                close();
                s.tell("Đã sao chép");
              } catch {
                fail("Chọn đường dẫn để sao chép thủ công.");
              }
            }}
          >
            Sao chép
          </button>
          {error}
        </>
      ),
    );
  }
  if (type === "add")
    return dialog(
      "Thêm vào " + (g?.name ?? departments[id as keyof typeof departments]),
      <>
        {(g ? [g] : sections.filter((x) => x.parent === id)).map((x) => (
          <button key={x.id} className="option" onClick={() => s.show({ type: "edit", id: x.id })}>
            Tạo việc · {x.name}
          </button>
        ))}
        <button className="option" onClick={() => s.show({ type: "section", id })}>
          {g ? "Tạo mục con" : "Tạo đầu mục"}
        </button>
      </>,
    );
  if (type === "section") {
    const root = sections.find((x) => x.id === parent);
    return form(
      "Tạo đầu mục",
      <>
        <label>
          Tên đầu mục
          <input name="title" className="field" required maxLength={70} />
        </label>
        <label>
          Nằm trong
          <select className="field" value={parent} onChange={(e) => setParent(e.target.value)}>
            {teams.map((d) => (
              <option key={d} value={d}>
                {departments[d]}
              </option>
            ))}
            {paths}
          </select>
        </label>
        {!root && (
          <label>
            Giai đoạn
            <select className="field" name="phase">
              {phases.map((p, i) => (
                <option key={i} value={i}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Lead
          <select name="lead" className="field">
            <option value="">Kế thừa</option>
            {people}
          </select>
        </label>
      </>,
      (f) => {
        const name = String(f.get("title")).trim();
        if (!name) return fail("Nhập tên đầu mục.");
        const next = {
          id: uid(),
          parent,
          name,
          phase: root?.phase ?? Number(f.get("phase")),
          department: root?.department ?? (parent as (typeof teams)[number]),
          lead: String(f.get("lead")),
        };
        const groups = [...sections, next];
        s.update({ ...sheet, sections: groups });
        s.jump(next.id, groups);
      },
      "Tạo mục",
    );
  }
  if (type === "edit")
    return form(
      t ? "Sửa công việc" : "Tạo công việc",
      <>
        <label>
          Tên công việc
          <input className="field" name="title" defaultValue={t?.title} required />
        </label>
        {target}
        <label>
          Phụ trách
          <select name="owner" className="field" defaultValue={t?.assignee_id || ""}>
            <option value="">Chưa giao</option>
            {people}
          </select>
        </label>
        <label>
          Hạn chót
          <input
            className="field"
            name="day"
            type="date"
            defaultValue={t ? dayOf(t.due_at) : event.event_date}
            required
          />
        </label>
        <label>
          Yêu cầu
          <textarea className="field" name="brief" defaultValue={t?.description || ""} />
        </label>
        <label>
          Checklist
          <textarea
            className="field"
            name="list"
            defaultValue={t?.checklist.map((c) => c.label).join("\n")}
            placeholder="Mỗi dòng một bước"
          />
        </label>
        <label className="inlinecheck">
          <input type="checkbox" name="review" defaultChecked={t?.requires_approval} />
          Yêu cầu duyệt
        </label>
        <label className="inlinecheck">
          <input type="checkbox" name="time" defaultChecked={t?.used_fields.includes("start_time")} />
          Sử dụng giờ bắt đầu
        </label>
        <details>
          <summary>Chọn điều kiện đầu vào</summary>
          {tasks
            .filter((r) => !t || canUseInput(tasks, t.id, r.id))
            .map((r) => (
              <label key={r.id} className="inlinecheck">
                <input
                  type="checkbox"
                  name="dep"
                  value={r.id}
                  defaultChecked={t?.depends_on?.includes(r.id)}
                />
                {r.title}
              </label>
            ))}
        </details>
      </>,
      (f) => {
        const value = (k: string) => String(f.get(k)).trim();
        if (!value("title")) return fail("Nhập tên công việc.");
        const fields = make(s, group, value("title"), value("day"), value("owner"), value("brief"));
        const next: Work = {
          ...fields,
          ...t,
          section: group,
          title: fields.title,
          description: fields.description,
          department: fields.department,
          owner: fields.owner,
          assignee_id: fields.assignee_id,
          due_at: localDue(value("day"), t?.due_at),
          requires_approval: f.has("review"),
          depends_on: f.getAll("dep").map(String),
          used_fields: [...(t?.used_fields.filter((k) => k !== "start_time") ?? [])],
          checklist: value("list")
            .split("\n")
            .map((v) => v.trim())
            .filter(Boolean)
            .map((label) => ({
              id: uid(),
              label,
              done: !!t?.checklist.some((c) => c.label === label && c.done),
            })),
        };
        if (f.has("time")) next.used_fields.push("start_time");
        s.update({ ...sheet, tasks: t ? tasks.map((x) => (x === t ? next : x)) : [...tasks, next] });
        if (!t || t.section !== group) s.jump(group);
        else close();
      },
    );
  if (type === "date" && t)
    return form(
      "Đổi hạn",
      <label>
        {t.title}
        <input className="field" name="day" type="date" defaultValue={dayOf(t.due_at)} required />
      </label>,
      (f) => {
        s.change(t.id, { due_at: localDue(String(f.get("day")), t.due_at) });
        close();
      },
    );
  if (type === "import") {
    const rows = paste
      .trimEnd()
      .split(/\r?\n/)
      .filter((line) => line.trim())
      .map((line) => {
        const [title, name = "", date = "", brief = ""] = line.split("\t").map((x) => x.trim());
        const matches = members.filter((m) => normalize(m.name) === normalize(name));
        const [d, m, y] = date.split("/"),
          day = date ? [y, m?.padStart(2, "0"), d?.padStart(2, "0")].join("-") : event.event_date;
        const valid =
          (!date || /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(date)) &&
          /^\d{4}-\d\d-\d\d$/.test(day) &&
          Number.isFinite(Date.parse(day)) &&
          new Date(day).toISOString().slice(0, 10) === day;
        const reason =
          line.split("\t").length > 4
            ? "Chỉ hỗ trợ tối đa 4 cột"
            : !title
              ? "Thiếu tên việc"
              : name && matches.length !== 1
                ? "Kiểm tra tên người phụ trách"
                : !valid
                  ? "Ngày không hợp lệ"
                  : "";
        return { title, member: matches[0]?.id || "", day, brief, reason };
      });
    return form(
      "Dán từ Sheets",
      <>
        {target}
        <p className="hint">
          Tên việc → Họ tên → DD/MM/YYYY → Yêu cầu. Dán tối đa 4 cột, bỏ tiêu đề. Mặc định hạn 17h ngày sự
          kiện.
        </p>
        <textarea
          className="field"
          aria-label="Dữ liệu Sheets"
          rows={5}
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
        />
        {rows.map((row, i) => (
          <p key={i} className={row.reason ? "danger" : "ready"}>
            {row.title} · {row.reason || "Hợp lệ"}
          </p>
        ))}
      </>,
      () => {
        const items = rows.map((row) => ({
          ...make(s, group, row.title, row.day, row.member, row.brief),
          due_at: row.day + "T17:00:00+07:00",
        }));
        s.update({ ...sheet, tasks: [...tasks, ...items] });
        s.jump(group);
        s.tell("Đã thêm " + items.length + " việc");
      },
      "Nhập " + rows.length + " việc",
      !rows.length || rows.some((x) => x.reason),
    );
  }
  if (type === "bulk") {
    const items = s.visible.filter((t) => s.selected.includes(t.id));
    const update = (item: Work, f: FormData) => {
      const target = sections.find((x) => x.id === f.get("target"));
      const value = f.get("owner") === "keep" ? item : assign(item, String(f.get("owner")), members);
      return {
        ...value,
        due_at: f.get("day") ? localDue(String(f.get("day")), item.due_at) : item.due_at,
        section: target?.id ?? item.section,
        department: target?.department ?? item.department,
      };
    };
    if (preview)
      return form(
        "Xác nhận thay đổi",
        items.map((item) => {
          const result = update(item, preview);
          return (
            <div key={item.id} className="notice">
              <b>{item.title}</b>
              <p>
                {item.owner} → {result.owner} · {dayOf(item.due_at)} → {dayOf(result.due_at)}
              </p>
              <small>{s.path(result.section)}</small>
            </div>
          );
        }),
        () => {
          s.update({
            ...sheet,
            tasks: tasks.map((item) => (items.includes(item) ? update(item, preview) : item)),
          });
          s.setSelected([]);
          s.setMulti(false);
          close();
        },
        "Áp dụng",
      );
    return form(
      "Cập nhật " + items.length + " việc",
      <>
        <label>
          Giao cho
          <select className="field" name="owner">
            <option value="keep">Giữ nguyên</option>
            <option value="">Chưa giao</option>
            {people}
          </select>
        </label>
        <label>
          Đổi hạn
          <input className="field" type="date" name="day" />
        </label>
        <label>
          Chuyển đến
          <select className="field" name="target">
            <option value="">Giữ nguyên</option>
            {paths}
          </select>
        </label>
      </>,
      (f) => {
        if (f.get("owner") === "keep" && !f.get("day") && !f.get("target"))
          return fail("Chọn ít nhất một thay đổi.");
        setPreview(f);
      },
      "Xem trước",
    );
  }
  if (type === "time") {
    const affected = tasks.filter((x) => x.used_fields.includes("start_time"));
    const hour = String(preview?.get("time"));
    return form(
      "Đổi giờ sự kiện",
      <>
        <label>
          Giờ bắt đầu mới
          <input
            className="field"
            name="time"
            type="time"
            defaultValue={event.start_time}
            required
            onChange={() => setPreview(undefined)}
          />
        </label>
        {preview && (
          <div className="note">
            {event.start_time} → {hour} · {affected.length} việc cần rà soát
            {affected.map((x) => (
              <p key={x.id}>
                {x.title} · {x.owner}
              </p>
            ))}
          </div>
        )}
      </>,
      (f) => {
        if (f.get("time") === event.start_time) return fail("Chọn giờ khác giờ hiện tại.");
        if (!preview || f.get("time") !== hour) return setPreview(f);
        s.update({
          ...sheet,
          event: { ...event, start_time: hour },
          tasks: tasks.map((x) =>
            affected.includes(x) ? { ...x, needs_review: true, change: event.start_time + " → " + hour } : x,
          ),
        });
        s.clear();
        s.filter({ quick: "recheck" });
        close();
      },
      preview ? "Áp dụng thử" : "Xem trước",
    );
  }
  if (!t) return null;
  const title =
    type === "submit"
      ? "Gửi bản nộp"
      : type === "revise"
        ? "Trả sửa"
        : type === "block"
          ? "Cần hỗ trợ"
          : "Trao đổi";
  return form(
    title,
    <>
      <label>
        {t.title}
        <textarea
          className="field"
          name="body"
          rows={4}
          placeholder={type === "submit" ? "Nội dung hoặc kết quả" : "Nhập nội dung"}
          required
        />
      </label>
      {type === "submit" && (
        <label>
          Liên kết poster
          <input className="field" type="url" name="poster" defaultValue={t.poster_url || ""} />
        </label>
      )}
    </>,
    (f) => {
      const value = String(f.get("body")).trim();
      if (!value) return fail("Nhập nội dung.");
      const history = t.history ?? [];
      if (type === "comment")
        s.change(t.id, {
          comments: [
            ...(t.comments ?? []),
            (members.find((m) => m.id === s.profile)?.name || "Bạn") + " · " + value,
          ],
        });
      if (type === "block")
        s.change(t.id, {
          status: "blocked",
          blocker_note: value,
          history: [...history, "Cần hỗ trợ · " + value],
        });
      if (type === "revise")
        s.change(t.id, {
          status: "changes_requested",
          review_note: value,
          history: [...history, "Trả sửa · " + value],
        });
      if (type === "submit") {
        const version = (t.version || 0) + 1,
          poster = String(f.get("poster") || "");
        if (poster && !/^https?:\/\//i.test(poster)) return fail("Dùng đường dẫn http hoặc https.");
        s.change(t.id, {
          status: "in_review",
          needs_review: false,
          version,
          caption_text: value,
          poster_url: poster || null,
          history: [...history, "V" + version + " · " + value],
        });
      }
      s.detail(t.id);
    },
    "Xác nhận",
  );
}
