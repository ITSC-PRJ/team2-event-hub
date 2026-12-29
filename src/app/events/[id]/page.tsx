import { Suspense } from "react";
import { notFound } from "next/navigation";
import { EventBoard } from "@/components/event-board";
import { CreateTaskForm } from "@/components/create-task-form";
import { EventMessage } from "@/components/event-ui";
import { groupEvent } from "@/lib/mastersheet";
import { getEvent, eventChoices } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const [result, choices] = await Promise.all([getEvent(id), eventChoices()]);
  if (!result.ok) return <EventMessage reason={result.reason} />;
  if (!result.data) notFound();

  const { event, tasks, members } = result.data;
  return (
    <Suspense fallback={<p role="status">Đang mở bảng công việc…</p>}>
      <EventBoard
        key={id}
        viewerId={result.data.viewerId}
        initial={groupEvent(event, tasks, members)}
        choices={choices.ok ? choices.data : [event]}
        createTask={<CreateTaskForm eventId={event.id} members={members} />}
      />
    </Suspense>
  );
}
