"use client";

import { Composer, Differences, Versions, Poster, useTaskDraft, stamp } from "./task-composer";
import { Discussion, Delivery } from "./task-discussion";
import { TaskImpactPanel } from "./task-impact-panel";
import { useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  Check,
  CircleCheck,
  Clock3,
  MessagesSquare,
  FileText,
  Flag,
  History,
  ListChecks,
  Send,
  Undo2,
  UserRound,
} from "lucide-react";
import { Modal } from "@/components/sheet-ui";
import { Button } from "@/components/ui/button";
import type { SheetUI } from "@/components/use-sheet";
import { deadline, taskLabel, taskStatus, complete } from "@/lib/event-view";
import {
  kinds,
  kindOf,
  handoffPatch,
  publication,
  taskAccess,
  patchTask,
  reviewLog,
  type HandoffAction,
} from "@/lib/task-handoff";
import type { Work } from "@/lib/mastersheet";
import "./task-detail-drawer.css";

type Props = { s: SheetUI; viewerId?: string | null };
const colors = {
  approved: "green",
  changes_requested: "red",
  todo: "gray",
  in_review: "gold",
  in_progress: "blue",
  blocked: "red",
};
const actions = {
  check: "Đã cập nhật checklist",
  start: "Đang thực hiện",
  submit: "Đã gửi duyệt",
  approve: "Đã duyệt bản nộp",
  revise: "Đã trả sửa",
  finish: "Đã hoàn thành",
  block: "Đã báo vướng",
  confirm: "Đã rà soát, thông tin vẫn đúng",
};

export function TaskDetailDrawer({ s, viewerId }: Props) {
  const t = s.byId.get(s.taskId!);
  const roleKey = ["eventflow:role:demo", s.sheet.event.id, t?.id].join(":");
  const [choice, choose] = useState(() => {
    if (s.demo)
      try {
        const saved = sessionStorage.getItem(roleKey);
        if (saved === "Lead" || saved === "Người làm") return saved;
      } catch {}
    return t?.status === "in_review" && !t.needs_review ? "Lead" : "Người làm";
  });
  function selectRole(value: string) {
    choose(value);
    if (s.demo && (value === "Lead" || value === "Người làm"))
      try {
        sessionStorage.setItem(roleKey, value);
      } catch {}
  }
  if (!t)
    return (
      <Modal title="Chi tiết công việc" side close={() => s.detail()}>
        <p>Không tìm thấy công việc trong sự kiện này.</p>
      </Modal>
    );
  return (
    <TaskForm
      key={[t.id, t.version, t.assignee_id, t.result_kind, t.result_revision].join(":")}
      role={choice}
      setRole={selectRole}
      s={s}
      t={t}
      viewerId={viewerId}
    />
  );
}

