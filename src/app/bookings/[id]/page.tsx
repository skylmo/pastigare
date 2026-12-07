import Link from "next/link";
import { readBilling } from "@/lib/billing";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/session";
import { getBooking } from "@/lib/domain";
import { mealChoiceLabel } from "@/lib/meal-choices";
import { db } from "@/lib/db";
import { Shell } from "@/components/shell";
import { ActionForm, Hidden } from "@/components/forms";
import { BookingEditor } from "@/components/booking-editor";
import { mailConfigured, mailTransportLabel } from "@/lib/mail-transport";
import { operationAction, emailAction } from "@/app/actions";
import {
  money,
  dateLabel,
  timeLabel,
  statusLabel,
  todayRome,
  countLabel,
} from "@/lib/format";
export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const a = await currentUser();
  let b;
  try {
    b = await getBooking(a, (await params).id);
  } catch {
    notFound();
  }
  const p = await searchParams;
  const admin = a.role === "ADMIN" || a.role === "MANAGER";
  const associated = !!(await db.eventSociety.findUnique({
    where: {
      eventId_societyId: { eventId: b.eventId, societyId: b.societyId },
    },
  }));
  const canEdit =
    associated &&
    b.event.days.length > 0 &&
    (admin ||
      (b.event.status === "PUBLISHED" && b.event.closesAt >= new Date()));
  const audit = admin
    ? await db.auditLog.findMany({
        where: { entityId: b.id },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const hidden = (
    <>
      <Hidden name="id" value={b.id} />
      <Hidden name="version" value={b.version} />
    </>
  );
  const meals = b.meals
    .filter(
      (m) => (!p.day || m.dayId === p.day) && (!p.meal || m.id === p.meal),
    )
    .sort(
      (x, y) =>
        x.day.date.localeCompare(y.day.date) ||
        x.participant.number - y.participant.number,
    );
  const billing = readBilling(b.billingDetails);
  const initial = {
    invoiceRequested: b.invoiceRequested,
    billing: { ...billing, email: billing.email || b.society.email },
    paymentMethod: b.paymentMethod as "TRANSFER" | "POS" | "CASH",
    participants: b.participants.map((part) => ({
      id: part.id,
      name: part.name,
      meals: b.meals
        .filter((m) => m.participantId === part.id)
        .map((m) => ({
          dayId: m.dayId,
          notes: m.notes,
          choices: Object.fromEntries(
            m.choices.map((c) => [c.categoryId, c.optionId]),
          ),
        })),
    })),
  };
  return (
    <Shell
      eventId={b.eventId}
      returnTo={
        p.back?.startsWith("/admin?")
          ? new URLSearchParams(p.back.slice(7)).get("return") || ""
          : ""
      }
    >
      <Link
        href={
          admin
            ? p.back?.startsWith("/admin?")
              ? p.back
              : `/admin?event=${b.eventId}`
            : "/"
        }
      >
        Tutti gli ordini
      </Link>
      <h1 style={{ marginTop: 20 }}>{b.society.name}</h1>
      {b.event.logo && !admin && (
        <img
          className="event-logo"
          src={`/api/events/${b.eventId}/logo`}
          alt={`Logo di ${b.event.name}`}
        />
      )}
      <p>
        {b.event.name} · {b.code}
      </p>
      <div className="summary">
        <span className={"status " + b.status}>{statusLabel[b.status]}</span>
        <span>
          {countLabel(b.participants.length, "partecipante", "partecipanti")} ·{" "}
          {countLabel(b.meals.length, "pasto", "pasti")}
        </span>
        <strong>{money(b.total)}</strong>
      </div>
      {!admin &&
        b.status !== "DRAFT" &&
        b.event.status === "PUBLISHED" &&
        associated &&
        b.event.closesAt >= new Date() && (
          <div className="order-next">
            <span>
              Puoi ordinare altri pasti pagando solo il nuovo importo.
            </span>
            <ActionForm action={operationAction}>
              <Hidden name="op" value="create" />
              <Hidden name="eventId" value={b.eventId} />
              <button className="secondary">Aggiungi un ordine</button>
            </ActionForm>
          </div>
        )}
      {b.status === "DRAFT" && !canEdit && (
        <p className="notice">
          {!associated
            ? "La società non è associata all’evento."
            : !b.event.days.length
              ? "Il menu è in preparazione: manca una giornata con i pasti."
              : "Le prenotazioni sono disabilitate o la scadenza è trascorsa."}{" "}
          {admin ? (
            <Link
              href={`/admin/settings?event=${b.eventId}&edit=1#modifica-evento`}
            >
              Modifica evento e menu
            </Link>
          ) : (
            "Contatta il gestore per poter compilare."
          )}
        </p>
      )}
      {b.status === "DRAFT" && canEdit && (
        <>
          <BookingEditor
            key={b.version}
            id={b.id}
            version={b.version}
            initial={initial}
            days={b.event.days}
            labels={Object.fromEntries(
              b.participants.map((x) => [x.id, x.number]),
            )}
            nextNumber={b.nextParticipant}
          />
          <h2>Riepilogo salvato</h2>
        </>
      )}
      {!b.ticketsReleased && (
        <p className="help">
          Riepilogo prenotazione — non valido per il ritiro
        </p>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Giornata</th>
              <th>Pasti</th>
              <th className="numeric">Importo</th>
            </tr>
          </thead>
          <tbody>
            {b.event.days.map((d) => {
              const rows = b.meals.filter((m) => m.dayId === d.id);
              return (
                <tr key={d.id}>
                  <td>{dateLabel(d.date)}</td>
                  <td>{rows.length}</td>
                  <td className="numeric">
                    {money(rows.reduce((sum, m) => sum + m.price, 0))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {["SUBMITTED", "PAID"].includes(b.status) &&
        b.paymentMethod === "TRANSFER" && (
          <section>
            <h2>Bonifico</h2>
            <p className="help">
              L’importo riguarda soltanto questo ordine. I precedenti pagamenti
              non devono essere ripetuti.
            </p>
            <dl>
              <dt>Importo</dt>
              <dd>{money(b.total)}</dd>
              <dt>Intestatario</dt>
              <dd>{b.event.accountHolder}</dd>
              <dt>IBAN</dt>
              <dd>{b.event.iban}</dd>
              <dt>Causale</dt>
              <dd>
                {b.code} — {b.society.name}
              </dd>
            </dl>
            {b.event.instructions && <p>{b.event.instructions}</p>}
            {b.status === "SUBMITTED" && !b.ticketsReleased && (
              <p className="notice">
                Tagliandi disponibili dopo la conferma del bonifico.
              </p>
            )}
          </section>
        )}
      {admin && (
        <details className="panel">
          <summary>Contatti della società</summary>
          <p>
            {b.society.email} · {b.society.contact} · {b.society.phone}
          </p>
        </details>
      )}
      {(admin || b.status !== "DRAFT") && (
        <details className="panel">
          <summary>
            Fatturazione dell’ordine ·{" "}
            {b.invoiceRequested ? "Fattura richiesta" : "Fattura non richiesta"}
          </summary>
          {b.invoiceRequested ? (
            <dl>
              <dt>Ragione sociale</dt>
              <dd>{billing.legalName || "—"}</dd>
              <dt>Partita IVA</dt>
              <dd>{billing.vatNumber || "—"}</dd>
              <dt>Indirizzo</dt>
              <dd>{billing.address || "—"}</dd>
              <dt>Email per la fattura</dt>
              <dd>{billing.email || "—"}</dd>
              <dt>SDI / Codice univoco</dt>
              <dd>{billing.sdi || "—"}</dd>
              <dt>Email PEC</dt>
              <dd>{billing.pec || "—"}</dd>
            </dl>
          ) : (
            <p>Non è stata richiesta la fattura per questo ordine.</p>
          )}
        </details>
      )}
      {b.paymentMethod !== "TRANSFER" &&
        !b.ticketsReleased &&
        b.status === "SUBMITTED" && (
          <p className="notice">
            Pagamento richiesto in sede:{" "}
            {b.paymentMethod === "POS" ? "POS" : "contanti"}. I tagliandi
            saranno disponibili dopo l’autorizzazione del gestore.
          </p>
        )}
      {b.ticketsReleased && b.status !== "PAID" && (
        <p className="notice">
          Da saldare in sede: {money(b.total)} tramite{" "}
          {b.paymentMethod === "POS" ? "POS" : "contanti"}. Tagliandi
          autorizzati.
        </p>
      )}
      {admin && b.status === "SUBMITTED" && !b.ticketsReleased && (
        <section className="panel">
          <h2>Pagamento in sede</h2>
          <p>Autorizza i tagliandi mantenendo l’importo da incassare.</p>
          <ActionForm
            action={operationAction}
            confirm="Autorizzare i tagliandi con pagamento ancora da incassare in sede?"
          >
            {hidden}
            <Hidden name="op" value="release" />
            <label>
              Metodo di pagamento
              <select
                name="paymentMethod"
                defaultValue={b.paymentMethod === "CASH" ? "CASH" : "POS"}
              >
                <option value="POS">POS in sede</option>
                <option value="CASH">Contanti in sede</option>
              </select>
            </label>
            <p>
              <button>Autorizza tagliandi</button>
            </p>
          </ActionForm>
        </section>
      )}
      {admin && b.status === "SUBMITTED" && (
        <section className="panel">
          <h2>Pagamento ricevuto</h2>
          <p>
            {b.society.name} · {b.code} ·{" "}
            {countLabel(b.meals.length, "pasto", "pasti")} ·{" "}
            <strong>{money(b.total)}</strong>
          </p>
          <ActionForm
            action={operationAction}
            confirm={`Confermare il saldo di ${money(b.total)} per ${b.society.name}?`}
          >
            {hidden}
            <Hidden name="op" value="pay" />
            <Hidden name="total" value={b.total} />
            <div className="grid grid-three">
              <label>
                Data pagamento
                <input
                  type="date"
                  name="bankDate"
                  defaultValue={todayRome()}
                  required
                />
              </label>
              <label>
                Riferimento (facoltativo)
                <input name="reference" maxLength={200} />
              </label>
              <label>
                Note (facoltative)
                <input name="notes" maxLength={1000} />
              </label>
            </div>
            <p>
              <button>Segna pagamento ricevuto</button>
            </p>
          </ActionForm>
        </section>
      )}
      {b.ticketsReleased && (
        <section>
          <h2>Tagliandi</h2>
          {admin && (
            <div className="panel">
              <h3>Avviso alla società</h3>
              <p>
                {b.notificationSentAt
                  ? "Ultimo invio: " + timeLabel(b.notificationSentAt)
                  : "Email non ancora inviata."}
              </p>
              {!mailConfigured() && (
                <p className="notice">
                  Invio email da configurare. Puoi già scaricare i tagliandi.
                </p>
              )}
              {a.role === "ADMIN" && (
                <p>
                  <Link href="/admin/mail-logs">Registro invii email</Link>
                </p>
              )}
              <ActionForm action={emailAction}>
                <Hidden name="id" value={b.id} />
                <button disabled={!mailConfigured()}>
                  Invia email e tagliandi
                </button>
              </ActionForm>
            </div>
          )}
          <form className="toolbar">
            <label>
              Giornata
              <select name="day" defaultValue={p.day || ""}>
                <option value="">Tutte le giornate</option>
                {b.event.days.map((d) => (
                  <option key={d.id} value={d.id}>
                    {dateLabel(d.date)}
                  </option>
                ))}
              </select>
            </label>
            <button className="secondary">Filtra</button>
            <a
              className="button"
              href={`/api/bookings/${b.id}/tickets?day=${encodeURIComponent(p.day || "")}`}
            >
              Scarica tagliandi PDF
            </a>
          </form>
          {meals.map((m) => (
            <article className="ticket" key={m.id}>
              <strong>
                {b.event.name} · {dateLabel(m.day.date)}
              </strong>
              <p>
                {b.society.name}
                <br />
                {m.participant.name || "Atleta " + m.participant.number}
              </p>
              <ul>
                {m.choices.map((c) => (
                  <li key={c.id}>
                    {c.categoryName}: {c.optionName}
                  </li>
                ))}
              </ul>
              {m.notes && (
                <p className="food-notes">Note alimentari: {m.notes}</p>
              )}
              <p className="ticket-code">{m.tickets[0]?.code}</p>
              <p>
                {m.collectedAt
                  ? "Ritirato il " + timeLabel(m.collectedAt)
                  : "Da ritirare"}
              </p>
              <a href={`/api/bookings/${b.id}/tickets?meal=${m.id}`}>
                PDF singolo
              </a>
            </article>
          ))}
        </section>
      )}
      {b.status !== "DRAFT" && b.status !== "PAID" && (
        <details>
          <summary>Dettaglio dei pasti</summary>
          {meals.map((m) => (
            <p key={m.id}>
              {dateLabel(m.day.date)} ·{" "}
              {m.participant.name || "Atleta " + m.participant.number}:{" "}
              {m.choices.map(mealChoiceLabel).join(", ")}
              {m.notes && <strong> · Note: {m.notes}</strong>}
            </p>
          ))}
        </details>
      )}
      {admin && b.status !== "CANCELLED" && (
        <details className="panel">
          <summary>Correzioni amministrative</summary>
          {b.status === "PAID" ? (
            <ActionForm
              action={operationAction}
              confirm="Revocare il pagamento? Tutti i tagliandi attuali saranno invalidati."
            >
              {hidden}
              <Hidden name="op" value="revoke" />
              <label>
                Motivazione
                <input name="reason" required minLength={3} maxLength={500} />
              </label>
              <p>
                <button className="danger">Revoca conferma pagamento</button>
              </p>
            </ActionForm>
          ) : (
            <>
              {b.status === "SUBMITTED" && (
                <ActionForm
                  action={operationAction}
                  confirm="Riaprire la prenotazione? I pasti saranno esclusi dai totali cucina fino al nuovo invio."
                >
                  {hidden}
                  <Hidden name="op" value="reopen" />
                  <label>
                    Motivazione
                    <input
                      name="reason"
                      required
                      minLength={3}
                      maxLength={500}
                    />
                  </label>
                  <p>
                    <button className="secondary">Riapri prenotazione</button>
                  </p>
                </ActionForm>
              )}
              <ActionForm
                action={operationAction}
                confirm="Annullare definitivamente questa prenotazione?"
              >
                {hidden}
                <Hidden name="op" value="cancel" />
                <label>
                  Motivazione
                  <input name="reason" required minLength={3} maxLength={500} />
                </label>
                <p>
                  <button className="danger">Annulla prenotazione</button>
                </p>
              </ActionForm>
            </>
          )}
        </details>
      )}
      {admin && (
        <details>
          <summary>Registro operazioni ({audit.length})</summary>
          {audit.map((x) => (
            <div key={x.id}>
              <p>
                <strong>{x.action.replaceAll("_", " ")}</strong> · {x.actorName}{" "}
                · {timeLabel(x.createdAt)}
              </p>
              <pre className="audit">{x.details}</pre>
            </div>
          ))}
          {b.payments.map((x) => (
            <p key={x.id}>
              Pagamento {dateLabel(x.bankDate)} · {money(x.amount)} ·{" "}
              {x.reference} {x.revokedAt ? "(revocato)" : ""} {x.notes}
            </p>
          ))}
        </details>
      )}
    </Shell>
  );
}
