"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { EventBoard } from "@/components/event-board";
import { EventList } from "@/components/event-list";
import { summarize } from "@/lib/event-view";
import type { Sheet } from "@/lib/mastersheet";
import fixture from "./workshops.json";
import { demoHandoff } from "./demo-handoff";
import { reconcileHandoffs } from "@/lib/task-handoff";
import { isPostReady } from "@/types/database";

const examples = (fixture as Sheet[]).map((sheet): Sheet => ({
  ...sheet,
  members: sheet.members.map((m) => (m.id === "Gia Hội" ? { ...m, role: "event_lead" } : m)),
}));

// Same React components as the live routes. This route never uses the Supabase client.
export function Demo() {
  const params = useSearchParams();
  const [boards, setBoards] = useState<Sheet[]>(examples);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [defaults, setDefaults] = useState(examples);
  const storageKey = (id: string) => "eventflow:demo:v8:" + id;
  useEffect(() => {
    const fresh = examples.map((sheet) => demoHandoff(sheet, window.location.origin));
    setDefaults(fresh);
    setBoards(
      fresh.map((b) => {
        try {
          const data = sessionStorage.getItem(storageKey(b.event.id));
          if (data) {
            const saved = JSON.parse(data);
            if (
              saved?.event?.id === b.event.id &&
              Array.isArray(saved.tasks) &&
              Array.isArray(saved.sections) &&
              Array.isArray(saved.members)
            )
              return {
                ...saved,
                tasks: reconcileHandoffs(saved.tasks, saved.tasks, b.event.id, isPostReady),
              };
          }
        } catch {
          setStorageError(true);
        }
        return { ...b, tasks: reconcileHandoffs(b.tasks, b.tasks, b.event.id, isPostReady) };
      }),
    );
    setLoaded(true);
  }, []);
  if (!loaded) return <p>Đang mở dữ liệu mẫu…</p>;
  const selected = boards.find((b) => b.event.id === params.get("event"));
  if (!selected) return <EventList demo events={boards.map((b) => summarize(b.event, b.tasks))} />;
  const initial = defaults.find((b) => b.event.id === selected.event.id)!;
  return (
    <>
      {storageError && <p role="alert">Không lưu được phiên mẫu. Thay đổi mới có thể mất khi tải lại.</p>}
      <EventBoard
        key={initial.event.id}
        initial={initial}
        sample={selected}
        choices={boards.map((b) => b.event)}
        onSampleChange={(next) => {
          try {
            if (next === initial) {
              sessionStorage.removeItem(storageKey(next.event.id));
              for (const key of Object.keys(sessionStorage))
                if (
                  ["compose", "discussion", "role"].some((area) =>
                    key.startsWith("eventflow:" + area + ":demo:" + next.event.id + ":"),
                  )
                )
                  sessionStorage.removeItem(key);
            } else sessionStorage.setItem(storageKey(next.event.id), JSON.stringify(next));
          } catch {
            setStorageError(true);
          }
          setBoards((prev) => prev.map((b) => (b.event.id === next.event.id ? next : b)));
        }}
      />
    </>
  );
}
