import { notFound } from "next/navigation";
import { db } from "./db";
import { Actor, eventScope } from "./domain";
export async function staffContext(
  actor: Actor,
  values: Record<string, string>,
) {
  const events = await db.event.findMany({
    where: eventScope(actor),
    orderBy: { opensAt: "desc" },
    include: { days: true, societies: true },
  });
  if (values.event && !events.some((e) => e.id === values.event)) notFound();
  const event = values.event
    ? events.find((e) => e.id === values.event)
    : actor.role === "MANAGER"
      ? events[0]
      : undefined;
  const p = { ...values };
  if (event) {
    p.event = event.id;
    if (p.day && !event.days.some((d) => d.id === p.day)) delete p.day;
    if (p.society && !event.societies.some((s) => s.societyId === p.society))
      delete p.society;
  }
  return { values: p, event, events };
}
