import Link from "next/link";
import { EventOverview } from "@/components/event-overview";
import { staffContext } from "@/lib/staff-context";
import { eventScope, societyScope } from "@/lib/domain";
import { staffUser } from "@/lib/session";
import { report } from "@/lib/reports";
import { db } from "@/lib/db";
import { Shell } from "@/components/shell";
import { Filters } from "@/components/filters";
import { money, statusLabel } from "@/lib/format";
import { NewBooking } from "@/components/new-booking";
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const a = await staffUser(),
    raw = await searchParams;
  if (a.role === "ADMIN" && !raw.event) return <EventOverview values={raw} />;
  const { values: p, event, events: assigned } = await staffContext(a, raw);
  if (!assigned.length)
    return (
      <Shell>
        <h1>Eventi assegnati</h1>
        <p className="empty">
          Nessun evento assegnato. L’amministrazione deve assegnarti un evento
          per iniziare.
        </p>
      </Shell>
    );
  const r = await report(a, p.event, p.day, p.society);
  const [events, societies] = await Promise.all([
    db.event.findMany({
      where: { ...eventScope(a), days: { some: {} } },
      orderBy: { opensAt: "desc" },
      include: { societies: { include: { society: true } } },
    }),
    db.society.findMany({
      where: { ...societyScope(a), active: true },
      orderBy: { name: "asc" },
    }),
  ]);
  const due = r.bookings
      .filter((b) => ["SUBMITTED", "PAID"].includes(b.status))
      .reduce((n, b) => n + b.total, 0),
    paid = r.bookings
      .filter((b) => b.status === "PAID")
      .reduce((n, b) => n + b.total, 0);
  return (
    <Shell eventId={event?.id} returnTo={p.return}>
      <h1>Ordini e pagamenti</h1>
      {event && (!event.days.length || !event.societies.length) && (
        <p className="notice">
          Preparazione evento: {!event.days.length ? "menu da completare" : ""}
          {!event.days.length && !event.societies.length ? " · " : ""}
          {!event.societies.length ? "società da associare" : ""}.{" "}
          <Link href={`/admin/settings?event=${event.id}`}>
            Completa la configurazione
          </Link>
        </p>
      )}
      <Filters values={p} />
      <div className="summary">
        <span>{r.kitchen.length} pasti prenotati</span>
        <span>{r.paid} pagati</span>
        <span>{r.collected} ritirati</span>
      </div>
      <p>
        Dovuto: <strong>{money(due)}</strong> · Confermato:{" "}
        <strong>{money(paid)}</strong> · Da verificare:{" "}
        <strong>{money(due - paid)}</strong>
      </p>
      {p.day && (
        <p className="help">
          Gli importi si riferiscono all’intera prenotazione, su tutte le
          giornate.
        </p>
      )}
      <div className="table-wrap">
        <table className="mobile-table">
          <thead>
            <tr>
              <th>Società / evento</th>
              <th>Stato</th>
              <th>Pasti</th>
              <th className="numeric">Totale prenotazione</th>
            </tr>
          </thead>
          <tbody>
            {r.bookings.map((b) => (
              <tr key={b.id}>
                <td>
                  <Link
                    href={
                      "/bookings/" +
                      b.id +
                      "?" +
                      new URLSearchParams({
                        back: "/admin?" + new URLSearchParams(p),
                        ...(p.day ? { day: p.day } : {}),
                      })
                    }
                  >
                    {b.society.name}
                  </Link>
                  <br />
                  <small>
                    {b.event.name} · {b.code}
                  </small>
                </td>
                <td data-label="Stato">
                  <span className={"status " + b.status}>
                    {statusLabel[b.status]}
                  </span>
                </td>
                <td data-label="Pasti">
                  {b.meals.filter((m) => !p.day || m.dayId === p.day).length}
                </td>
                <td data-label="Totale" className="numeric">
                  {money(b.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!r.bookings.length && <p className="empty">Nessuna prenotazione.</p>}
      <details className="panel">
        <summary>Inserisci per una società</summary>
        <NewBooking
          currentEvent={event?.id}
          events={events.map((e) => ({
            id: e.id,
            name: e.name,
            societies: e.societies
              .filter((x) => x.society.active)
              .map((x) => ({ id: x.society.id, name: x.society.name })),
          }))}
        />
      </details>
      {societies.filter((s) => !r.bookings.some((b) => b.societyId === s.id))
        .length > 0 && (
        <details>
          <summary>Società senza prenotazione nei filtri selezionati</summary>
          <ul>
            {societies
              .filter((s) => !r.bookings.some((b) => b.societyId === s.id))
              .map((s) => (
                <li key={s.id}>{s.name}</li>
              ))}
          </ul>
        </details>
      )}
    </Shell>
  );
}
