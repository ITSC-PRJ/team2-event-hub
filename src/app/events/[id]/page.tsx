import { notFound } from "next/navigation";
import { EventBoard } from "@/components/event-board";
import { EventMessage } from "@/components/event-ui";
import { getEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const result = await getEvent(id);
  if (!result.ok) return <EventMessage reason={result.reason} />;
  if (!result.data) notFound();

  return <EventBoard key={id} {...result.data} />;
}
