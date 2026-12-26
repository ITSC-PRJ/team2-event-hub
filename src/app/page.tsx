import { EventList } from "@/components/event-list";
import { EventMessage } from "@/components/event-ui";
import { listEvents } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const result = await listEvents();
  if (!result.ok) return <EventMessage reason={result.reason} />;
  return <EventList events={result.data} />;
}
