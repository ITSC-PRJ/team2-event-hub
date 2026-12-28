import type {
  ImpactResponse,
  NotifyEventChangeResult,
  Task,
  UsedField,
} from "@/types/database";

export const USED_FIELD_LABELS: Record<UsedField, string> = {
  start_time: "Giờ bắt đầu",
  event_date: "Ngày diễn ra",
  location: "Địa điểm",
  speaker: "Diễn giả",
};

export const USED_FIELD_ORDER: UsedField[] = [
  "start_time",
  "event_date",
  "location",
  "speaker",
];

export const IMPACT_RESPONSE_LABELS: Record<ImpactResponse, string> = {
  updated: "Đã cập nhật",
  not_affected: "Không bị ảnh hưởng",
  need_help: "Cần hỗ trợ",
};

const VALID_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const VALID_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && VALID_UUID_RE.test(value);
}

export function isValidUsedField(value: unknown): value is UsedField {
  return (
    typeof value === "string" &&
    (USED_FIELD_ORDER as readonly string[]).includes(value)
  );
}

export function isValidImpactResponse(value: unknown): value is ImpactResponse {
  return (
    value === "updated" || value === "not_affected" || value === "need_help"
  );
}

export function normalizeEventFieldValue(
  field: UsedField,
  value: string | null | undefined,
): string {
  const trimmed = (value ?? "").trim();
  if (field === "start_time" && trimmed.length >= 5) {
    return trimmed.slice(0, 5);
  }
  return trimmed;
}

