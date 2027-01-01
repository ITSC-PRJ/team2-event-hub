"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, CheckCircle2, LifeBuoy, MinusCircle } from "lucide-react";
import { IMPACT_RESPONSE_LABELS } from "@/lib/notifications";
import type { BoardTask } from "@/lib/event-view";
import type { ImpactResponse, Task } from "@/types/database";
import "./notifications.css";

type TaskImpactPanelProps = {
  eventId: string;
  task: BoardTask;
  canRespond: boolean;
  onUpdated: (updated: Task) => void;
};

export function TaskImpactPanel({
  eventId,
  task,
  canRespond,
  onUpdated,
}: TaskImpactPanelProps) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  async function submitResponse(responseChoice: ImpactResponse) {
    if (busy) return;
    setError("");
    setFeedback("");
    setBusy(true);
    try {
      const response = await fetch(
        `/api/events/${encodeURIComponent(eventId)}/impact`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            task_id: task.id,
            response: responseChoice,
            expected_change_version: task.change_version ?? 0,
            note: responseChoice === "need_help" ? note.trim() : "",
          }),
        },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error || "Không lưu được phản hồi.");
      }
      const updated = body?.data as Task;
      setFeedback(`Đã lưu phản hồi: ${IMPACT_RESPONSE_LABELS[responseChoice]}.`);
      if (responseChoice === "need_help") setNote("");
      onUpdated(updated);
      router.refresh();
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

  return (
    <div className="impact-box">
      {task.impact_response ? (
        <p className="impact-status">
          Phản hồi hiện tại:{" "}
          <strong>{IMPACT_RESPONSE_LABELS[task.impact_response]}</strong>
        </p>
      ) : (
        task.needs_review &&
        !canRespond && (
          <p className="impact-status">
            Trạng thái rà soát: <strong>Chưa có phản hồi từ người phụ trách.</strong>
          </p>
        )
      )}

      {canRespond && task.needs_review && (
        <>
          <div className="impact-actions">
            <button
              type="button"
              disabled={busy}
              onClick={() => submitResponse("updated")}
              className="impact-btn updated"
            >
              <CheckCircle2 />
              Đã cập nhật
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => submitResponse("not_affected")}
              className="impact-btn not-affected"
            >
              <MinusCircle />
              Không bị ảnh hưởng
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => submitResponse("need_help")}
              className="impact-btn need-help"
            >
              <LifeBuoy />
              Cần hỗ trợ
            </button>
          </div>

          <input
            type="text"
            className="field"
            value={note}
            disabled={busy}
            placeholder="Ghi chú ngắn nếu cần hỗ trợ (tùy chọn)"
            onChange={(e) => setNote(e.target.value)}
          />
        </>
      )}

      {error && (
        <p className="impact-error" role="alert">
          <AlertCircle />
          <span>{error}</span>
        </p>
      )}
      {feedback && (
        <p className="impact-feedback" role="status">
          {feedback}
        </p>
      )}
    </div>
  );
}
