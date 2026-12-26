import type { Task, UpdateTaskPayload } from "@/types/database";
import type { Member, Work } from "@/lib/mastersheet";
import type { EventInfo, ResultKind, Submission } from "@/lib/event-view";

export type HandoffAction =
  | { type: "submit"; caption: string; poster: string }
  | { type: "approve" | "revise" | "block"; note: string }
  | { type: "start" | "finish" | "confirm" }
  | { type: "check"; index: number };

// The original schema may not include the history column yet.
export function reviewLog(row: Task): Pick<Work, "history" | "version" | "submissions"> {
  const log = "review_history" in row ? row.review_history : undefined;
  if (!Array.isArray(log) || !log.length) return {};
  const history: string[] = [];
  const submissions: NonNullable<Work["submissions"]> = [];
  let version = 0;
  for (const item of log) {
    if (!item || !Number.isInteger(item.version) || item.version < 1) continue;
    version = Math.max(item.version, version);
    const caption = typeof item.caption_text === "string" ? item.caption_text : null;
    const poster = typeof item.poster_url === "string" ? item.poster_url : null;
    const prior = submissions.find((entry) => entry.version === item.version);
    const entry: Submission = prior ?? { version: item.version };
    if (!prior) submissions.push(entry);
    if (caption) entry.caption = caption;
    if (poster) entry.poster = poster;
    if (typeof item.review_note === "string") entry.feedback = item.review_note;
    if (typeof item.submitted_at === "string") entry.sent = item.submitted_at;
    if (typeof item.submitted_by === "string") entry.author = item.submitted_by;
    if (typeof item.reviewed_at === "string") entry.decided = item.reviewed_at;
    if (typeof item.reviewed_by === "string") entry.reviewer = item.reviewed_by;
    if (item.decision === "approved" || item.decision === "changes_requested") entry.decision = item.decision;
    const label =
      item.decision === "approved"
        ? "Đã duyệt"
        : item.decision === "changes_requested"
          ? "Trả sửa"
          : "Đã nộp";
    history.push(["V" + item.version, label, item.review_note].filter(Boolean).join(" · "));
  }
  return { history, version, submissions };
}

