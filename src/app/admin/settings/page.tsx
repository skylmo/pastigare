import Link from "next/link";
import { notFound } from "next/navigation";
import { RefreshManagers } from "@/components/refresh-managers";
import { eventScope, societyScope } from "@/lib/domain";
import { staffUser } from "@/lib/session";
import { db } from "@/lib/db";
import { Shell } from "@/components/shell";
import { ActionForm, Hidden } from "@/components/forms";
import { DayEditor } from "@/components/day-editor";
import { PersistentDetails } from "@/components/persistent-details";
import { PasswordField } from "@/components/password-field";
import { RegistrationLink } from "@/components/registration-link";
import {
  eventAction,
  eventSocietiesAction,
  eventBankAction,
  eventLogoAction,
  societyAction,
  deleteEventAction,
} from "@/app/actions";
import { dateLabel, utcToRomeInput, money, countLabel } from "@/lib/format";
export default async function Settings({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const actor = await staffUser();
  const admin = actor.role === "ADMIN";
  const p = await searchParams,
    section = p.section === "societies" ? "societies" : "events";
  const [events, societies, managers] = await Promise.all([
    db.event.findMany({
      where: eventScope(actor),
      orderBy: { opensAt: "desc" },
      include: {
        manager: true,
        societies: true,
        _count: { select: { bookings: true } },
        days: {
          orderBy: { date: "asc" },
          include: {
            categories: {
              orderBy: { position: "asc" },
              include: { options: true },
            },
          },
        },
      },
    }),
    db.society.findMany({
      where: societyScope(actor),
      orderBy: { name: "asc" },
      include: {
        user: true,
        events: { include: { event: true } },
        _count: { select: { bookings: true } },
      },
    }),
    admin
      ? db.user.findMany({
          where: { role: "MANAGER" },
          orderBy: { name: "asc" },
        })
      : [],
  ]);
  if (p.event && p.event !== "new" && !events.some((e) => e.id === p.event))
    notFound();
  if (!admin && p.event === "new") notFound();
  const event =
    p.event === "new"
      ? undefined
      : events.find((e) => e.id === p.event) || events[0];
  const canEditSociety = (s: (typeof societies)[number]) =>
    admin ||
    (s.managerId === actor.id &&
      s.events.every((x) => x.event.managerId === actor.id));
  return (
    <Shell
      eventId={section === "events" ? event?.id : undefined}
      returnTo={p.return}
    >
      <div className="page-heading">
        <h1>
          {section === "societies"
            ? "Società e accessi"
            : event
              ? admin
                ? "Configurazione evento"
                : "Menu e società"
              : admin
                ? "Nuovo evento"
                : "Eventi assegnati"}
        </h1>
      </div>
      <div className="section-tabs">
        <Link
          aria-current={section === "events" ? "page" : undefined}
          href={event ? `/admin/settings?event=${event.id}` : "/admin/settings"}
        >
          {admin ? "Eventi e menu" : "Menu e società"}
        </Link>
        <Link
          aria-current={section === "societies" ? "page" : undefined}
          href={
            event
              ? `/admin/settings?section=societies&event=${event.id}`
              : "/admin/settings?section=societies"
          }
        >
          Società e accessi
        </Link>
      </div>
      {p.saved === "1" && event && (
        <p className="success" role="status">
          Evento salvato. Prossimi passi: associa le società e configura le
          giornate del menu.{" "}
          <Link href={`/admin?event=${event.id}`}>Apri ordini e pagamenti</Link>
        </p>
      )}
      {section === "events" ? (
        <>
          {event && (
            <section className="panel">
              <h2>Iscrizione autonoma delle società</h2>
              <p>
                Invia questo link alle società: potranno creare il proprio
                accesso e iscriversi direttamente a {event.name}, oppure usare
                un accesso esistente.
              </p>
              {process.env.BETTER_AUTH_URL ? (
                <RegistrationLink
                  url={new URL(
                    `/register?token=${encodeURIComponent(event.registrationToken)}`,
                    process.env.BETTER_AUTH_URL,
                  ).toString()}
                />
              ) : (
                <p className="error">
                  Configura BETTER_AUTH_URL con l’indirizzo pubblico del sito
                  per ottenere il link.
                </p>
              )}
              <p className="help">
                Il link funziona quando l’evento è pubblicato, il gestore è
                attivo e la scadenza delle prenotazioni non è trascorsa. Per
                rimuovere una società dall’evento, togli la spunta in Società
                associate e salva. Gli ordini precedenti restano consultabili.
              </p>
            </section>
          )}
          <div className="section-head">
            <h2>
              {event?.name || (admin ? "Nuovo evento" : "Eventi assegnati")}
            </h2>
            {admin && event && (
              <a
                className="button secondary"
                href={`?event=${event.id}&edit=1${p.return ? "&return=" + encodeURIComponent(p.return) : ""}#modifica-evento`}
              >
                Modifica evento
              </a>
            )}
            {admin && (
              <Link
                className="button secondary"
                href="/admin/settings?event=new"
              >
                Nuovo evento
              </Link>
            )}
          </div>
          {events.length > 0 && (
            <form key={event?.id || "new"} className="event-picker toolbar">
              <label>
                Evento
                <select name="event" defaultValue={event?.id || "new"}>
                  {admin && <option value="new">Nuovo evento</option>}
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </label>
              <button className="secondary">Apri evento</button>
            </form>
          )}
          {event && (
            <p className="help">
              {event.status === "CLOSED"
                ? "Evento disabilitato"
                : event.status === "DRAFT"
                  ? "Evento in preparazione"
                  : "Evento pubblicato"}{" "}
              ·{" "}
              {countLabel(
                event.societies.length,
                "società associata",
                "società associate",
              )}
              .{" "}
              {event.status === "CLOSED"
                ? "Le società non possono inserire nuovi ordini."
                : event.closesAt < new Date()
                  ? admin
                    ? "La scadenza delle prenotazioni è trascorsa: puoi modificarla nell’evento."
                    : "La scadenza delle prenotazioni è trascorsa. Contatta l’admin per modificarla."
                  : event.days.length === 0
                    ? "Aggiungi una giornata con il menu per consentire le prenotazioni."
                    : "Le società associate possono prenotare fino alla scadenza."}
            </p>
          )}
          {admin && (
            <details
              id="modifica-evento"
              className="panel event-details"
              open={!event || p.edit === "1"}
            >
              <summary>
                {event ? "Modifica evento, società e bonifico" : "Crea evento"}
              </summary>
              <ActionForm key={event?.id || "new"} action={eventAction}>
                {event && <Hidden name="id" value={event.id} />}
                {p.return && <Hidden name="return" value={p.return} />}
                <div className="form-section">
                  {admin ? (
                    <label>
                      Gestore assegnato
                      <select
                        name="managerId"
                        defaultValue={event?.managerId || ""}
                        required
                      >
                        <option value="">Seleziona un gestore</option>
                        {managers
                          .filter((m) => m.active || m.id === event?.managerId)
                          .map((m) => (
                            <option
                              key={m.id}
                              value={m.id}
                              disabled={!m.active && m.id !== event?.managerId}
                            >
                              {m.name} · {m.email}
                              {!m.active ? " (disattivato)" : ""}
                            </option>
                          ))}
                      </select>
                    </label>
                  ) : (
                    <p className="help">
                      Gestore assegnato: {event?.manager?.name}
                    </p>
                  )}
                  {admin && !managers.some((m) => m.active) && (
                    <p className="notice">
                      Prima{" "}
                      <Link
                        href="/admin/managers?return=new"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        crea un gestore in una nuova scheda
                      </Link>{" "}
                      per assegnare l’evento. I campi restano in questa scheda.
                      Dopo la creazione, <RefreshManagers />
                    </p>
                  )}
                  <div className="grid">
                    <label>
                      Nome evento
                      <input
                        name="name"
                        defaultValue={event?.name || ""}
                        maxLength={120}
                        required
                      />
                    </label>
                    {event ? (
                      <label>
                        Disponibilità
                        <select name="status" defaultValue={event.status}>
                          <option value="DRAFT">In preparazione</option>
                          <option value="PUBLISHED">Pubblicato</option>
                          <option value="CLOSED">Disabilitato</option>
                        </select>
                      </label>
                    ) : (
                      <Hidden name="status" value="PUBLISHED" />
                    )}
                  </div>
                  <div className="grid">
                    <label>
                      Scadenza prenotazioni (ora italiana)
                      <input
                        type="datetime-local"
                        name="closesAt"
                        defaultValue={
                          event ? utcToRomeInput(event.closesAt) : ""
                        }
                        required
                      />
                    </label>
                  </div>
                  <p className="help">
                    L’evento è pubblicato subito. Inserisci qui il termine per
                    ordinare; le date dei pasti si impostano nelle giornate del
                    menu.
                  </p>
                  <label>
                    Descrizione (facoltativa)
                    <input
                      name="description"
                      defaultValue={event?.description || ""}
                      maxLength={1000}
                    />
                  </label>
                </div>
                <div className="form-section">
                  <h3>Società associate</h3>
                  <p className="help">
                    Seleziona le società che partecipano all’evento. Potrai
                    modificare l’elenco in seguito.
                  </p>
                  {societies.length ? (
                    <div className="grid society-checks">
                      {societies.map((s) => (
                        <label className="check" key={s.id}>
                          <input
                            type="checkbox"
                            name="societyIds"
                            value={s.id}
                            defaultChecked={
                              event?.societies.some(
                                (x) => x.societyId === s.id,
                              ) || false
                            }
                          />
                          {s.name}
                          {!s.active ? " (accesso disattivato)" : ""}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p>
                      Puoi creare l’evento e associare le società in seguito da{" "}
                      <Link href="/admin/settings?section=societies">
                        Società e accessi
                      </Link>
                      .
                    </p>
                  )}
                </div>
                <div className="form-section">
                  <h3>Dati per il bonifico</h3>
                  <p className="help">
                    Puoi completarli in seguito. Sono necessari prima dell’invio
                    di un ordine con pagamento tramite bonifico.
                  </p>
                  <div className="grid">
                    <label>
                      Intestatario conto
                      <input
                        name="accountHolder"
                        defaultValue={event?.accountHolder || ""}
                        maxLength={150}
                      />
                    </label>
                    <label>
                      IBAN
                      <input
                        name="iban"
                        defaultValue={event?.iban || ""}
                        maxLength={34}
                      />
                    </label>
                  </div>
                  <label>
                    Istruzioni bonifico (facoltative)
                    <textarea
                      name="instructions"
                      defaultValue={event?.instructions || ""}
                      maxLength={1000}
                    />
                  </label>
                </div>
                <div className="form-footer">
                  <button
                    disabled={
                      admin && !event && !managers.some((m) => m.active)
                    }
                  >
                    {event ? "Salva evento" : "Crea evento pubblicato"}
                  </button>
                </div>
              </ActionForm>
            </details>
          )}
          {!admin && event && (
            <details className="panel" open>
              <summary>Società associate</summary>
              <ActionForm action={eventSocietiesAction}>
                <Hidden name="eventId" value={event.id} />
                <p className="help">
                  I dati generali dell’evento sono gestiti dall’admin. Puoi
                  configurare il menu, associare le società partecipanti e
                  completare i dati per il bonifico.
                </p>
                <div className="grid society-checks">
                  {societies.map((s) => (
                    <label className="check" key={s.id}>
                      <input
                        type="checkbox"
                        name="societyIds"
                        value={s.id}
                        defaultChecked={event.societies.some(
                          (x) => x.societyId === s.id,
                        )}
                      />
                      {s.name}
                      {!s.active ? " (accesso disattivato)" : ""}
                    </label>
                  ))}
                </div>
                <div className="form-footer">
                  <button>Salva società associate</button>
                </div>
              </ActionForm>
            </details>
          )}
          {admin && event && (
            <section className="panel">
              <h2>Cancella evento</h2>
              <p className="help">
                Puoi cancellare l’evento solo se non ha società associate né
                ordini storici. Verranno eliminati anche giornate, menu e logo.
              </p>
              <ActionForm
                action={deleteEventAction}
                confirm={`Cancellare definitivamente l’evento ${event.name}, incluse giornate, menu e logo?`}
              >
                <Hidden name="eventId" value={event.id} />
                <button
                  className="danger"
                  disabled={
                    event.societies.length > 0 || event._count.bookings > 0
                  }
                >
                  Cancella evento
                </button>
              </ActionForm>
            </section>
          )}
          {!admin && !event && (
            <p className="empty">
              Nessun evento assegnato. L’admin può assegnarti un evento.
            </p>
          )}
          {!admin && event && (
            <details className="panel" open>
              <summary>Dati per il bonifico</summary>
              <ActionForm action={eventBankAction}>
                <Hidden name="eventId" value={event.id} />
                <div className="form-section">
                  <div className="grid">
                    <label>
                      Intestatario conto
                      <input
                        name="accountHolder"
                        defaultValue={event.accountHolder}
                        maxLength={150}
                      />
                    </label>
                    <label>
                      IBAN
                      <input
                        name="iban"
                        defaultValue={event.iban}
                        maxLength={34}
                      />
                    </label>
                  </div>
                  <label>
                    Istruzioni pagamento
                    <textarea
                      name="instructions"
                      defaultValue={event.instructions}
                      maxLength={1000}
                    />
                  </label>
                </div>
                <div className="form-footer">
                  <button>Salva dati bonifico</button>
                </div>
              </ActionForm>
            </details>
          )}
          {event && (
            <section className="panel">
              <h2>Logo dell’evento</h2>
              {event.logo && (
                <img
                  className="event-logo logo-preview"
                  src={`/api/events/${event.id}/logo`}
                  alt={`Logo di ${event.name}`}
                />
              )}
              <ActionForm action={eventLogoAction}>
                <Hidden name="eventId" value={event.id} />
                <label>
                  Immagine del logo
                  <input
                    type="file"
                    name="logo"
                    accept="image/png,image/jpeg"
                    required
                    aria-describedby="logo-help"
                  />
                </label>
                <p id="logo-help" className="help">
                  PNG o JPEG, massimo 512 KB e 4096 × 4096 pixel. Il logo appare
                  nelle pagine dell’evento e negli ordini delle società.
                </p>
                <button>
                  {event.logo ? "Sostituisci logo" : "Carica logo"}
                </button>
              </ActionForm>
              {event.logo && (
                <ActionForm
                  action={eventLogoAction}
                  confirm="Rimuovere il logo dell’evento?"
                >
                  <Hidden name="eventId" value={event.id} />
                  <Hidden name="remove" value="true" />
                  <button className="text-button">Rimuovi logo</button>
                </ActionForm>
              )}
            </section>
          )}
          {event && (
            <>
              <div className="section-head">
                <h2>Menu delle giornate</h2>
                <span className="muted">
                  {countLabel(event.days.length, "giornata", "giornate")}
                </span>
              </div>
              {event.days.map((day) => (
                <details className="panel day-details" key={day.id}>
                  <summary>
                    <span>
                      {dateLabel(day.date)}
                      {day.description ? " · " + day.description : ""}
                    </span>
                    <span className="summary-meta">
                      {money(day.price)} / pasto
                      {day.locked ? " · Bloccato" : ""}
                    </span>
                  </summary>
                  {day.locked ? (
                    <div className="locked-menu">
                      <div className="course-grid">
                        {day.categories.map((c) => (
                          <section key={c.id}>
                            <h4>{c.name}</h4>
                            <ul>
                              {c.options.map((o) => (
                                <li key={o.id}>{o.name}</li>
                              ))}
                            </ul>
                          </section>
                        ))}
                      </div>
                      <p className="help">
                        Menu e prezzo bloccati dopo il primo ordine inviato.
                      </p>
                    </div>
                  ) : (
                    <DayEditor eventId={event.id} day={day} />
                  )}
                </details>
              ))}
              <details
                className="panel day-details"
                open={event.days.length === 0}
              >
                <summary>Aggiungi una giornata</summary>
                <DayEditor key={event.id} eventId={event.id} />
              </details>
            </>
          )}
        </>
      ) : (
        <>
          <div className="section-head">
            <h2>Società e referenti</h2>
            <span className="muted">
              {societies.filter((s) => s.active).length} società attive
            </span>
          </div>
          <PersistentDetails
            className="panel create-society"
            initialOpen={societies.length === 0}
          >
            <summary>Aggiungi società</summary>
            <ActionForm action={societyAction}>
              <Hidden name="op" value="create" />
              <div className="form-section">
                <div className="grid">
                  <label>
                    Società
                    <input name="name" required maxLength={120} />
                  </label>
                  <label>
                    Referente
                    <input name="contact" required maxLength={120} />
                  </label>
                </div>
                <div className="grid">
                  <label>
                    Email di accesso
                    <input type="email" name="email" required maxLength={200} />
                  </label>
                  <PasswordField
                    required={false}
                    help="Facoltativa, almeno 8 caratteri. Il referente riceverà comunque un link per scegliere la propria password."
                  />
                </div>
              </div>
              <div className="form-footer">
                <button>Crea società</button>
              </div>
            </ActionForm>
          </PersistentDetails>
          <div className="table-wrap">
            <table className="mobile-table">
              <thead>
                <tr>
                  <th>Società</th>
                  <th>Referente e accesso</th>
                  <th>Gestione</th>
                </tr>
              </thead>
              <tbody>
                {societies.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.name}</strong>
                      <br />
                      <span
                        className={
                          "status " + (s.active ? "PAID" : "CANCELLED")
                        }
                      >
                        {s.active ? "Attiva" : "Disattivata"}
                      </span>
                    </td>
                    <td>
                      {s.contact}
                      <br />
                      <span className="muted">{s.email}</span>
                    </td>
                    <td>
                      {admin && (
                        <ActionForm
                          action={societyAction}
                          confirm={`Cancellare definitivamente ${s.name}? Saranno eliminati l’accesso, le iscrizioni a tutti gli eventi e ${s._count.bookings} ordini con pagamenti e tagliandi. L’operazione non è annullabile.`}
                        >
                          <Hidden name="op" value="delete" />
                          <Hidden name="id" value={s.id} />
                          <button className="danger">Cancella società</button>
                        </ActionForm>
                      )}
                      {s.user &&
                        s.active &&
                        s.user.active &&
                        canEditSociety(s) && (
                          <ActionForm action={societyAction}>
                            <Hidden name="op" value="access" />
                            <Hidden name="userId" value={s.user.id} />
                            <button className="text-button">
                              Invia link password
                            </button>
                            <p className="help">
                              Valido 24 ore. Sostituisce il link precedente; la
                              password attuale resta valida fino all’utilizzo.
                            </p>
                          </ActionForm>
                        )}
                      {s.user && canEditSociety(s) && (
                        <details className="inline-details">
                          <summary>Reimposta password</summary>
                          <ActionForm
                            action={societyAction}
                            confirm="Sostituire la password? Il referente dovrà accedere nuovamente."
                          >
                            <Hidden name="op" value="password" />
                            <Hidden name="userId" value={s.user.id} />
                            <PasswordField label="Nuova password" />
                            <button>Salva nuova password</button>
                          </ActionForm>
                        </details>
                      )}
                      {canEditSociety(s) && (
                        <ActionForm
                          action={societyAction}
                          confirm={
                            s.active
                              ? "Disattivare l’accesso della società?"
                              : undefined
                          }
                        >
                          <Hidden name="op" value="active" />
                          <Hidden name="id" value={s.id} />
                          <Hidden name="active" value={String(!s.active)} />
                          <button className="text-button">
                            {s.active
                              ? "Disattiva accesso"
                              : "Riattiva accesso"}
                          </button>
                        </ActionForm>
                      )}
                      {!canEditSociety(s) && (
                        <p className="help">Accesso gestito dall’admin.</p>
                      )}
                      {admin && (
                        <details className="inline-details">
                          <summary>Assegna gestione società</summary>
                          <ActionForm action={societyAction}>
                            <Hidden name="op" value="assign" />
                            <Hidden name="id" value={s.id} />
                            <label>
                              Gestore della società
                              <select
                                name="managerId"
                                defaultValue={s.managerId || ""}
                              >
                                <option value="">Solo admin</option>
                                {managers
                                  .filter(
                                    (m) => m.active || m.id === s.managerId,
                                  )
                                  .map((m) => (
                                    <option
                                      key={m.id}
                                      value={m.id}
                                      disabled={!m.active}
                                    >
                                      {m.name}
                                    </option>
                                  ))}
                              </select>
                            </label>
                            <button>Assegna gestore</button>
                          </ActionForm>
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Shell>
  );
}
