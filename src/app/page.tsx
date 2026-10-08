import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { Shell } from "@/components/shell";
import { ActionForm, Hidden } from "@/components/forms";
import { operationAction } from "./actions";
import { money, statusLabel, timeLabel, countLabel } from "@/lib/format";
export const dynamic = "force-dynamic";
export default async function Home() {
  const user = await currentUser();
  if (user.role === "ADMIN" || user.role === "MANAGER") redirect("/admin");
  const events = await db.event.findMany({
    where: {
      OR: [
        { societies: { some: { societyId: user.societyId! } } },
        { bookings: { some: { societyId: user.societyId! } } },
      ],
    },
    orderBy: { opensAt: "desc" },
    include: {
      societies: { where: { societyId: user.societyId! } },
      _count: { select: { days: true } },
      bookings: {
        where: { societyId: user.societyId! },
        orderBy: { createdAt: "desc" },
        include: { _count: { select: { meals: true } } },
      },
    },
  });
  return (
    <Shell>
      <div className="page-heading">
        <h1>I tuoi ordini</h1>
      </div>
      {!events.length && (
        <p className="empty">
          Nessun evento disponibile. Chiedi al gestore di associare la tua
          società all’evento.
        </p>
      )}
      {events.map((e) => {
        const draft = e.bookings.find((b) => b.status === "DRAFT"),
          paid = e.bookings.filter((b) => b.status === "PAID"),
          due = e.bookings
            .filter((b) => b.status === "SUBMITTED")
            .reduce((n, b) => n + b.total, 0),
          open =
            e.status === "PUBLISHED" &&
            e.closesAt >= new Date() &&
            e.societies.length > 0 &&
            e._count.days > 0;
        return (
          <section key={e.id} className="event-orders">
            <div className="section-head">
              <div>
                {e.logo && (
                  <img
                    className="event-logo"
                    src={`/api/events/${e.id}/logo`}
                    alt={`Logo di ${e.name}`}
                  />
                )}
                <h2>{e.name}</h2>
                <p className="muted">Ordini entro il {timeLabel(e.closesAt)}</p>
              </div>
              {draft ? (
                <Link className="button" href={"/bookings/" + draft.id}>
                  Continua la bozza
                </Link>
              ) : open ? (
                <ActionForm action={operationAction}>
                  <Hidden name="op" value="create" />
                  <Hidden name="eventId" value={e.id} />
                  <button>
                    {e.bookings.length
                      ? "Aggiungi un ordine"
                      : "Crea prenotazione"}
                  </button>
                </ActionForm>
              ) : (
                <span className="status">
                  {!e.societies.length
                    ? "Società non associata"
                    : e.status !== "PUBLISHED"
                      ? "Evento disabilitato"
                      : e.closesAt < new Date()
                        ? "Prenotazioni scadute"
                        : "Menu in preparazione"}
                </span>
              )}
            </div>
            {e.bookings.length > 0 && (
              <>
                <div className="order-balance">
                  <div>
                    <span>Già pagato</span>
                    <strong>
                      {money(paid.reduce((n, b) => n + b.total, 0))}
                    </strong>
                  </div>
                  <div>
                    <span>Da pagare per i nuovi ordini</span>
                    <strong>{money(due)}</strong>
                  </div>
                  {paid.length > 0 && (
                    <a
                      className="button secondary"
                      href={`/api/bookings/${paid[0].id}/tickets?all=1`}
                    >
                      Tutti i tagliandi PDF
                    </a>
                  )}
                </div>
                <div className="table-wrap">
                  <table className="mobile-table">
                    <thead>
                      <tr>
                        <th>Ordine</th>
                        <th>Stato</th>
                        <th>Pasti</th>
                        <th>Importo</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {e.bookings.map((b) => (
                        <tr key={b.id}>
                          <td>
                            <strong>{b.code}</strong>
                            <br />
                            <small>{timeLabel(b.createdAt)}</small>
                          </td>
                          <td>
                            <span className={"status " + b.status}>
                              {statusLabel[b.status]}
                            </span>
                          </td>
                          <td>
                            {countLabel(b._count.meals, "pasto", "pasti")}
                          </td>
                          <td>{money(b.total)}</td>
                          <td>
                            <Link
                              className="row-link"
                              href={"/bookings/" + b.id}
                            >
                              {b.status === "DRAFT"
                                ? "Compila"
                                : b.ticketsReleased
                                  ? "Apri tagliandi"
                                  : "Apri ordine"}
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {!e.bookings.length && (
              <p className="empty">Nessun ordine per questo evento.</p>
            )}
            {paid.length > 0 && open && (
              <p className="help">
                Puoi aggiungere altri pasti: pagherai soltanto l’importo del
                nuovo ordine.
              </p>
            )}
          </section>
        );
      })}
    </Shell>
  );
}
