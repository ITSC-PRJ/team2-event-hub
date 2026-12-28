"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, CheckCircle2, LifeBuoy, MinusCircle } from "lucide-react";
import { IMPACT_RESPONSE_LABELS } from "@/lib/notifications";
import type { BoardTask } from "@/lib/event-view";
import type { ImpactResponse, Task } from "@/types/database";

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
    <div className="mt-2 space-y-2">
      {task.impact_response && (
        <p className="text-xs font-medium text-amber-900">
          Phản hồi hiện tại:{" "}
          <strong>{IMPACT_RESPONSE_LABELS[task.impact_response]}</strong>
        </p>
      )}

      {canRespond && task.needs_review && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => submitResponse("updated")}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Đã cập nhật
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => submitResponse("not_affected")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              <MinusCircle className="h-3.5 w-3.5" />
              Không bị ảnh hưởng
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => submitResponse("need_help")}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200 disabled:opacity-50"
            >
              <LifeBuoy className="h-3.5 w-3.5" />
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
        </div>
      )}

      {error && (
        <p className="flex items-start gap-1 text-xs font-medium text-rose-700" role="alert">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
      {feedback && (
        <p className="text-xs font-medium text-emerald-700" role="status">
          {feedback}
        </p>
      )}
    </div>
  );
}
