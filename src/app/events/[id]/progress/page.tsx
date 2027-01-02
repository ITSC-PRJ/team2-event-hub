import Link from "next/link";
import { notFound } from "next/navigation";
import { ListChecks, Table2 } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { EventMessage } from "@/components/event-ui";
import { EventProgress } from "@/components/event-progress";
import { eventChoices, getEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function EventProgressPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();

  const [result, choices] = await Promise.all([getEvent(id), eventChoices()]);
  if (!result.ok) return <EventMessage reason={result.reason} />;
  if (!result.data) notFound();

  const { event, tasks } = result.data;
  return (
    <Navbar
      current={event}
      choices={choices.ok ? choices.data : [event]}
      menu={
        <>
          <Link className="side-link" href={`/events/${event.id}`}>
            <Table2 /> Bảng phân công
          </Link>
          <Link className="side-link on" href={`/events/${event.id}/progress`}>
            <ListChecks /> Tiến độ theo ban
          </Link>
        </>
      }
    >
      <EventProgress event={event} initialTasks={tasks} />
    </Navbar>
  );
}
