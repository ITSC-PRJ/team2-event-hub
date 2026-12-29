"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { Modal } from "@/components/sheet-ui";
import type { Member } from "@/lib/mastersheet";
import type { Department, UsedField } from "@/types/database";

const fieldChoices: { key: UsedField; label: string }[] = [
  { key: "start_time", label: "Giờ bắt đầu" },
  { key: "event_date", label: "Ngày sự kiện" },
  { key: "location", label: "Địa điểm" },
  { key: "speaker", label: "Diễn giả" },
];

type FormValues = {
  title: string;
  description: string;
  department: Department;
  assignee_id: string;
  due_at: string;
  used_fields: UsedField[];
  requires_approval: boolean;
};

const emptyForm: FormValues = {
  title: "",
  description: "",
  department: "event",
  assignee_id: "",
  due_at: "",
  used_fields: [],
  requires_approval: false,
};

export function CreateTaskForm({ eventId, members }: { eventId: string; members: Member[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [errors, setErrors] = useState<{ title?: string; due_at?: string }>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function toggleField(field: UsedField) {
    setForm((current) => ({
      ...current,
      used_fields: current.used_fields.includes(field)
        ? current.used_fields.filter((item) => item !== field)
        : [...current.used_fields, field],
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const nextErrors = {
      title: form.title.trim() ? undefined : "Nhập tên công việc.",
      due_at: form.due_at ? undefined : "Chọn hạn hoàn thành.",
    };
    setErrors(nextErrors);
    if (nextErrors.title || nextErrors.due_at) return;
    const dueDate = new Date(form.due_at);
    if (!Number.isFinite(dueDate.getTime())) {
      setErrors({ due_at: "Hạn hoàn thành không hợp lệ." });
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_id: eventId,
          title: form.title.trim(),
          description: form.description.trim() || null,
          department: form.department,
          assignee_id: form.assignee_id || null,
          due_at: dueDate.toISOString(),
          used_fields: form.used_fields,
          requires_approval: form.requires_approval,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 401) throw new Error("Bạn cần đăng nhập trước khi tạo thẻ.");
        throw new Error(typeof body?.error === "string" ? body.error : "Không thể tạo thẻ. Hãy thử lại.");
      }
      setForm(emptyForm);
      setErrors({});
      setOpen(false);
      setMessage("Đã tạo thẻ và lưu vào sự kiện.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        className="btn primary"
        aria-label="Tạo thẻ"
        onClick={() => {
          setMessage("");
          setOpen(true);
        }}
        type="button"
      >
        <Plus />
        Tạo thẻ
      </button>
      {message && <span className="hint" role="status">{message}</span>}
      {open && (
        <Modal title="Tạo thẻ công việc" close={() => !busy && setOpen(false)} locked={busy}>
          <form onSubmit={submit} noValidate>
            <label>
              Tên việc <span aria-hidden="true">*</span>
              <input
                autoFocus
                aria-invalid={!!errors.title}
                aria-describedby={errors.title ? "task-title-error" : undefined}
                className="field"
                onChange={(event) => {
                  setForm((current) => ({ ...current, title: event.target.value }));
                  if (event.target.value.trim()) setErrors((current) => ({ ...current, title: undefined }));
                }}
                value={form.title}
              />
              {errors.title && <small className="formError" id="task-title-error">{errors.title}</small>}
            </label>
            <label>
              Mô tả
              <textarea
                className="field"
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                rows={3}
                value={form.description}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                Ban
                <select
                  className="field"
                  onChange={(event) => setForm((current) => ({ ...current, department: event.target.value as Department }))}
                  value={form.department}
                >
                  <option value="event">Sự kiện</option>
                  <option value="media">Truyền thông</option>
                  <option value="tech">Kỹ thuật</option>
                </select>
              </label>
              <label>
                Người phụ trách
                <select
                  className="field"
                  onChange={(event) => setForm((current) => ({ ...current, assignee_id: event.target.value }))}
                  value={form.assignee_id}
                >
                  <option value="">Chưa giao</option>
                  {members.map((member) => (
                    <option key={member.id} disabled={member.assignable === false} value={member.id}>
                      {member.name}{member.assignable === false ? " · chưa liên kết tài khoản" : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Hạn hoàn thành <span aria-hidden="true">*</span>
              <input
                aria-invalid={!!errors.due_at}
                aria-describedby={errors.due_at ? "task-due-error" : undefined}
                className="field"
                onChange={(event) => {
                  setForm((current) => ({ ...current, due_at: event.target.value }));
                  if (event.target.value) setErrors((current) => ({ ...current, due_at: undefined }));
                }}
                type="datetime-local"
                value={form.due_at}
              />
              {errors.due_at && <small className="formError" id="task-due-error">{errors.due_at}</small>}
            </label>
            <fieldset className="mb-4">
              <legend className="mb-2 text-sm font-medium">Thông tin sự kiện thẻ đang sử dụng</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {fieldChoices.map(({ key, label }) => (
                  <label className="inlinecheck" key={key}>
                    <input
                      checked={form.used_fields.includes(key)}
                      onChange={() => toggleField(key)}
                      type="checkbox"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="inlinecheck">
              <input
                checked={form.requires_approval}
                onChange={(event) => setForm((current) => ({ ...current, requires_approval: event.target.checked }))}
                type="checkbox"
              />
              Cần Lead duyệt trước khi hoàn tất
            </label>
            {error && <p className="formError" role="alert">{error}</p>}
            <div className="row mt-4">
              <button className="btn" disabled={busy} onClick={() => setOpen(false)} type="button">Hủy</button>
              <button className="btn primary" disabled={busy} type="submit">
                {busy ? "Đang lưu…" : "Tạo thẻ"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
