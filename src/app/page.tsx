import { EventList } from "@/components/event-list";
import { EventMessage } from "@/components/event-ui";
import { NotificationBell } from "@/components/notification-bell";
import { getAuthUserId, listEvents } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [result, authUserId] = await Promise.all([
    listEvents(),
    getAuthUserId(),
  ]);
  if (!result.ok) return <EventMessage reason={result.reason} />;
  return (
    <EventList
      events={result.data}
      notificationBell={<NotificationBell initialUserId={authUserId} />}
    />
  );
}
