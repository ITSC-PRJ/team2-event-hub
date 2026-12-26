"use client";

import { EventMessage } from "@/components/event-ui";

export default function ErrorPage() {
  return <EventMessage reason="request" />;
}
