import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CreateTaskForm } from "@/components/create-task-form";
import { EventBoard } from "@/components/event-board";
import { EventChangeModal } from "@/components/event-change-modal";
import { EventMessage } from "@/components/event-ui";
import { NotificationBell } from "@/components/notification-bell";
import { groupEvent } from "@/lib/mastersheet";
import { getEvent, eventChoices } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const [result, choices] = await Promise.all([getEvent(id), eventChoices()]);
  if (!result.ok) return <EventMessage reason={result.reason} />;
  if (!result.data) notFound();

  const { event, tasks, members, viewerId, authUserId, viewerRole } = result.data;
  const canEditEvent = viewerRole === "event_lead";

  return (
    <Suspense fallback={<p role="status">Đang mở bảng công việc…</p>}>
      <EventBoard
        key={id}
        viewerId={viewerId}
        initial={groupEvent(event, tasks, members)}
        choices={choices.ok ? choices.data : [event]}
        createTask={<CreateTaskForm eventId={event.id} members={members} />}
        notificationBell={<NotificationBell initialUserId={authUserId} />}
        editEvent={
          <EventChangeModal
            event={{
              id: event.id,
              title: event.title,
              event_date: event.event_date,
              start_time: event.start_time,
              location: event.location,
              speaker: event.speaker ?? null,
            }}
            canEdit={canEditEvent}
            isAuthenticated={Boolean(authUserId)}
          />
        }
      />
    </Suspense>
  );
}
