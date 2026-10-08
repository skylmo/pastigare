import Link from "next/link";
import { isStaff, eventScope } from "@/lib/domain";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { SignOut } from "./forms";
import { Navigation, EventNavigation } from "./navigation";
import { Brand } from "./brand";
export async function Shell({
  children,
  allowIncomplete = false,
  eventId = "",
  returnTo = "",
}: {
  children: React.ReactNode;
  allowIncomplete?: boolean;
  eventId?: string;
  returnTo?: string;
}) {
  const user = await currentUser(allowIncomplete),
    staff = isStaff(user),
    admin = user.role === "ADMIN";
  const events = staff
    ? await db.event.findMany({
        where: eventScope(user),
        orderBy: { opensAt: "desc" },
        include: { manager: true },
      })
    : [];
  const event = events.find((e) => e.id === eventId);
  const back =
    returnTo.startsWith("/admin/events?") || returnTo.startsWith("/admin?")
      ? returnTo
      : "/admin/events";
  return (
    <div
      className={`portal ${admin ? "admin-portal" : staff ? "manager-portal" : "society-portal"}`}
    >
      <header className="site-header">
        <Link className="brand" href="/">
          <Brand />
        </Link>
        <span className="identity">
          {user.society?.name || user.name}
          <strong>
            {admin ? "Amministrazione" : staff ? "Gestore" : "Società"}
          </strong>
        </span>
        <div className="header-actions">
          {user.role === "SOCIETY" && <Link href="/profile">Dati società</Link>}
          <SignOut />
        </div>
      </header>
      {staff && (
        <aside className="role-sidebar">
          {admin && <h2>Amministrazione</h2>}
          <Navigation admin={admin} eventId={event?.id} />
          {admin && (
            <div className="sidebar-brand">
              <Brand />
            </div>
          )}
        </aside>
      )}
      <main id="main-content">
        {event && (
          <section className="event-context" aria-label="Evento corrente">
            {admin && <Link href={back}>← Tutti gli eventi</Link>}
            <div className="section-head">
              <div>
                {event.logo && (
                  <img
                    className="event-logo"
                    src={`/api/events/${event.id}/logo`}
                    alt={`Logo di ${event.name}`}
                  />
                )}
                <strong>{event.name}</strong>
                <p className="help">
                  Gestore: {event.manager?.name || "Da assegnare"}
                  {admin ? " · Assistenza amministrazione" : ""}
                </p>
              </div>
              {events.length > 1 && (
                <form action="/admin" className="context-picker">
                  <label>
                    Cambia evento
                    <select name="event" defaultValue={event.id}>
                      {events.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="secondary">Apri</button>
                </form>
              )}
            </div>
            {admin && <EventNavigation eventId={event.id} />}
          </section>
        )}
        {children}
      </main>
    </div>
  );
}