export function validPoster(value: string) {
  try {
    const url = new URL(value);
    return /^https?:\/\//i.test(value) && !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function taskAccess(task: Work, actor?: Member) {
  const owner = !!actor && task.assignee_id === actor.id;
  const lead =
    actor?.role === "event_lead" || (actor?.role === "dept_lead" && actor.department === task.department);
  return { owner, reviewer: !owner && lead };
}

export const kinds: Record<ResultKind, string> = {
  result: "Kết quả công việc",
  caption: "Caption",
  poster: "Poster",
  combined: "Caption và poster",
  publication: "Đăng bài từ các thẻ liên quan",
};
export function kindOf(t: Work): ResultKind {
  if (t.result_kind) return t.result_kind;
  if (t.department !== "media") return "result";
  if (t.caption_text && t.poster_url && !/thiết kế|standee|banner/i.test(t.title)) return "combined";
  if (/poster|standee|banner|thiết kế|ảnh bìa/i.test(t.title)) return "poster";
  if (/caption|viết bài|soạn bài|bài mời/i.test(t.title)) return "caption";
  if (t.requires_approval === false && t.depends_on?.length && /đăng bài|đăng tin/i.test(t.title))
    return "publication";
  if (t.poster_url) return "poster";
  if (t.caption_text) return "caption";
  return t.requires_approval !== false && /bài đăng|ấn phẩm/i.test(t.title) ? "combined" : "result";
}
function validateResult(t: Work, caption: string, poster: string) {
  const kind = kindOf(t);
  if ((kind === "caption" || kind === "combined") && !caption)
    throw new Error("Nhập nội dung caption trước khi gửi duyệt.");
  if ((kind === "poster" || kind === "combined") && !poster)
    throw new Error("Cần gắn link poster trước khi gửi duyệt.");
  if (!caption && !poster) throw new Error("Chưa có nội dung kết quả.");
  if (poster && !validPoster(poster))
    throw new Error("Link poster phải bắt đầu bằng https:// hoặc http:// và có tên miền hợp lệ.");
}
export function captionFields(event: EventInfo) {
  return [
    ["name", "Tên sự kiện", event.title],
    ["start_time", "Giờ", event.start_time?.slice(0, 5)],
    ["event_date", "Ngày", event.event_date.split("-").reverse().join("/")],
    ["location", "Địa điểm", event.location],
    ["speaker", "Diễn giả", event.speaker],
  ] as const;
}
export function renderCaption(text: string, event: EventInfo) {
  const values = new Map<string, string | undefined | null>(
    captionFields(event).map(([key, , v]) => [key, v]),
  );
  return text.replace(/\{\{event\.(\w+)\}\}/g, (raw, key) => values.get(key) || raw);
}
export function compareText(before: string, after: string) {
  const parts = (s: string) => s.match(/\s+|\S+\s*/g) ?? [];
  const a = parts(before),
    b = parts(after);
  if (a.length * b.length > 250000)
    return [
      { type: "remove", text: before },
      { type: "add", text: after },
    ];
  const score = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      score[i][j] = a[i] === b[j] ? score[i + 1][j + 1] + 1 : Math.max(score[i + 1][j], score[i][j + 1]);
  const out: { type: string; text: string }[] = [];
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length) {
    if (a[i] === b[j]) {
      out.push({ type: "same", text: a[i++] });
      j++;
    } else if (j === b.length || (i < a.length && score[i + 1][j] >= score[i][j + 1]))
      out.push({ type: "remove", text: a[i++] });
    else out.push({ type: "add", text: b[j++] });
  }
  return out;
}
// Pass the complete event list to the shared helper once #11 lands.
export function publication(
  task: Work,
  tasks: Work[],
  eventId: string,
  ready: (task: Task, tasks: Task[]) => boolean,
) {
  const row = (item: Work) => ({
    ...item,
    event_id: eventId,
    created_at: "",
    impact_response: null,
    requires_approval: item.requires_approval ?? true,
    depends_on: item.depends_on ?? [],
    change_version: 0,
    review_history: [],
  });
  const waiting = (task.depends_on ?? []).filter((id) => {
    const source = tasks.find((t) => t.id === id);
    return !source || source.id === task.id || source.status !== "approved" || source.needs_review;
  });
  if (kindOf(task) === "publication") {
    const inputs = tasks.filter((x) => task.depends_on?.includes(x.id));
    const captions = inputs.filter((x) => ["caption", "combined"].includes(kindOf(x)));
    const posters = inputs.filter((x) => ["poster", "combined"].includes(kindOf(x)));
    const caption = captions.length === 1 ? captions[0].caption_text?.trim() : undefined;
    const poster = posters.length === 1 ? posters[0].poster_url?.trim() : undefined;
    const reasons: string[] = [];
    if (!caption) reasons.push(captions.length > 1 ? "Chọn một thẻ caption" : "Thiếu caption");
    if (!poster || !validPoster(poster))
      reasons.push(posters.length > 1 ? "Chọn một thẻ poster" : "Thiếu link poster hợp lệ");
    if (!task.assignee_id) reasons.push("Chưa giao người đăng");
    if (task.needs_review) reasons.push("Cần rà soát thông tin sự kiện");
    if (task.status === "blocked") reasons.push("Đang vướng");
    for (const id of waiting)
      reasons.push("Chờ " + (tasks.find((x) => x.id === id)?.title ?? "thẻ bị thiếu"));
    for (const input of inputs)
      if (
        input.depends_on?.some(
          (id) => !tasks.some((x) => x.id === id && x.status === "approved" && !x.needs_review),
        )
      )
        reasons.push(input.title + " còn chờ đầu vào");
    // Read-only projection. The publishing task stays open until its owner finishes it.
    const aggregate = {
      ...row(task),
      status: "approved" as const,
      caption_text: caption ?? null,
      poster_url: poster ?? null,
    };
    return {
      publishable: !reasons.length && ready(aggregate, tasks.map(row)),
      reasons,
      waiting,
      caption,
      poster,
    };
  }
  const reasons: string[] = [];
  if (!task.caption_text?.trim()) reasons.push("Thiếu caption");
  if (!task.poster_url?.trim()) reasons.push("Thiếu link poster");
  else if (!validPoster(task.poster_url.trim())) reasons.push("Link poster không hợp lệ");
  if (task.status !== "approved") reasons.push("Chưa duyệt bản hiện tại");
  if (task.needs_review) reasons.push("Cần rà soát thông tin sự kiện");
  if (waiting.length) reasons.push("Còn chờ đầu vào");
  const publishable = !reasons.length && ready(row(task), tasks.map(row));
  return { publishable, reasons, waiting, caption: task.caption_text, poster: task.poster_url };
}

