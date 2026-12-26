import { useEffect, useRef, useState } from "react";
import { Eye, PencilLine, Plus, Link2, ExternalLink, ArrowRightLeft } from "lucide-react";
import { captionFields, compareText, kindOf, renderCaption, validPoster } from "@/lib/task-handoff";
import type { Work } from "@/lib/mastersheet";
import type { EventInfo, Submission } from "@/lib/event-view";

export function useTaskDraft(t: Work, event: EventInfo, scope: string) {
  const last = t.caption_text ? t.submissions?.find((item) => item.version === t.version) : undefined;
  const initial = { caption: last?.template ?? t.caption_text ?? "", poster: t.poster_url ?? "" };
  const key = [
    "eventflow:compose",
    scope,
    event.id,
    t.id,
    t.assignee_id,
    t.version ?? 0,
    t.result_revision ?? 0,
  ].join(":");
  const [content, setContent] = useState(initial);
  const [message, setMessage] = useState("");
  const [failed, fail] = useState(false);
  useEffect(() => {
    try {
      const json = sessionStorage.getItem(key);
      if (json && scope !== "guest") {
        const saved = JSON.parse(json);
        if (typeof saved.caption === "string" && typeof saved.poster === "string") {
          setContent(saved);
          setMessage("Đã mở nháp trên máy");
        }
      }
    } catch {
      fail(true);
    }
  }, [key, scope]);
  function edit(value: typeof content, manual = false) {
    setContent(value);
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
      setMessage(
        (manual ? "Đã lưu nháp" : "Tự lưu lúc") +
          " " +
          new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
      );
      fail(false);
    } catch {
      fail(true);
    }
  }
  function reset() {
    try {
      sessionStorage.removeItem(key);
    } catch {
      fail(true);
    }
    setMessage("");
    setContent(initial);
  }
  return { content, rendered: renderCaption(content.caption, event), message, failed, edit, reset };
}

