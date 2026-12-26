import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Bookmark, X } from "lucide-react";
import { normalize, taskLabels, complete } from "@/lib/event-view";
import { Find, Modal } from "@/components/sheet-ui";
import {
  deadlines,
  quickLabels,
  sorts,
  toggle,
  type Quick,
  type Sort,
  type SheetUI,
} from "@/components/use-sheet";

export function Filters({ s, stage }: { s: SheetUI; stage: ReactNode }) {
  const f = s.filters;
  return (
    <section className="lvFilters" aria-label="Bộ lọc và sắp xếp">
      <div className="links">
        {stage}
        <button className="btn" onClick={() => s.show({ type: "userFilter" })}>
          Phụ trách {f.owners.length || ""}
        </button>
        <button className="btn" onClick={() => s.show({ type: "statusFilter" })}>
          Trạng thái {f.states.length || ""}
        </button>
        <button className="btn" onClick={() => s.show({ type: "dueFilter" })}>
          {f.due ? deadlines[f.due] : "Hạn chót"}
        </button>
        <select
          aria-label="Tình hình công việc"
          value={f.quick}
          onChange={(e) =>
            e.target.value === "mine" && !s.profile
              ? s.show({ type: "person" })
              : s.filter({ quick: e.target.value as Quick })
          }
        >
          {Object.entries(quickLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {k === "all" ? "Tình hình" : v}
            </option>
          ))}
        </select>
        <select
          aria-label="Sắp xếp trong mục"
          value={f.sort}
          onChange={(e) => s.filter({ sort: e.target.value as Sort, desc: false })}
        >
          {Object.entries(sorts).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button
          className="icon"
          disabled={f.sort === "group"}
          aria-label={f.desc ? "Sắp xếp tăng dần" : "Sắp xếp giảm dần"}
          onClick={() => s.filter({ desc: !f.desc })}
        >
          {f.desc ? <ArrowDown /> : <ArrowUp />}
        </button>
      </div>
      <div className="links">
        <button className="btn" onClick={() => s.show({ type: "save" })}>
          <Bookmark />
          Lưu bộ lọc
        </button>
        {s.saved.map((item) => (
          <div key={item.name} className="saveChip">
            <button onClick={() => s.filter({ ...item.filter, query: "" })}>{item.name}</button>
            <button
              aria-label={"Xóa bộ lọc " + item.name}
              onClick={() => {
                if (confirm("Xóa bộ lọc “" + item.name + "”?")) s.save(s.saved.filter((v) => v !== item));
              }}
            >
              <X />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ColumnFilter({ s, kind }: { s: SheetUI; kind: string }) {
  const user = kind === "userFilter";
  const [query, search] = useState("");
  const [picked, set] = useState(user ? s.filters.owners : s.filters.states);
  const close = () => s.show(undefined);
  if (kind === "dueFilter")
    return (
      <Modal title="Lọc theo hạn chót" close={close}>
        {deadlines.map((title, i) => (
          <button
            className="option"
            key={title}
            onClick={() => {
              s.filter({ due: i });
              close();
            }}
          >
            {s.filters.due === i ? "✓ " : ""}
            {i === 2 ? "Sắp đến hạn trong 48 giờ" : title}
          </button>
        ))}
      </Modal>
    );
  const options = user
    ? [["none", "Chưa giao"], ...s.sheet.members.map((m) => [m.id, m.name])]
    : Object.entries(taskLabels);
  return (
    <Modal title={user ? "Lọc theo người phụ trách" : "Lọc theo trạng thái"} close={close}>
      <Find label="Tìm trong danh sách…" value={query} change={search} />
      <div className="picker">
        {options
          .filter(([, name]) => normalize(name).includes(normalize(query)))
          .map(([id, label]) => (
            <label className="inlinecheck" key={id}>
              <input type="checkbox" checked={picked.includes(id)} onChange={() => set(toggle(picked, id))} />
              {label}
              {user && (
                <small className="muted">
                  {s.sheet.tasks.filter((t) => (t.assignee_id || "none") === id && !complete(t)).length} việc
                  mở
                </small>
              )}
            </label>
          ))}
      </div>
      <div className="row">
        <button className="btn" onClick={() => set([])}>
          Bỏ chọn
        </button>
        <button
          className="btn primary"
          onClick={() => {
            s.filter(user ? { owners: picked } : { states: picked });
            close();
          }}
        >
          Áp dụng · {picked.length || "Tất cả"}
        </button>
      </div>
    </Modal>
  );
}