export function isValidCalendarDate(value: string): boolean {
  if (!VALID_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export type FieldValidationResult =
  | { ok: true; field: UsedField; oldValue: string; newValue: string }
  | { ok: false; error: string };

export function validateEventFieldChange(
  field: unknown,
  oldValue: unknown,
  newValue: unknown,
): FieldValidationResult {
  if (!isValidUsedField(field)) {
    return { ok: false, error: "Trường thông tin sự kiện không hợp lệ." };
  }

  const normalizedOld = normalizeEventFieldValue(
    field,
    typeof oldValue === "string" ? oldValue : "",
  );
  const normalizedNew = normalizeEventFieldValue(
    field,
    typeof newValue === "string" ? newValue : "",
  );

  if (!normalizedNew) {
    return {
      ok: false,
      error: `Giá trị ${USED_FIELD_LABELS[field]} mới không được để trống.`,
    };
  }

  if (field === "start_time" && !VALID_TIME_RE.test(normalizedNew)) {
    return {
      ok: false,
      error: "Giờ bắt đầu phải đúng định dạng HH:MM (ví dụ 19:00).",
    };
  }

  if (field === "event_date" && !isValidCalendarDate(normalizedNew)) {
    return {
      ok: false,
      error: "Ngày diễn ra phải là ngày hợp lệ (YYYY-MM-DD).",
    };
  }

  if (normalizedNew === normalizedOld) {
    return {
      ok: false,
      error: `Giá trị ${USED_FIELD_LABELS[field]} mới phải khác giá trị hiện tại.`,
    };
  }

  return {
    ok: true,
    field,
    oldValue: normalizedOld,
    newValue: normalizedNew,
  };
}

export function filterAffectedTasks<T extends Pick<Task, "used_fields">>(
  tasks: T[],
  field: UsedField,
): T[] {
  return tasks.filter(
    (task) => Array.isArray(task.used_fields) && task.used_fields.includes(field),
  );
}

export function buildNotificationTitle(
  eventTitle: string,
  field: UsedField,
  oldValue: string,
  newValue: string,
): string {
  const from = oldValue.trim() || "(trống)";
  const to = newValue.trim() || "(trống)";
  return `[${eventTitle}] ${USED_FIELD_LABELS[field]} đổi: ${from} → ${to}`;
}

export function buildTaskDeepLink(
  baseUrl: string,
  eventId: string,
  taskId: string,
): string {
  const cleanBase = baseUrl.trim().replace(/\/+$/, "");
  return `${cleanBase}/events/${encodeURIComponent(eventId)}?task=${encodeURIComponent(taskId)}`;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildEventChangeEmail(params: {
  eventTitle: string;
  taskTitle: string;
  recipientName: string;
  field: UsedField;
  oldValue: string;
  newValue: string;
  taskUrl: string;
}): { subject: string; text: string; html: string } {
  const fieldLabel = USED_FIELD_LABELS[params.field];
  const from = params.oldValue.trim() || "(trống)";
  const to = params.newValue.trim() || "(trống)";
  const subject = `[ITSC EventFlow] ${params.eventTitle}: ${fieldLabel} đổi (${from} → ${to})`;

  const text = [
    `Xin chào ${params.recipientName},`,
    "",
    `Sự kiện "${params.eventTitle}" vừa cập nhật ${fieldLabel}: ${from} → ${to}.`,
    `Thẻ công việc bị ảnh hưởng của bạn: ${params.taskTitle}`,
    "",
    "Vui lòng mở thẻ để kiểm tra và chọn phản hồi (Đã cập nhật / Không bị ảnh hưởng / Cần hỗ trợ):",
    params.taskUrl,
    "",
    "— ITSC EventFlow",
  ].join("\n");

  const safeRecipient = escapeHtml(params.recipientName);
  const safeEvent = escapeHtml(params.eventTitle);
  const safeField = escapeHtml(fieldLabel);
  const safeFrom = escapeHtml(from);
  const safeTo = escapeHtml(to);
  const safeTask = escapeHtml(params.taskTitle);
  const safeUrl = escapeHtml(params.taskUrl);

  const html = `<!doctype html>
<html lang="vi">
  <body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.5;color:#111827;background:#f8fafc;padding:20px;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:20px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.06em;color:#4f46e5;">ITSC EVENTFLOW</p>
      <h2 style="margin:0 0 12px;font-size:18px;">${safeField} sự kiện vừa thay đổi</h2>
      <p style="margin:0 0 12px;">Xin chào <strong>${safeRecipient}</strong>,</p>
      <p style="margin:0 0 12px;">Sự kiện <strong>${safeEvent}</strong> vừa cập nhật <strong>${safeField}</strong>:</p>
      <p style="margin:0 0 14px;padding:10px 12px;background:#fef9c3;border:1px solid #fde047;border-radius:8px;font-weight:600;">
        ${safeFrom} &rarr; ${safeTo}
      </p>
      <p style="margin:0 0 16px;">Thẻ công việc bị ảnh hưởng: <strong>${safeTask}</strong></p>
      <p style="margin:0 0 18px;">
        <a href="${safeUrl}" style="display:inline-block;padding:10px 16px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">
          Mở thẻ để rà soát ngay
        </a>
      </p>
      <p style="margin:0;font-size:12px;color:#64748b;">
        Sau khi kiểm tra, hãy chọn 1 trong 3 phản hồi: Đã cập nhật / Không bị ảnh hưởng / Cần hỗ trợ.
      </p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

export type ResendEmailResult =
  | { ok: true; status: "sent"; id: string | null }
  | { ok: false; status: "skipped" | "failed"; reason: string };

const LOCAL_DEMO_DOMAIN_RE = /\.(local|invalid|localhost)$/i;

export function isLocalDemoEmail(email: string): boolean {
  return LOCAL_DEMO_DOMAIN_RE.test(email.trim());
}

export async function sendResendEmail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
  apiKey?: string | null;
  from?: string | null;
  fetchImpl?: typeof fetch;
  retryDelayMs?: number;
}): Promise<ResendEmailResult> {
  const apiKey = (params.apiKey ?? "").trim();
  if (!apiKey) {
    return { ok: false, status: "skipped", reason: "missing_api_key" };
  }

  const recipient = params.to.trim();
  if (!VALID_EMAIL_RE.test(recipient)) {
    return { ok: false, status: "skipped", reason: "invalid_recipient_email" };
  }

  if (isLocalDemoEmail(recipient)) {
    return { ok: false, status: "skipped", reason: "local_demo_email" };
  }

  const from =
    (params.from ?? "").trim() || "ITSC EventFlow <onboarding@resend.dev>";
  const fetcher = params.fetchImpl ?? fetch;
  const retryDelayMs = params.retryDelayMs ?? 600;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetcher("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [recipient],
          subject: params.subject,
          text: params.text,
          html: params.html,
        }),
        signal: AbortSignal.timeout(10000),
      });

      const payload = await response.json().catch(() => null);
      if (response.status === 429 && attempt === 0) {
        if (retryDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
        }
        continue;
      }

      if (!response.ok) {
        const reason =
          typeof payload?.message === "string"
            ? payload.message
            : `http_${response.status}`;
        return { ok: false, status: "failed", reason };
      }

      return {
        ok: true,
        status: "sent",
        id: typeof payload?.id === "string" ? payload.id : null,
      };
    } catch (error) {
      return {
        ok: false,
        status: "failed",
        reason: error instanceof Error ? error.message : "network_error",
      };
    }
  }

  return { ok: false, status: "failed", reason: "http_429" };
}

export function summarizeEmailStatus(
  results: Pick<ResendEmailResult, "status">[],
): NotifyEventChangeResult["email_status"] {
  if (results.length === 0) return "skipped";
  const sentCount = results.filter((r) => r.status === "sent").length;
  const skippedCount = results.filter((r) => r.status === "skipped").length;
  if (skippedCount === results.length) return "skipped";
  if (sentCount === results.length) return "sent";
  if (sentCount > 0) return "partial";
  return "failed";
}
