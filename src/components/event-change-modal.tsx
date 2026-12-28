"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, CheckCircle2, PencilLine } from "lucide-react";
import { Modal } from "@/components/sheet-ui";
import {
  USED_FIELD_LABELS,
  USED_FIELD_ORDER,
  normalizeEventFieldValue,
  validateEventFieldChange,
} from "@/lib/notifications";
import type {
  NotifyEventChangeResult,
  Task,
  UsedField,
} from "@/types/database";
import "./notifications.css";

type EventSummaryFields = {
  id: string;
  title: string;
  event_date: string;
  start_time: string;
  location: string;
  speaker: string | null;
};

type EventChangeModalProps = {
  event: EventSummaryFields;
  canEdit: boolean;
  isAuthenticated: boolean;
};

const EMAIL_STATUS_TEXT: Record<NotifyEventChangeResult["email_status"], string> =
  {
    sent: "Đã gửi email Resend thành công.",
    partial: "Email Resend gửi được một phần (chuông Realtime vẫn đủ).",
    skipped: "Bỏ qua email (chưa có key hoặc chưa gán email thật cho thành viên).",
    failed:
      "Gửi email Resend thất bại — thông báo chuông Realtime vẫn hoạt động bình thường.",
  };

function getCurrentValue(event: EventSummaryFields, field: UsedField): string {
  return normalizeEventFieldValue(field, event[field]);
}