// Edits, bulk assignments, event changes and drawer actions share this transition.
// Never reuse a decision or receipt for a different kind of result.
export function reconcileHandoffs(
  previous: Work[],
  next: Work[],
  eventId: string,
  ready: Parameters<typeof publication>[3],
): Work[] {
  const oldById = new Map(previous.map((t) => [t.id, t]));
  const byId = new Map(next.map((t) => [t.id, t]));
  const changed = next.map((task): Work => {
    const old = oldById.get(task.id);
    const kind = kindOf(task);
    const changedKind = old && task.result_kind !== undefined && kindOf(old) !== kind;
    const approvalAdded = old?.requires_approval === false && task.requires_approval === true;
    const invalidAsset =
      task.status === "approved" &&
      (task.result_kind !== undefined || task.requires_approval === true) &&
      ((["poster", "combined"].includes(kind) && !validPoster(task.poster_url?.trim() ?? "")) ||
        (["caption", "combined"].includes(kind) && !task.caption_text?.trim()));
    if (changedKind || invalidAsset || (approvalAdded && task.status === "approved")) {
      const reason = changedKind
        ? "Đổi loại kết quả từ " + kinds[kindOf(old)] + " sang " + kinds[kind]
        : approvalAdded
          ? "Bổ sung bước duyệt"
          : "Kết quả thiếu nội dung bắt buộc";
      return {
        ...task,
        status: task.status === "blocked" ? "blocked" : task.status === "todo" ? "todo" : "in_progress",
        caption_text: null,
        poster_url: null,
        review_note: null,
        delivery: undefined,
        submissions: task.submissions?.map((item) => ({ ...item, retired: true })),
        result_revision: (task.result_revision ?? 0) + 1,
        history: [...(task.history ?? []), reason + " · Cần hoàn tất lại kết quả"],
      };
    }
    const delivery = task.delivery;
    if (delivery?.target && !delivery.accepted) {
      const target = byId.get(delivery.target);
      const linked = target?.depends_on?.includes(task.id);
      const recipient =
        linked && target && target.assignee_id !== task.assignee_id ? target.assignee_id || "" : "";
      if (recipient !== delivery.to || !linked) {
        const note = !linked
          ? "Đã gỡ liên kết bàn giao"
          : recipient
            ? "Chuyển bàn giao theo việc cho " + target?.owner
            : "Chờ phân công người nhận";
        return {
          ...task,
          delivery: linked ? { ...delivery, to: recipient } : undefined,
          history: [...(task.history ?? []), note],
        };
      }
    }
    return task;
  });
  // A finished post has to be checked again even after its inputs are re-approved.
  const completed = changed.filter((t) => t.status === "approved" && kindOf(t) === "publication");
  for (let pass = 0; pass < completed.length; pass++) {
    let reopened = false;
    for (const item of completed) {
      const index = changed.indexOf(item);
      if (index < 0 || publication(item, changed, eventId, ready).publishable) continue;
      changed[index] = {
        ...item,
        status: "in_progress",
        delivery: undefined,
        history: [...(item.history ?? []), "Mở lại việc đăng bài · Cần kiểm tra bộ ấn phẩm"],
      };
      reopened = true;
    }
    if (!reopened) break;
  }
  return changed;
}