export function Composer({
  task,
  event,
  draft,
  initialPreview = false,
}: {
  task: Work;
  event: EventInfo;
  draft: ReturnType<typeof useTaskDraft>;
  initialPreview?: boolean;
}) {
  const kind = kindOf(task);
  const [preview, setPreview] = useState(initialPreview);
  const field = useRef<HTMLTextAreaElement>(null);
  const { content, edit, rendered, failed, message } = draft;
  const caption = kind === "caption" || kind === "combined";
  const poster = kind === "poster" || kind === "combined";
  function insert(value: string) {
    const start = field.current?.selectionStart ?? content.caption.length,
      end = field.current?.selectionEnd ?? start;
    edit({ ...content, caption: content.caption.slice(0, start) + value + content.caption.slice(end) });
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(start + value.length, start + value.length);
    });
  }
  return (
    <div
      className="submission"
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          edit(content, true);
        }
      }}
    >
      {caption && (
        <div className="sectionTitle">
          <div className="mode7">
            {[false, true].map((view) => (
              <button key={String(view)} aria-pressed={preview === view} onClick={() => setPreview(view)}>
                {view ? <Eye /> : <PencilLine />}
                {view ? "Xem trước" : "Soạn"}
              </button>
            ))}
          </div>
          {!preview && (
            <button
              className="textlink"
              onClick={() =>
                insert(
                  "Hẹn gặp bạn tại {{event.name}}!\n⏰ {{event.start_time}} ngày {{event.event_date}}\n📍 {{event.location}}",
                )
              }
            >
              <Plus />
              Chèn mẫu
            </button>
          )}
        </div>
      )}
      {poster && (
        <label>
          Link poster
          <input
            className="field"
            type="url"
            placeholder="https://… (Drive, Canva, Figma)"
            value={content.poster}
            onChange={(e) => edit({ ...content, poster: e.target.value })}
          />
        </label>
      )}
      {poster && content.poster && <Poster url={content.poster} />}
      {preview && caption ? (
        <section aria-label="Nội dung xem trước" className="copyBlock preview7">
          <b>{event.title}</b>
          <p>{rendered || "Chưa có nội dung để xem trước."}</p>
        </section>
      ) : (
        <>
          {caption && (
            <div className="tokens7">
              <small>Chèn thông tin sự kiện</small>
              {captionFields(event).map(([key, label, value]) => (
                <button
                  key={key}
                  disabled={!value}
                  title={value || "Chưa có thông tin"}
                  onClick={() => insert("{{event." + key + "}}")}
                >
                  + {label}
                </button>
              ))}
            </div>
          )}
          <label>
            {caption
              ? "Nội dung bài viết"
              : kind === "poster"
                ? "Ghi chú cho Lead (tuỳ chọn)"
                : "Nội dung hoặc đường dẫn kết quả"}
            <textarea
              className="field"
              ref={field}
              value={content.caption}
              rows={kind === "poster" ? 3 : 5}
              onChange={(e) => edit({ ...content, caption: e.target.value })}
              placeholder={caption ? "Viết caption hoặc chèn mẫu sự kiện…" : "Nhập nội dung…"}
            />
          </label>
        </>
      )}
      <div className="sectionTitle">
        <small role="status" className={failed ? "danger" : "hint"}>
          {failed ? "Không lưu được nháp trên máy." : message || "Tự lưu trong tab này"}
        </small>
        <small className="hint">{rendered.length} ký tự</small>
        {message && (
          <button
            className="textlink"
            onClick={() => {
              if (window.confirm("Bỏ bản nháp đang soạn?")) draft.reset();
            }}
          >
            Bỏ nháp
          </button>
        )}
      </div>
      {caption && (
        <p className="hint">
          Thông tin đã chèn tự cập nhật trong nháp. Khi gửi, nội dung được giữ nguyên theo từng phiên bản.
        </p>
      )}
    </div>
  );
}
export function Poster({ url }: { url: string }) {
  const link = url.trim();
  return validPoster(link) ? (
    <a className="poster" href={link} target="_blank" rel="noreferrer">
      <Link2 />
      <span>
        Mở poster<small>{new URL(link).hostname}</small>
      </span>
      <ExternalLink />
    </a>
  ) : (
    <p className="danger">Link poster không hợp lệ.</p>
  );
}
export function stamp(value?: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return "";
  return new Date(value).toLocaleString("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  });
}
export function Differences({ previous, current }: { previous?: Submission; current?: Submission }) {
  if (!previous || !current) return null;
  const before = previous.caption ?? "",
    after = current.caption ?? "";
  return (
    <details className="copyBlock diff7" open>
      <summary>
        <ArrowRightLeft /> So sánh V{previous.version} và V{current.version}
      </summary>
      {before === after ? (
        <p>Phần chữ không thay đổi.</p>
      ) : (
        <p>
          {compareText(before, after).map(({ type, text }, i) =>
            type === "add" ? <ins key={i}>{text}</ins> : type === "remove" ? <del key={i}>{text}</del> : text,
          )}
        </p>
      )}
      {previous.poster !== current.poster && <small>Đã thay đường dẫn poster.</small>}
    </details>
  );
}
export function Versions({ items, stale }: { items: Submission[]; stale: boolean }) {
  return (
    <>
      {items
        .slice()
        .reverse()
        .map((item, i) => (
          <details className="copyBlock" key={item.version}>
            <summary>
              Bản nộp V{item.version} ·{" "}
              {item.decision === "approved"
                ? "Đã duyệt"
                : item.decision === "changes_requested"
                  ? "Trả sửa"
                  : "Chờ duyệt"}
              {item.retired ? " · Đã hết hiệu lực" : i ? " · Bản cũ" : stale ? " · Cần rà soát" : ""}
            </summary>
            <small>
              {item.author} {stamp(item.sent)}
            </small>
            {item.caption && <p>{item.caption}</p>}
            {item.poster && <Poster url={item.poster} />}
            {item.reviewer && (
              <p>
                <b>
                  {item.reviewer} · {stamp(item.decided)}
                </b>
              </p>
            )}
            {item.feedback && <p>{item.feedback}</p>}
            {item.template && item.template !== item.caption && (
              <details>
                <summary>Mẫu lúc gửi</summary>
                <p>{item.template}</p>
              </details>
            )}
          </details>
        ))}
    </>
  );
}
