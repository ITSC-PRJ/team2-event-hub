import type { Sheet, Work } from "@/lib/mastersheet";
import type { ResultKind, Submission } from "@/lib/event-view";

// The fixtures have one launch campaign each. Set explicit roles instead of matching task titles.
export function demoHandoff(sheet: Sheet, origin: string): Sheet {
  const { event } = sheet;
  const id = event.id,
    ws = id === "workshop";
  const kinds: Record<string, ResultKind> = ws
    ? { caption: "caption", poster: "poster", post: "publication" }
    : { [id + "_1"]: "caption", [id + "_2"]: "poster", [id + "_3"]: "publication" };
  const tasks = sheet.tasks.map((t): Work => {
    const kind = kinds[t.id] ?? "result";
    const version = t.version || 1;
    const poster = (v: number) => origin + "/demo/poster?event=" + encodeURIComponent(id) + "&v=" + v;
    const poster_url = kind === "poster" && t.caption_text ? poster(version) : t.poster_url;
    const submissions: Submission[] = [];
    if (
      t.requires_approval &&
      (t.caption_text || poster_url) &&
      ["in_review", "approved", "changes_requested"].includes(t.status)
    ) {
      const time = (minutes: number) => new Date(Date.parse(t.due_at) - minutes * 60000).toISOString();
      if (ws && version === 2)
        submissions.push({
          version: 1,
          author: t.owner,
          sent: time(220),
          decision: "changes_requested",
          reviewer: "Gia Hội",
          decided: time(190),
          feedback: kind === "poster" ? "Cần tăng độ tương phản của logo." : "Bổ sung đối tượng tham gia.",
          caption:
            kind === "poster"
              ? "Poster workshop · Phương án logo tím."
              : "Cùng ITSC thực hành Git và thử tạo Pull Request đầu tiên.",
          poster: kind === "poster" ? poster(1) : null,
        });
      submissions.push({
        version,
        caption: t.caption_text,
        poster: poster_url,
        author: t.owner,
        sent: time(90),
        decision:
          t.status === "approved"
            ? "approved"
            : t.status === "changes_requested"
              ? "changes_requested"
              : "in_review",
        ...(t.status !== "in_review"
          ? { reviewer: "Gia Hội", decided: time(60), feedback: t.review_note }
          : {}),
      });
    }
    return { ...t, result_kind: kind, poster_url, submissions };
  });
  return {
    ...sheet,
    event: { ...event, speaker: event.speaker ?? (id === "talk" ? "Nguyễn Minh Anh" : "Trần Hoàng Nam") },
    tasks,
  };
}
