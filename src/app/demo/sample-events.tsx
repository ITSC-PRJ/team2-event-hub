"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { EventBoard } from "@/components/event-board";
import { EventList } from "@/components/event-list";
import { summarize } from "@/lib/event-view";
import type { Sheet } from "@/lib/mastersheet";
import fixture from "./workshops.json";

const examples = (fixture as Sheet[]).map((sheet): Sheet => ({
  ...sheet,
  members: sheet.members.map((m) => (m.id === "Gia Hội" ? { ...m, role: "event_lead" } : m)),
}));

// Same React components as the live routes. This route never uses the Supabase client.
export function Demo() {
  const params = useSearchParams();
  const [boards, setBoards] = useState<Sheet[]>(examples);
  const selected = boards.find((b) => b.event.id === params.get("event"));
  if (!selected) return <EventList demo events={boards.map((b) => summarize(b.event, b.tasks))} />;
  const initial = examples.find((b) => b.event.id === selected.event.id)!;
  return (
    <EventBoard
      key={initial.event.id}
      initial={initial}
      sample={selected}
      choices={boards.map((b) => b.event)}
      onSampleChange={(next) =>
        setBoards((prev) => prev.map((b) => (b.event.id === next.event.id ? next : b)))
      }
    />
  );
}