export function handoffPatch(
  t: Work,
  action: HandoffAction,
  access: ReturnType<typeof taskAccess>,
  waiting: boolean,
): UpdateTaskPayload {
  const review = action.type === "approve" || action.type === "revise";
  if (review ? !access.reviewer || t.status !== "in_review" : !access.owner)
    throw new Error("Bạn không có quyền thực hiện thao tác này.");
  if (t.needs_review) {
    if (action.type === "confirm") return { needs_review: false, impact_response: "not_affected" };
    if (action.type !== "submit") throw new Error("Cần rà soát trước khi tiếp tục.");
  } else if (!review && (t.status === "in_review" || t.status === "approved")) {
    throw new Error("Bản đã gửi đang được duyệt hoặc đã hoàn tất.");
  }
  if (waiting && ["finish", "submit", "approve"].includes(action.type))
    throw new Error("Cần hoàn tất đầu vào trước.");
  switch (action.type) {
    case "check":
      if (!t.checklist[action.index]) throw new Error("Không tìm thấy mục cần cập nhật.");
      return { checklist: t.checklist.map((c, i) => (i === action.index ? { ...c, done: !c.done } : c)) };
    case "start":
      return { status: "in_progress", blocker_note: null };
    case "block":
      if (!action.note.trim()) throw new Error("Mô tả vướng mắc để Lead có thể hỗ trợ.");
      return { status: "blocked", blocker_note: action.note.trim() };
    case "submit": {
      const caption = action.caption.trim(),
        poster = action.poster.trim();
      validateResult(t, caption, poster);
      return {
        status: "in_review",
        caption_text: caption || null,
        poster_url: poster || null,
        review_note: null,
        blocker_note: null,
        ...(t.needs_review ? { needs_review: false, impact_response: "updated" as const } : {}),
      };
    }
    case "revise":
      if (!action.note.trim()) throw new Error("Nhập góp ý cụ thể trước khi trả sửa.");
      return { status: "changes_requested", review_note: action.note.trim() };
    case "approve":
      validateResult(t, t.caption_text?.trim() ?? "", t.poster_url?.trim() ?? "");
      return { status: "approved", review_note: action.note.trim() || null };
    case "finish":
      if (t.requires_approval !== false) throw new Error("Việc này cần Lead duyệt.");
      return { status: "approved", blocker_note: null };
    default:
      throw new Error("Trạng thái thẻ đã thay đổi. Hãy tải lại trang.");
  }
}

// #5 owns the endpoint. Only apply a confirmed row from this task and event.
export async function patchTask(id: string, eventId: string, patch: UpdateTaskPayload): Promise<Task> {
  const response = await fetch("/api/tasks/" + encodeURIComponent(id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
    signal: AbortSignal.timeout(15000),
  }).catch(() => {
    throw new Error("Không nhận được phản hồi. Tải lại để kiểm tra trước khi thử lại.");
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    if (response.status === 403) throw new Error("Bạn không có quyền cập nhật thẻ này.");
    if (response.status === 409) throw new Error("Thẻ đã thay đổi. Tải lại để xem phiên bản mới.");
    if (response.status === 404 || response.status === 405)
      throw new Error("Chưa tìm thấy thẻ hoặc API cập nhật. Thay đổi chưa được lưu.");
    throw new Error(
      response.status === 400 && typeof body?.error === "string"
        ? body.error
        : "Không lưu được thẻ. Vui lòng thử lại.",
    );
  }
  const data = body?.data;
  if (
    !data ||
    data.id !== id ||
    data.event_id !== eventId ||
    !Array.isArray(data.checklist) ||
    typeof data.needs_review !== "boolean" ||
    !["todo", "in_progress", "blocked", "in_review", "changes_requested", "approved"].includes(data.status) ||
    (patch.status && data.status !== patch.status)
  )
    throw new Error("Không xác nhận được kết quả lưu. Vui lòng tải lại thẻ.");
  return data;
}