export function EventChangeModal({
  event,
  canEdit,
  isAuthenticated,
}: EventChangeModalProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [field, setField] = useState<UsedField>("start_time");
  const [newValue, setNewValue] = useState(getCurrentValue(event, "start_time"));
  const [previewTasks, setPreviewTasks] = useState<Task[] | null>(null);
  const [previewValue, setPreviewValue] = useState<string>("");
  const [submittedChange, setSubmittedChange] = useState<{
    field: UsedField;
    oldValue: string;
    newValue: string;
  } | null>(null);
  const [result, setResult] = useState<NotifyEventChangeResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const currentValue = getCurrentValue(event, field);

  function resetDialogState(nextField: UsedField = "start_time") {
    setField(nextField);
    setNewValue(getCurrentValue(event, nextField));
    setPreviewTasks(null);
    setPreviewValue("");
    setSubmittedChange(null);
    setResult(null);
    setError("");
    setBusy(false);
  }

  function handleClose() {
    if (busy) return;
    setOpen(false);
    resetDialogState(field);
  }

  function handleFieldChange(nextField: UsedField) {
    setField(nextField);
    setNewValue(getCurrentValue(event, nextField));
    setPreviewTasks(null);
    setPreviewValue("");
    setSubmittedChange(null);
    setResult(null);
    setError("");
  }

  async function callNotify(previewOnly: boolean) {
    if (busy) return;
    setError("");
    setResult(null);

    const validation = validateEventFieldChange(field, currentValue, newValue);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(
        `/api/events/${encodeURIComponent(event.id)}/notify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            field: validation.field,
            old_value: validation.oldValue,
            new_value: validation.newValue,
            preview_only: previewOnly,
          }),
        },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          body?.error || "Không xử lý được yêu cầu đổi thông tin sự kiện.",
        );
      }

      if (previewOnly) {
        setPreviewTasks(
          Array.isArray(body?.affected_tasks) ? body.affected_tasks : [],
        );
        setPreviewValue(validation.newValue);
      } else {
        setSubmittedChange({
          field: validation.field,
          oldValue: validation.oldValue,
          newValue: validation.newValue,
        });
        setResult(body as NotifyEventChangeResult);
        setPreviewTasks(null);
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không kết nối được máy chủ. Vui lòng thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }

  const inputType =
    field === "start_time" ? "time" : field === "event_date" ? "date" : "text";
  const hasFreshPreview =
    previewTasks !== null &&
    normalizeEventFieldValue(field, newValue) === previewValue;

  return (
    <>
      <button
        type="button"
        className="icon plain"
        aria-label="Đổi thông tin sự kiện & thông báo"
        onClick={() => {
          resetDialogState("start_time");
          setOpen(true);
        }}
      >
        <PencilLine />
      </button>

      {open && (
        <Modal
          title="Đổi thông tin sự kiện & thông báo"
          close={handleClose}
          locked={busy}
        >
          {!isAuthenticated || !canEdit ? (
            <div>
              <div className="note warm flex">
                <AlertCircle size={16} />
                <p>
                  Chỉ <strong>Lead sự kiện (event_lead)</strong> đã đăng nhập
                  mới có quyền đổi thông tin và gửi thông báo Realtime/Email cho
                  thành viên bị ảnh hưởng.
                </p>
              </div>
              <div className="row divider">
                <button type="button" className="btn" onClick={handleClose}>
                  Đóng
                </button>
                {!isAuthenticated && (
                  <Link
                    href="/login"
                    className="btn primary"
                    onClick={handleClose}
                  >
                    Đăng nhập
                  </Link>
                )}
              </div>
            </div>
          ) : result && submittedChange ? (
            <div>
              <div className="event-change-success">
                <CheckCircle2 />
                <div>
                  <p>
                    <strong>
                      Đã cập nhật {USED_FIELD_LABELS[submittedChange.field]}:{" "}
                      {submittedChange.oldValue || "(trống)"} →{" "}
                      {submittedChange.newValue}
                    </strong>
                  </p>
                  <p>
                    Đã gắn cờ <strong>Cần rà soát</strong> cho{" "}
                    <strong>{result.affected_count}</strong> thẻ công việc.
                  </p>
                  <p>
                    Đã gửi chuông Realtime cho{" "}
                    <strong>{result.notified_user_ids.length}</strong> người phụ
                    trách.
                  </p>
                  <p className="small">{EMAIL_STATUS_TEXT[result.email_status]}</p>
                </div>
              </div>
              <div className="row divider">
                <button
                  type="button"
                  className="btn primary"
                  onClick={handleClose}
                >
                  Xong
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                callNotify(!hasFreshPreview);
              }}
            >
              <p className="note" style={{ marginBottom: 14 }}>
                Chỉ sửa <strong>1 trường</strong> mỗi lần để hệ thống lọc chính
                xác thẻ nào khai báo phụ thuộc (<code>used_fields</code>).
              </p>

              <label>
                Trường muốn thay đổi
                <select
                  className="field"
                  value={field}
                  disabled={busy}
                  onChange={(e) => handleFieldChange(e.target.value as UsedField)}
                >
                  {USED_FIELD_ORDER.map((key) => (
                    <option key={key} value={key}>
                      {USED_FIELD_LABELS[key]}
                    </option>
                  ))}
                </select>
              </label>

              <p className="event-change-current">
                Giá trị hiện tại:{" "}
                <strong>{currentValue || "(trống)"}</strong>
              </p>

              <label>
                {USED_FIELD_LABELS[field]} mới
                <input
                  className="field"
                  type={inputType}
                  value={newValue}
                  disabled={busy}
                  required
                  onChange={(e) => {
                    setNewValue(e.target.value);
                    setPreviewTasks(null);
                    setPreviewValue("");
                    setError("");
                  }}
                />
              </label>

              {hasFreshPreview && previewTasks && (
                <div className="note" style={{ marginBottom: 12 }}>
                  <p>
                    <strong>
                      {previewTasks.length === 0
                        ? "0 thẻ bị ảnh hưởng — không có thẻ nào khai báo phụ thuộc trường này."
                        : `${previewTasks.length} thẻ sẽ bị gắn cờ Cần rà soát:`}
                    </strong>
                  </p>
                  {previewTasks.length > 0 && (
                    <ul className="event-change-list">
                      {previewTasks.map((task) => (
                        <li key={task.id}>
                          <strong>{task.title}</strong> ({task.department})
                          {!task.assignee_id && (
                            <span className="amber">
                              {" "}
                              · chưa gán người nhận thông báo
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {error && (
                <p className="formError" role="alert">
                  {error}
                </p>
              )}

              <div className="row divider">
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={handleClose}
                >
                  Hủy
                </button>
                <button type="submit" className="btn primary" disabled={busy}>
                  {busy
                    ? "Đang xử lý…"
                    : hasFreshPreview
                      ? "Xác nhận & gửi thông báo"
                      : "Xem trước ảnh hưởng"}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
