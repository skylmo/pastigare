"use client";
import Link from "next/link";
import { useState } from "react";
import { ActionForm, Hidden } from "./forms";
import { operationAction } from "@/app/actions";

export function NewBooking({
  events,
  currentEvent = "",
}: {
  currentEvent?: string;
  events: {
    id: string;
    name: string;
    societies: { id: string; name: string }[];
  }[];
}) {
  const [eventId, setEventId] = useState(
    events.some((e) => e.id === currentEvent)
      ? currentEvent
      : events[0]?.id || "",
  );
  const event = events.find((e) => e.id === eventId);
  if (!events.length)
    return (
      <p>
        Per iniziare,{" "}
        <Link href="/admin/settings">crea un evento e aggiungi il menu</Link>.
      </p>
    );
  return (
    <ActionForm action={operationAction}>
      <Hidden name="op" value="create" />
      <div className="grid">
        <label>
          Evento
          <select
            name="eventId"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
          >
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Società associata
          <select
            key={eventId}
            name="societyId"
            required
            disabled={!event?.societies.length}
          >
            {event?.societies.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!event?.societies.length && (
        <p>
          <Link
            href={`/admin/settings?event=${eventId}&edit=1#modifica-evento`}
          >
            Associa almeno una società all’evento
          </Link>
          .
        </p>
      )}
      <p>
        <button disabled={!event?.societies.length}>Apri prenotazione</button>
      </p>
    </ActionForm>
  );
}