function TaskForm({
  s,
  t,
  viewerId,
  role,
  setRole,
}: Props & { t: Work; role: string; setRole: (value: string) => void }) {
  const { members, tasks, event } = s.sheet;

  const kind = kindOf(t);
  const bundle = kind === "publication";
  const draft = useTaskDraft(t, event, s.demo ? "demo" : (viewerId ?? "guest"));
  const asLead = role === "Lead";
  const [category, setCategory] = useState("Thiếu thông tin");
  const [helper, setHelper] = useState("");
  const [response, setResponse] = useState("");
  const person = (id?: string) => members.find((m) => m.id === id)?.name;
  const roles = [
    "Người làm",
    "Lead",
    ...(t.delivery?.to ? ["Người nhận"] : []),
    ...(t.support?.helper ? ["Người hỗ trợ"] : []),
  ];
  const [note, setNote] = useState("");
  const [block, setBlock] = useState("");
  const [report, setReport] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const [message, tell] = useState("");

  const [tab, setTab] = useState(
    s.pane && ["work", "submit", "history", "discussion"].includes(s.pane)
      ? s.pane
      : t.status === "blocked" || t.requires_approval === false
        ? "work"
        : "submit",
  );
  const member = members.find((m) => m.id === viewerId);
  // Demo roles intentionally stay separate from the live, verified Supabase identity.
  const access = s.demo
    ? { owner: role === "Người làm" && !!t.assignee_id, reviewer: asLead }
    : taskAccess(t, member);
  const paused = s.dirty || (!s.demo && t.needs_review);
  const owner = !paused && access.owner;
  const review = !paused && access.reviewer && t.status === "in_review" && !t.needs_review;
  const editable = owner && (t.needs_review || !["in_review", "approved"].includes(t.status));
  const result = publication(t, tasks, event.id);
  const { waiting, publishable, reasons } = result;
  const consumers = tasks.filter((item) => item.depends_on?.includes(t.id));
  const submitted = t.status === "in_review" || t.status === "approved" || t.status === "changes_requested";
  const version = t.version || (s.demo && submitted && t.requires_approval !== false ? 1 : 0);
  const count = t.checklist.filter((item) => item.done).length;
  const history = t.history ?? [];
  const blocked = t.status === "blocked";
  const hasLinks = !!t.depends_on?.length;
  const needsApproval = t.requires_approval !== false;

  const canSubmit = editable && !blocked && needsApproval && !bundle;
  const canFinish = editable && !blocked && !needsApproval && !t.needs_review;
  const showReadiness =
    bundle ||
    kind === "combined" ||
    (t.department === "media" && !!t.caption_text && !!t.poster_url && !t.result_kind);
  const versions = t.submissions ?? [];
  const last = versions.at(-1)?.retired ? undefined : versions.at(-1);
  const available = complete(t) && waiting.length === 0 && (!showReadiness || publishable);
  const status = taskStatus(t);

  const activeRole = s.demo
    ? asLead
      ? t.assignee_id === "Gia Hội"
        ? "Lead sự kiện"
        : "Gia Hội"
      : role === "Người nhận"
        ? person(t.delivery?.to)
        : role === "Người hỗ trợ"
          ? person(t.support?.helper)
          : t.assignee_id
            ? t.owner
            : undefined
    : member?.name;
  const actorId = !s.demo
    ? ""
    : role === "Người nhận"
      ? (t.delivery?.to ?? "")
      : role === "Người hỗ trợ"
        ? (t.support?.helper ?? "")
        : asLead
          ? (members.find((m) => m.role === "event_lead" && m.id !== t.assignee_id)?.id ?? "demo-lead")
          : (t.assignee_id ?? "");
  const unsaved = (draft.failed && canSubmit) || !!note || (report && !!block) || !!response;
  function update(patch: Partial<Work>, text: string) {
    if (!s.demo || !activeRole) return;
    s.commitTask({
      ...t,
      ...patch,
      history: [...history, [stamp(new Date().toISOString()), activeRole, text].join(" · ")],
    });
    fail("");
    tell(text);
  }
  function leave(target?: string) {
    if (!busy && (!unsaved || window.confirm("Bỏ nội dung chưa gửi?"))) s.detail(target);
  }
  async function save(action: HandoffAction) {
    if (busy || paused) return;
    fail("");
    tell("");
    setBusy(true);
    try {
      if (action.type === "finish" && bundle && !publishable)
        throw new Error(reasons.join(" · ") || "Cần hoàn tất đầu vào trước.");
      if (action.type === "submit" && /\{\{event\./.test(action.caption))
        throw new Error("Kiểm tra biến sự kiện chưa có dữ liệu.");
      const patch = handoffPatch(t, action, access, waiting.length > 0);
      let next: Work;
      if (s.demo) {
        const v = action.type === "submit" ? version + 1 : version;

        const now = new Date().toISOString();
        const revising = action.type === "revise" || action.type === "approve";
        const extra =
          action.type === "block"
            ? [category, person(helper)].filter(Boolean).join(" · ")
            : action.type === "check"
              ? t.checklist[action.index].label
              : "";
        const entry = [
          stamp(now),
          extra,
          ["submit", "approve", "revise"].includes(action.type) ? "V" + v : "",
          activeRole,
          actions[action.type],
          patch.review_note ?? patch.blocker_note,
        ]
          .filter(Boolean)
          .join(" · ");
        next = {
          ...t,
          ...patch,

          version: v,
          delivery: action.type === "submit" ? undefined : t.delivery,
          support:
            action.type === "block" ? { category, helper } : action.type === "start" ? undefined : t.support,
          submissions:
            action.type === "submit"
              ? [
                  ...versions,
                  {
                    version: v,
                    caption: patch.caption_text,
                    template: draft.content.caption,
                    poster: patch.poster_url,
                    author: activeRole,
                    sent: now,
                    decision: "in_review",
                  },
                ]
              : revising
                ? versions.map((item) =>
                    item.version !== v
                      ? item
                      : {
                          ...item,
                          reviewer: activeRole,
                          decided: now,
                          decision: action.type === "approve" ? "approved" : "changes_requested",
                          feedback: patch.review_note,
                        },
                  )
                : versions,
          history: [...history, entry],
        };
      } else {
        const row = await patchTask(t.id, event.id, patch);
        next = {
          ...t,
          ...row,
          ...reviewLog(row),
          owner:
            members.find((m) => m.id === row.assignee_id)?.name ??
            (row.assignee_id ? "Đã giao" : "Chưa giao"),
        };
      }
      s.commitTask(next);
      if (action.type !== "check") {
        setReport(false);
        setBlock("");
        setNote("");

        if (action.type === "submit") {
          if (s.demo) setRole("Người làm");
          draft.reset();
          setTab("submit");
        }
        if (action.type === "block") setTab("work");
        if (action.type === "start" && needsApproval) setTab("submit");
      }
      tell(actions[action.type]);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Không thể lưu thay đổi. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }
  function related(id: string) {
    const input = s.byId.get(id);
    if (!input)
      return (
        <p className="danger" key={id}>
          Không tìm thấy thẻ đầu vào.
        </p>
      );
    return (
      <button key={id} className="handoff-link" disabled={busy} onClick={() => leave(id)}>
        {complete(input) ? <CircleCheck className="ready" /> : <Clock3 className="amber" />}
        <span>
          {input.title}
          <small>
            {input.owner} · {taskLabel(input)}
          </small>
        </span>
        <ArrowUpRight />
      </button>
    );
  }

  const step = t.needs_review
    ? "Kiểm tra thông tin thay đổi trước khi sử dụng kết quả."
    : blocked
      ? "Xem phản hồi hỗ trợ và gỡ vướng để tiếp tục."
      : waiting.length
        ? "Còn chờ " + waiting.length + " đầu vào. Xem các thẻ liên quan bên dưới."
        : t.status === "approved"
          ? t.delivery?.accepted
            ? "Người nhận đã xác nhận bàn giao."
            : t.delivery
              ? "Đang chờ xác nhận bàn giao."
              : s.demo
                ? owner
                  ? "Chọn người nhận để bàn giao kết quả."
                  : "Chuyển sang Người làm để bàn giao kết quả."
                : "Kết quả đã hoàn tất."
          : bundle
            ? publishable
              ? "Kiểm tra nội dung rồi đăng bài và đánh dấu hoàn thành."
              : reasons.join(" · ")
            : review
              ? "Đối chiếu bản nộp với yêu cầu trước khi duyệt."
              : t.status === "in_review"
                ? "Đang chờ Lead phản hồi."
                : t.status === "changes_requested"
                  ? "Chỉnh theo góp ý rồi nộp lại để Lead kiểm tra."
                  : needsApproval
                    ? "Kiểm tra checklist và gửi kết quả để Lead duyệt."
                    : "Hoàn thành checklist và cập nhật kết quả.";
  const tabs = [
    ["work", "Thông tin", ListChecks],
    ["submit", "Bản nộp", FileText],
    ["discussion", "Trao đổi", MessagesSquare],
    ["history", "Lịch sử", History],
  ] as const;
  return (
    <Modal title="Chi tiết công việc" side close={() => leave()} locked={busy}>
      <div className="handoff">
        <div className="crumb">{s.path(t.section)}</div>
        <h2>{t.title}</h2>
        <div className="line">
          <span className={"status " + colors[t.status]}>{status}</span>
          {t.needs_review && <span className="status gold">Cần rà soát</span>}
          <span>
            <UserRound />
            {t.owner}
          </span>
          <span>
            <CalendarDays />
            {deadline(t.due_at)}
          </span>
        </div>
        {s.demo ? (
          <div className="role-switch">
            <span>Thử vai trò</span>

            {roles.map((r) => (
              <button
                key={r}
                aria-pressed={role === r}
                disabled={busy}
                onClick={() => {
                  if (role === r) return;
                  if (unsaved && !confirm("Bỏ nội dung chưa gửi?")) return;
                  setRole(r);
                  setReport(false);
                  setNote("");
                  setResponse("");
                  setBlock("");
                  fail("");
                  tell("");
                  if (r === "Người nhận" || r === "Người hỗ trợ") setTab("work");
                }}
              >
                {r}
              </button>
            ))}
          </div>
        ) : (
          <p className="hint">
            {s.dirty
              ? "Đang xem bản nháp. Bỏ bản nháp trên bảng trước khi cập nhật thẻ thật."
              : !viewerId
                ? "Chỉ xem. Bạn cần đăng nhập và tham gia sự kiện để cập nhật."
                : "Đang xem với tài khoản " + (activeRole ?? "thành viên")}
          </p>
        )}
        <div className="switches" role="group" aria-label="Nội dung thẻ">
          {tabs.map(([key, name, Icon]) => (
            <button
              key={key}
              aria-pressed={tab === key}
              onClick={() => {
                setTab(key);
                const url = new URL(window.location.href);
                url.searchParams.set("pane", key);
                window.history.replaceState(null, "", url.href);
                setReport(false);
                fail("");
                tell("");
              }}
            >
              <Icon />
              {name}
              {key === "discussion" && !!t.discussion?.length && <small>{t.discussion.length}</small>}
            </button>
          ))}
        </div>
        <fieldset disabled={busy}>
          {tab === "discussion" && (
            <Discussion
              key={actorId}
              actorId={actorId}
              sheet={s.sheet}
              task={t}
              actor={s.demo ? (activeRole ?? "") : ""}
              update={update}
              open={leave}
            />
          )}
          {(tab === "submit" || tab === "work") && (
            <>
              {t.needs_review && (
                <div className="note warm">
                  <strong>Cần rà soát thông tin sự kiện</strong>
                  <p>{t.change || "Kiểm tra lại kết quả trước khi bàn giao."}</p>
                  {!s.demo && (
                    <TaskImpactPanel
                      eventId={event.id}
                      task={t}
                      canRespond={!s.dirty && access.owner}
                      onUpdated={(updated) => {
                        s.commitTask({
                          ...t,
                          needs_review: updated.needs_review,
                          impact_response: updated.impact_response,
                          blocker_note: updated.blocker_note,
                          change_version: updated.change_version,
                        });
                      }}
                    />
                  )}
                </div>
              )}
              {!s.demo && !t.needs_review && t.impact_response && (
                <div className="note">
                  <TaskImpactPanel
                    eventId={event.id}
                    task={t}
                    canRespond={false}
                    onUpdated={() => {}}
                  />
                </div>
              )}
              {blocked && (
                <div className="note warm">
                  <strong>Đang vướng</strong>
                  <p>{t.blocker_note || "Chưa có mô tả."}</p>
                </div>
              )}
              {t.review_note && (
                <div className="feedback">
                  <strong>Góp ý của Lead</strong>
                  <p>{t.review_note}</p>
                </div>
              )}

              {showReadiness && !canSubmit && (
                <div className={"readiness " + (publishable ? "done" : "")}>
                  {publishable ? <CircleCheck /> : <AlertCircle />}
                  <div>
                    <b>{publishable ? "Bài đăng sẵn sàng" : "Chưa sẵn sàng đăng"}</b>
                    <p>
                      {publishable
                        ? bundle && !complete(t)
                          ? "Caption và poster đã được duyệt. Kiểm tra bộ ấn phẩm trước khi đăng bài."
                          : "Caption và poster đã được duyệt."
                        : reasons.join(" · ") || "Cần kiểm tra lại nội dung."}
                    </p>
                  </div>
                </div>
              )}
              {tab === "work" && !showReadiness && (
                <div className="step7">
                  <b>Bước tiếp theo</b>
                  <p>{step}</p>
                </div>
              )}
            </>
          )}
          {tab === "submit" && (
            <>
              <div className="sectionTitle">
                <strong>{bundle ? "Bộ ấn phẩm" : kinds[kind]}</strong>
                {!!version && !versions.at(-1)?.retired && <span className="version">V{version}</span>}
              </div>
              {canSubmit ? (
                <Composer task={t} event={event} draft={draft} />
              ) : (
                <>
                  {result.caption && (
                    <div className="copyBlock">
                      <b>{kind === "poster" ? "Ghi chú" : kind === "result" ? "Kết quả" : "Caption"}</b>
                      <p>{result.caption}</p>
                    </div>
                  )}
                  {result.poster && <Poster url={result.poster} />}
                  {!result.poster && !result.caption && <p className="hint">Chưa có bản nộp.</p>}
                  {last && (
                    <small className="hint">
                      {last.author} · {stamp(last.sent)}
                    </small>
                  )}
                  {!versions.at(-2)?.retired && <Differences previous={versions.at(-2)} current={last} />}
                </>
              )}
              {review && (
                <label>
                  Góp ý duyệt bài
                  <textarea
                    className="field"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Nêu phần cần chỉnh khi trả sửa…"
                    rows={3}
                  />
                </label>
              )}
              {t.status === "in_review" && !review && !t.needs_review && (
                <p className="hint">
                  {s.demo
                    ? "Đã gửi. Chọn vai trò Lead để xem và duyệt bản nộp."
                    : "Đang chờ Lead duyệt bản nộp."}
                </p>
              )}
              {t.status === "changes_requested" && s.demo && asLead && (
                <p className="hint">Chọn vai trò Người làm để sửa và nộp lại.</p>
              )}

              {versions.length > 0 && (
                <details className="versions7">
                  <summary>Các lần nộp ({versions.length})</summary>
                  <Versions items={versions} stale={t.needs_review} />
                </details>
              )}
            </>
          )}
          {tab === "work" && (
            <>
              {report && editable && (
                <div className="feedback submission">
                  <label>
                    Loại vướng mắc
                    <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
                      {[
                        "Thiếu thông tin",
                        "Chờ kết quả",
                        "Cần hỗ trợ chuyên môn",
                        "Không kịp hạn",
                        "Khác",
                      ].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Người hỗ trợ
                    <select className="field" value={helper} onChange={(e) => setHelper(e.target.value)}>
                      <option value="">Lead phụ trách</option>
                      {members
                        .filter((m) => m.id !== t.assignee_id)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Mô tả vướng mắc
                    <textarea
                      autoFocus
                      className="field"
                      rows={3}
                      placeholder="Bạn cần hỗ trợ điều gì?"
                      value={block}
                      onChange={(e) => setBlock(e.target.value)}
                    />
                  </label>
                </div>
              )}
              {blocked && t.support && (
                <div className="copyBlock submission">
                  <strong>
                    {t.support.category} · {person(t.support.helper) || "Lead phụ trách"}
                  </strong>
                  {t.support.response && <p>{t.support.response}</p>}
                  {s.demo && (asLead || role === "Người hỗ trợ") && (
                    <>
                      <textarea
                        className="field"
                        placeholder="Phản hồi yêu cầu hỗ trợ…"
                        value={response}
                        onChange={(e) => setResponse(e.target.value)}
                      />
                      <button
                        className="btn tint"
                        disabled={!response.trim()}
                        onClick={() => {
                          update(
                            { support: { ...t.support!, response: activeRole + " · " + response.trim() } },
                            "Đã phản hồi hỗ trợ",
                          );
                          setResponse("");
                        }}
                      >
                        Gửi phản hồi
                      </button>
                    </>
                  )}
                </div>
              )}
              {bundle && (
                <button className="textlink" onClick={() => setTab("submit")}>
                  Xem bộ ấn phẩm <ArrowUpRight />
                </button>
              )}
              {s.demo && (
                <Delivery
                  actorId={actorId}
                  sheet={s.sheet}
                  task={t}
                  actor={activeRole ?? ""}
                  update={update}
                  valid={available}
                  canSend={available && owner}
                />
              )}
              <p className="description">{t.description || "Chưa có mô tả công việc."}</p>
              <div className="sectionTitle">
                <strong>Checklist</strong>
                <b>
                  {count}/{t.checklist.length}
                </b>
              </div>
              {t.checklist.length ? (
                <div className="checklist">
                  {t.checklist.map((item, i) => (
                    <label key={item.id}>
                      <input
                        type="checkbox"
                        checked={item.done}
                        disabled={!editable || t.needs_review}
                        onChange={() => save({ type: "check", index: i })}
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="hint">Chưa có mục kiểm tra.</p>
              )}
              {!hasLinks && <p className="hint">Không cần chờ việc khác.</p>}
              {consumers.length > 0 && (
                <>
                  <strong>Việc dùng kết quả này</strong>
                  {consumers.map((c) => related(c.id))}
                </>
              )}
              {t.used_fields.length > 0 && (
                <p className="hint">
                  Thông tin đang dùng ·{" "}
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
              <div className="links">
                <button
                  className="textlink"
                  onClick={() => {
                    if (!unsaved || confirm("Bỏ nội dung chưa gửi?")) s.show({ type: "edit", id: t.id });
                  }}
                >
                  Sửa việc{!s.demo && " (nháp)"}
                </button>
              </div>
            </>
          )}
          {tab === "history" && (
            <>
              <Versions items={versions} stale={t.needs_review} />
              <strong>Hoạt động</strong>
              {history.length ? (
                <ol>
                  {history
                    .slice()
                    .reverse()
                    .map((entry, i) => (
                      <li key={i}>{entry}</li>
                    ))}
                </ol>
              ) : (
                <p className="hint">Chưa có lịch sử hoạt động.</p>
              )}
            </>
          )}
          {(tab === "submit" || tab === "work") && hasLinks && (
            <div>
              <div className="sectionTitle">
                <strong>Đầu vào bàn giao</strong>
                <span className={waiting.length ? "amber" : "ready"}>
                  {waiting.length ? "Chờ " + waiting.length + " việc" : "Đủ đầu vào"}
                </span>
              </div>
              {t.depends_on?.map(related)}
            </div>
          )}
        </fieldset>
        <div className="handoffActions" aria-busy={busy}>
          {error && (
            <p role="alert" className="danger">
              {error}
            </p>
          )}
          {(busy || message) && (
            <p role="status" className="ready">
              {busy ? "Đang lưu…" : message}
            </p>
          )}
          {s.demo && !t.assignee_id && !asLead && (
            <p className="hint">Giao người phụ trách trên bảng để thực hiện việc này.</p>
          )}

          {(tab === "work" || tab === "submit") && (
            <>
              <fieldset className="buttons" disabled={busy}>
                {canSubmit && tab === "submit" && !report && (
                  <button className="btn" onClick={() => draft.edit(draft.content, true)}>
                    Lưu nháp
                  </button>
                )}
                {review && tab === "submit" && (
                  <>
                    <Button variant="outline" className="btn" onClick={() => save({ type: "revise", note })}>
                      <Undo2 />
                      Trả sửa
                    </Button>
                    <Button className="btn primary" onClick={() => save({ type: "approve", note })}>
                      <Check />
                      Duyệt bản nộp
                    </Button>
                  </>
                )}
                {review && tab === "work" && (
                  <button className="btn primary" onClick={() => setTab("submit")}>
                    Xem để duyệt
                  </button>
                )}
                {editable &&
                  (report ? (
                    <>
                      <button
                        className="btn"
                        onClick={() => {
                          setReport(false);
                          fail("");
                        }}
                      >
                        Hủy
                      </button>
                      <button
                        className="btn primary"
                        onClick={() =>
                          save({
                            type: "block",
                            note: s.demo
                              ? block
                              : block.trim()
                                ? [category, person(helper) || "Lead", block.trim()].join(" · ")
                                : "",
                          })
                        }
                      >
                        Gửi báo vướng
                      </button>
                    </>
                  ) : (
                    <>
                      {t.needs_review ? (
                        <button className="btn" onClick={() => save({ type: "confirm" })}>
                          Xác nhận vẫn đúng
                        </button>
                      ) : blocked ? (
                        <button className="btn primary" onClick={() => save({ type: "start" })}>
                          Đã gỡ vướng
                        </button>
                      ) : (
                        <>
                          <button
                            className="btn"
                            onClick={() => {
                              setReport(true);
                              setTab("work");
                              fail("");
                              tell("");
                            }}
                          >
                            <Flag />
                            Báo vướng
                          </button>
                          {t.status === "todo" && (
                            <button className="btn" onClick={() => save({ type: "start" })}>
                              Bắt đầu làm
                            </button>
                          )}
                        </>
                      )}
                      {canFinish && (
                        <button className="btn primary" onClick={() => save({ type: "finish" })}>
                          <Check />
                          Hoàn thành
                        </button>
                      )}
                      {canSubmit &&
                        (tab === "submit" ? (
                          <button
                            className="btn primary"
                            onClick={() =>
                              save({ type: "submit", caption: draft.rendered, poster: draft.content.poster })
                            }
                          >
                            <Send />
                            {version ? "Nộp lại" : "Gửi duyệt"}
                          </button>
                        ) : (
                          <button className="btn primary" onClick={() => setTab("submit")}>
                            Mở bản nộp
                          </button>
                        ))}
                    </>
                  ))}
              </fieldset>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
