import { useEffect, useRef, useState } from "react";
import { publication } from "@/lib/task-handoff";
import { isPostReady } from "@/types/database";
import { AtSign, Hash, Reply, Send, MessageCircle, CheckCheck } from "lucide-react";
import type { Sheet, Work } from "@/lib/mastersheet";
import { complete, normalize, type TaskComment } from "@/lib/event-view";

import { stamp } from "./task-composer";

type Props = {
  sheet: Sheet;
  task: Work;
  actor: string;
  update: (patch: Partial<Work>, text: string) => void;
};
type CommentDraft = { body: string; parent?: string; editing?: string };
function readComment(key: string): CommentDraft {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (typeof draft?.body === "string") return draft;
  } catch {}
  return { body: "" };
}
export function Discussion({
  sheet,
  task,
  actor,
  actorId,
  update,
  open,
}: Props & { actorId: string; open: (id: string) => void }) {
  const key = ["eventflow:discussion:demo", sheet.event.id, task.id, actorId].join(":");
  const [initial] = useState(() => (actorId ? readComment(key) : ({ body: "" } as CommentDraft)));
  const [body, setBody] = useState(initial.body);
  const [parent, reply] = useState(initial.parent);
  const [editing, edit] = useState(initial.editing);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!actorId) return;
    try {
      if (body || parent || editing) sessionStorage.setItem(key, JSON.stringify({ body, parent, editing }));
      else sessionStorage.removeItem(key);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [body, parent, editing, key, actorId]);
  const input = useRef<HTMLTextAreaElement>(null);
  const comments = task.discussion ?? [];
  const choices = [
    ...sheet.members.map((m) => ({ token: "@" + m.name, id: m.id })),
    ...sheet.tasks.filter((t) => t.id !== task.id).map((t) => ({ token: "#" + t.title, id: t.id })),
  ];
  const match = body.match(/(?:^|\s)([@#][^@#\n]*)$/);
  const options = match
    ? choices
        .filter(
          (c) =>
            c.token.startsWith(match[1][0]) &&
            c.token !== match[1] &&
            normalize(c.token.slice(1)).includes(normalize(match[1].slice(1))),
        )
        .slice(0, 8)
    : [];
  function insert(token: string) {
    setBody((match ? body.slice(0, -match[1].length) : body) + token + " ");
    input.current?.focus();
  }
  function cancel() {
    setBody("");
    reply(undefined);
    edit(undefined);
  }
  function send() {
    if (!body.trim() || !actor) return;
    const tags = choices.filter((c) => body.includes(c.token));
    const entry: TaskComment = {
      id: editing ?? crypto.randomUUID(),
      author: actor,
      body: body.trim(),
      at: new Date().toISOString(),
      parent,
      edited: !!editing,
      mentions: tags.filter((c) => c.token[0] === "@").map((c) => c.id),
      links: tags.filter((c) => c.token[0] === "#").map((c) => c.id),
    };
    update(
      {
        discussion: editing
          ? comments.map((c) => (c.id === editing && c.author === actor ? entry : c))
          : [...comments, entry],
      },
      editing ? "Đã sửa bình luận" : parent ? "Đã trả lời bình luận" : "Đã bình luận",
    );
    cancel();
  }
  return (
    <>
      {task.comments?.map((c, i) => (
        <p className="copyBlock" key={i}>
          {c}
        </p>
      ))}
      {!comments.length && !task.comments?.length && (
        <div className="feedback">
          <MessageCircle /> <strong>Chưa có trao đổi</strong>
          <p>Nhắc một thành viên hoặc liên kết công việc để mọi người cùng theo dõi.</p>
        </div>
      )}
      {comments.map((c) => {
        const original = comments.find((p) => p.id === c.parent);
        return (
          <article key={c.id} className="copyBlock thread7">
            <div className="sectionTitle">
              <strong>{c.author}</strong>
              <small>
                {stamp(c.at)} {c.edited ? "· đã sửa" : ""}
              </small>
            </div>
            {original && (
              <blockquote>
                {original.author} · {original.body}
              </blockquote>
            )}
            <p>{c.body}</p>
            <div className="tokens7">
              {c.mentions.map((id) => (
                <span key={id}>@{sheet.members.find((m) => m.id === id)?.name}</span>
              ))}
              {c.links.map((id) => (
                <button key={id} onClick={() => open(id)}>
                  #{sheet.tasks.find((t) => t.id === id)?.title ?? "Việc liên quan"}
                </button>
              ))}
            </div>
            {actor && (
              <div className="links">
                <button
                  className="textlink"
                  onClick={() => {
                    cancel();
                    reply(c.id);
                    input.current?.focus();
                  }}
                >
                  <Reply /> Trả lời
                </button>
                {actor === c.author && (
                  <button
                    className="textlink"
                    onClick={() => {
                      setBody(c.body);
                      edit(c.id);
                      reply(c.parent);
                      input.current?.focus();
                    }}
                  >
                    Chỉnh sửa
                  </button>
                )}
              </div>
            )}
          </article>
        );
      })}
      {actor ? (
        <div className="submission">
          {(parent || editing) && (
            <div className="sectionTitle">
              <b>{editing ? "Sửa bình luận" : "Trả lời " + comments.find((c) => c.id === parent)?.author}</b>
              <button className="textlink" onClick={cancel}>
                Hủy
              </button>
            </div>
          )}
          <textarea
            ref={input}
            className="field"
            aria-label="Bình luận"
            placeholder="Dùng @ để nhắc tên, # để liên kết việc…"
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          {failed ? (
            <small className="danger">Không lưu được nháp trong tab này.</small>
          ) : (
            body && <small className="hint">Đã lưu nháp cho {actor} trong tab này</small>
          )}
          {match && (
            <div className="mention7">
              {options.length ? (
                options.map((c) => (
                  <button key={c.token + c.id} onClick={() => insert(c.token)}>
                    {c.token}
                  </button>
                ))
              ) : (
                <small>Không có gợi ý phù hợp.</small>
              )}
            </div>
          )}
          <div className="sectionTitle">
            <div className="links">
              {["@", "#"].map((symbol) => (
                <button
                  className="textlink"
                  key={symbol}
                  onClick={() => {
                    setBody(body.trimEnd() + (body.trimEnd() ? " " : "") + symbol);
                    input.current?.focus();
                  }}
                >
                  {symbol === "@" ? (
                    <>
                      <AtSign />
                      Nhắc tên
                    </>
                  ) : (
                    <>
                      <Hash />
                      Liên kết
                    </>
                  )}
                </button>
              ))}
            </div>
            <button className="btn primary" disabled={!body.trim()} onClick={send}>
              <Send />
              {editing ? "Lưu" : "Gửi"}
            </button>
          </div>
        </div>
      ) : (
        <p className="hint">Trao đổi nâng cao hiện có trong bản mẫu.</p>
      )}
    </>
  );
}

export function Delivery({
  sheet,
  task,
  actor,
  actorId,
  update,
  canSend,
  valid,
}: Props & { actorId: string; canSend: boolean; valid: boolean }) {
  const delivery = task.delivery;
  const targets = sheet.tasks.filter((x) => x.depends_on?.includes(task.id));
  const [target, pick] = useState(
    delivery ? (delivery.target ?? "") : targets.length === 1 ? targets[0].id : "",
  );
  const [person, choose] = useState(delivery?.to ?? "");
  const receiver = targets.find((x) => x.id === target)?.assignee_id;
  const to = target ? (receiver ?? "") : person;
  const name = (id: string) => sheet.members.find((m) => m.id === id)?.name;
  if (!delivery && !canSend) return null;
  return (
    <section className="copyBlock submission">
      <div className="sectionTitle">
        <strong>Bàn giao kết quả</strong>
        <CheckCheck />
      </div>
      {delivery && (
        <>
          <p>
            {delivery.from} → {name(delivery.to) ?? "Chờ phân công"} · {stamp(delivery.sent)}
            {delivery.target && (
              <small>Theo việc · {sheet.tasks.find((x) => x.id === delivery.target)?.title}</small>
            )}
          </p>
          {!valid || !complete(task) || delivery.version !== (task.version ?? 0) ? (
            <small className="amber">Kết quả cần kiểm tra lại trước khi sử dụng.</small>
          ) : delivery.accepted ? (
            <span className="ready">Đã nhận · {stamp(delivery.accepted)}</span>
          ) : actorId && actorId === delivery.to && actorId !== task.assignee_id ? (
            <button
              className="btn primary"
              onClick={() =>
                update({ delivery: { ...delivery, accepted: new Date().toISOString() } }, "Đã nhận bàn giao")
              }
            >
              Xác nhận đã nhận
            </button>
          ) : (
            <span className="amber">Chờ người nhận xác nhận</span>
          )}
        </>
      )}
      {canSend && (!delivery || !delivery.accepted) && (
        <>
          <label>
            Bàn giao theo
            <select className="field" value={target} onChange={(e) => pick(e.target.value)}>
              <option value="">Chỉ định người nhận</option>
              {targets.map((x) => (
                <option key={x.id} value={x.id}>
                  Theo việc · {x.title}
                </option>
              ))}
            </select>
          </label>
          {target ? (
            <p className="hint">
              {!to || to === task.assignee_id
                ? "Cần giao việc tiếp nhận cho thành viên khác."
                : "Người nhận hiện tại · " +
                  name(to) +
                  ". Khi đổi phân công, yêu cầu chưa nhận sẽ chuyển theo."}
            </p>
          ) : (
            <label>
              Người nhận
              <select className="field" value={person} onChange={(e) => choose(e.target.value)}>
                <option value="">Chọn người nhận</option>
                {sheet.members
                  .filter((m) => m.id !== task.assignee_id)
                  .map((m) => (
                    <option value={m.id} key={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <button
            className="btn tint"
            disabled={
              !to || to === task.assignee_id || (to === delivery?.to && target === (delivery?.target ?? ""))
            }
            onClick={() =>
              update(
                {
                  delivery: {
                    to,
                    target: target || undefined,
                    from: actor,
                    version: task.version ?? 0,
                    sent: new Date().toISOString(),
                  },
                },
                "Bàn giao cho " + name(to),
              )
            }
          >
            {delivery ? "Đổi người nhận" : "Gửi bàn giao"}
          </button>
        </>
      )}
    </section>
  );
}
export function pendingNotice(t: Work, profile: string, tasks: Work[]) {
  if (t.needs_review) return "Cần rà soát";
  if (t.status === "blocked" && t.assignee_id === profile && t.support?.response)
    return "Đã có phản hồi hỗ trợ";
  if (
    t.status === "blocked" &&
    t.support &&
    (t.support.helper || "Gia Hội") === profile &&
    !t.support.response
  )
    return "Bạn được nhờ hỗ trợ";
  if (t.delivery?.to === profile && !t.delivery.accepted && complete(t)) return "Chờ bạn nhận bàn giao";
  if (t.discussion?.some((c) => c.mentions.includes(profile))) return "Bạn được nhắc trong trao đổi";
  if (t.assignee_id === profile && t.status === "changes_requested") return "Lead đã yêu cầu chỉnh sửa";
  if (
    t.assignee_id === profile &&
    t.result_kind === "publication" &&
    !complete(t) &&
    publication(t, tasks, "demo", isPostReady).publishable
  )
    return "Bài đăng sẵn sàng";
  if (t.status === "in_review" && profile === "Gia Hội") return "Có bản nộp chờ duyệt";

  return "";
}
