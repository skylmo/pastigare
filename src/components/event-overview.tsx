import Link from "next/link";
import { db } from "@/lib/db";
import { adminUser } from "@/lib/session";
import { Shell } from "./shell";
import {
  eventMatches,
  eventIssues,
  overviewCounts,
} from "@/lib/event-overview";
import { dateLabel, timeLabel } from "@/lib/format";
export async function EventOverview({
  values,
  list = false,
}: {
  values: Record<string, string>;
  list?: boolean;
}) {
  await adminUser();
  const [events, managers] = await Promise.all([
    db.event.findMany({
      orderBy: { opensAt: "desc" },
      include: {
        manager: true,
        days: { orderBy: { date: "asc" } },
        societies: true,
      },
    }),
    db.user.findMany({
      where: { role: "MANAGER" },
      orderBy: { name: "asc" },
      include: { _count: { select: { managedEvents: true } } },
    }),
  ]);
  const now = new Date(),
    counts = overviewCounts(events, managers),
    filtered = events.filter((e) => eventMatches(e, values, now));
  const pageSize = 12,
    page = Math.min(
      Math.max(1, Math.floor(Number(values.page)) || 1),
      Math.max(1, Math.ceil(filtered.length / pageSize)),
    ),
    visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const base = list ? "/admin/events" : "/admin",
    returnTo = `${base}?${new URLSearchParams(values)}`;
  const href = (e: { id: string }, edit = false) =>
    `${edit ? "/admin/settings" : "/admin"}?event=${e.id}&return=${encodeURIComponent(returnTo)}`;
  const periods = [
    ...new Set(events.flatMap((e) => e.days.map((d) => d.date.slice(0, 7)))),
  ].sort();
  const deadlines = events
    .filter((e) => e.status === "PUBLISHED" && e.closesAt >= now)
    .sort((a, b) => a.closesAt.getTime() - b.closesAt.getTime());
  const incomplete = events.filter((e) => eventIssues(e).length);
  const queryLink = (data: Record<string, string>) =>
    base + "?" + new URLSearchParams({ ...values, ...data });
  return (
    <Shell>
      <div className="overview-heading">
        <div>
          <h1>Tutti gli eventi</h1>
          <p>Organizza gli eventi e assegna i gestori.</p>
        </div>
        <Link href="/admin/settings?event=new" className="button">
          Nuovo evento
        </Link>
      </div>
      <div className="overview-stats" aria-label="Riepilogo eventi e accessi">
        <Link
          href={queryLink({ status: "PUBLISHED", page: "1" })}
          title="Eventi con stato Pubblicato, anche quando il menu è in preparazione"
        >
          <strong>{counts.published}</strong>Eventi pubblicati
        </Link>
        <Link href="/admin/managers" title="Gestori con accesso attivo">
          <strong>{counts.activeManagers}</strong>Gestori attivi
        </Link>
        <a
          href="#da-completare"
          title="Eventi con menu, società o accesso del gestore da completare; ogni evento è contato una sola volta"
        >
          <strong>{counts.incomplete}</strong>Da completare
        </a>
      </div>
      <div className="overview-layout">
        <div className="overview-main">
          <form className="overview-filters" action={base}>
            <label>
              Cerca evento o gestore
              <input
                name="q"
                type="search"
                defaultValue={values.q || ""}
                placeholder="Nome evento o gestore"
                maxLength={120}
              />
            </label>
            <label>
              Stato
              <select name="status" defaultValue={values.status || ""}>
                <option value="">Tutti gli stati</option>
                <option value="PUBLISHED">Pubblicato</option>
                <option value="DRAFT">In preparazione</option>
                <option value="CLOSED">Disabilitato</option>
                <option value="menu">Menu mancante</option>
                <option value="expired">Termine trascorso</option>
              </select>
            </label>
            <label>
              Periodo pasti
              <select name="period" defaultValue={values.period || ""}>
                <option value="">Tutti i periodi</option>
                {periods.map((month) => (
                  <option key={month} value={month}>
                    {new Date(month + "-01T12:00:00Z").toLocaleDateString(
                      "it-IT",
                      {
                        month: "long",
                        year: "numeric",
                        timeZone: "Europe/Rome",
                      },
                    )}
                  </option>
                ))}
              </select>
            </label>
            <button className="secondary">Filtra</button>
          </form>
          {visible.length ? (
            <div className="table-wrap">
              <table className="mobile-table event-table">
                <thead>
                  <tr>
                    <th>Evento</th>
                    <th>Gestore</th>
                    <th>Date pasti</th>
                    <th>Stato</th>
                    <th>Azioni</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <Link className="event-name" href={href(e, true)}>
                          {e.name}
                        </Link>
                        {e.description && (
                          <>
                            <br />
                            <small>{e.description}</small>
                          </>
                        )}
                      </td>
                      <td data-label="Gestore">
                        {e.manager?.name || "Da assegnare"}
                        {e.manager && !e.manager.active && (
                          <>
                            <br />
                            <span className="status CANCELLED">
                              Accesso disattivato
                            </span>
                          </>
                        )}
                      </td>
                      <td data-label="Date pasti">
                        {e.days.length
                          ? `${dateLabel(e.days[0].date)}${e.days.length > 1 ? " – " + dateLabel(e.days[e.days.length - 1].date) : ""}`
                          : "Da definire"}
                      </td>
                      <td data-label="Stato">
                        <div className="event-state">
                          <span
                            className={`status ${e.status === "PUBLISHED" ? "PAID" : e.status === "CLOSED" ? "CANCELLED" : ""}`}
                          >
                            {e.status === "PUBLISHED"
                              ? "Pubblicato"
                              : e.status === "CLOSED"
                                ? "Disabilitato"
                                : "In preparazione"}
                          </span>
                          {!e.days.length && (
                            <span className="status SUBMITTED">
                              Menu in preparazione
                            </span>
                          )}
                          {e.closesAt < now && <small>Termine trascorso</small>}
                        </div>
                      </td>
                      <td>
                        <Link className="button secondary" href={href(e, true)}>
                          Gestisci
                        </Link>
                        <br />
                        <Link className="row-link" href={href(e)}>
                          Apri ordini
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">
              <h2>
                {events.length
                  ? "Nessun evento corrisponde ai filtri"
                  : "Il tuo primo evento"}
              </h2>
              <p>
                {events.length
                  ? "Modifica la ricerca o ripristina l’elenco completo."
                  : "Crea un evento e assegnalo a un gestore. Menu e società si completano in seguito."}
              </p>
              <Link
                className="button secondary"
                href={events.length ? base : "/admin/settings?event=new"}
              >
                {events.length ? "Ripristina filtri" : "Nuovo evento"}
              </Link>
            </div>
          )}
          {filtered.length > 0 && (
            <div className="pagination">
              <span>
                {(page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, filtered.length)} di{" "}
                {filtered.length} eventi
              </span>
              {page > 1 && (
                <Link href={queryLink({ page: String(page - 1) })}>
                  Precedenti
                </Link>
              )}
              {page * pageSize < filtered.length && (
                <Link href={queryLink({ page: String(page + 1) })}>
                  Successivi
                </Link>
              )}
              {(values.q || values.status || values.period) && (
                <Link href={base}>Ripristina filtri</Link>
              )}
            </div>
          )}
          <section className="panel">
            <div className="section-head" style={{ marginTop: 0 }}>
              <h2>Gestori</h2>
              <Link href="/admin/managers">Vedi tutti ({managers.length})</Link>
            </div>
            <p className="help">Accessi e responsabilità degli eventi.</p>
            {managers.length ? (
              <div className="table-wrap">
                <table className="mobile-table">
                  <thead>
                    <tr>
                      <th>Nome / email</th>
                      <th>Eventi assegnati</th>
                      <th>Accesso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {managers.slice(0, 5).map((m) => (
                      <tr key={m.id}>
                        <td>
                          <Link href={`/admin/managers#gestore-${m.id}`}>
                            {m.name}
                          </Link>
                          <br />
                          <small>{m.email}</small>
                        </td>
                        <td data-label="Eventi assegnati">
                          {m._count.managedEvents}
                        </td>
                        <td data-label="Accesso">
                          <span
                            className={`status ${m.active ? "PAID" : "CANCELLED"}`}
                          >
                            {m.active ? "Attivo" : "Disattivato"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>
                Nessun gestore.{" "}
                <Link href="/admin/managers">Crea il primo accesso</Link>.
              </p>
            )}
            {managers.length > 5 && (
              <p className="help">
                Mostrati i primi 5 gestori. L’elenco completo è in Gestori.
              </p>
            )}
          </section>
        </div>
        <aside className="overview-aside">
          <section className="panel" id="da-completare">
            <h2>Da completare · {incomplete.length}</h2>
            <p className="help">
              Menu, società associate e accessi necessari per preparare gli
              eventi.
            </p>
            {incomplete.slice(0, 6).map((e) => (
              <Link className="task-link" key={e.id} href={href(e, true)}>
                <strong>{e.name}</strong>
                <small>{eventIssues(e).join(" · ")}</small>
              </Link>
            ))}
            {!incomplete.length && <p>Nessuna attività da completare.</p>}
            {incomplete.length > 6 && (
              <p className="help">
                Mostrati 6 di {incomplete.length} eventi.{" "}
                <Link href="/admin/events">Apri l’elenco completo</Link>.
              </p>
            )}
          </section>
          <section className="panel">
            <h2>Prossime scadenze</h2>
            <p className="help">
              Termine delle prenotazioni degli eventi pubblicati, ora italiana.
            </p>
            {deadlines.slice(0, 5).map((e) => (
              <Link className="deadline-row" key={e.id} href={href(e, true)}>
                <span className="deadline-date">
                  <strong>
                    {e.closesAt.toLocaleDateString("it-IT", {
                      day: "2-digit",
                      timeZone: "Europe/Rome",
                    })}
                  </strong>
                  {e.closesAt.toLocaleDateString("it-IT", {
                    month: "short",
                    timeZone: "Europe/Rome",
                  })}
                </span>
                <span>
                  {e.name}
                  <small>{timeLabel(e.closesAt)}</small>
                </span>
              </Link>
            ))}
            {!deadlines.length && <p>Nessuna scadenza futura.</p>}
            {deadlines.length > 5 && (
              <p className="help">
                Mostrate le prime 5 di {deadlines.length} scadenze.
              </p>
            )}
          </section>
        </aside>
      </div>
    </Shell>
  );
}
