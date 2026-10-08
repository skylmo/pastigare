import { staffContext } from "@/lib/staff-context";
import { eventScope, societyScope } from "@/lib/domain";
import { staffUser } from "@/lib/session";
import { db } from "@/lib/db";
import { Shell } from "@/components/shell";
import { ActionForm, Hidden } from "@/components/forms";
import { operationAction } from "@/app/actions";
import { dateLabel, timeLabel, todayRome, countLabel } from "@/lib/format";
import { limit } from "@/lib/limits";
export default async function Pickup({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const a = await staffUser(),
    { values: p, event } = await staffContext(a, await searchParams);
  limit("search:" + a.id, 120);
  const [days, societies] = await Promise.all([
    db.eventDay.findMany({
      where: { event: eventScope(a), ...(p.event ? { eventId: p.event } : {}) },
      include: { event: true },
      orderBy: { date: "desc" },
    }),
    db.society.findMany({
      where: {
        ...societyScope(a),
        ...(p.event ? { events: { some: { eventId: p.event } } } : {}),
      },
      orderBy: { name: "asc" },
    }),
  ]);
  const dayId =
    days.find((d) => d.id === p.day)?.id ||
    days.find((d) => d.date === todayRome())?.id ||
    days[0]?.id;
  const q = (p.q || "").trim().slice(0, 120);
  const rows = dayId
    ? await db.meal.findMany({
        where: {
          dayId,
          booking: {
            event: eventScope(a),
            ticketsReleased: true,
            ...(p.society ? { societyId: p.society } : {}),
          },
        },
        include: {
          participant: true,
          booking: { include: { society: true } },
          choices: true,
          tickets: { where: { revokedAt: null } },
        },
        orderBy: [
          { booking: { society: { name: "asc" } } },
          { participant: { number: "asc" } },
        ],
      })
    : [];
  const visible = rows.filter(
    (m) =>
      !q ||
      m.participant.name.toLowerCase().includes(q.toLowerCase()) ||
      ("Atleta " + m.participant.number)
        .toLowerCase()
        .includes(q.toLowerCase()) ||
      m.tickets.some((t) =>
        t.code
          .replaceAll("-", "")
          .includes(q.toUpperCase().replaceAll("-", "")),
      ),
  );
  const collected = rows.filter((m) => m.collectedAt).length;
  const codeHint = q
    ? await db.ticket.findFirst({
        where: {
          code: q.toUpperCase(),
          meal: { booking: { event: eventScope(a) } },
        },
        include: { meal: { include: { day: true } } },
      })
    : null;
  return (
    <Shell eventId={event?.id} returnTo={p.return}>
      <h1>Ritiri</h1>
      <form className="toolbar filters">
        {p.event && <Hidden name="event" value={p.event} />}
        {p.return && <Hidden name="return" value={p.return} />}
        <label>
          Giornata
          <select name="day" defaultValue={dayId}>
            {days.map((d) => (
              <option key={d.id} value={d.id}>
                {dateLabel(d.date)} · {d.event.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Società
          <select name="society" defaultValue={p.society || ""}>
            <option value="">Tutte le società</option>
            {societies.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Codice o partecipante
          <input name="q" defaultValue={q} maxLength={120} />
        </label>
        <button>Cerca</button>
      </form>
      <div className="summary">
        <span>
          {countLabel(
            rows.length,
            "pasto autorizzato previsto",
            "pasti autorizzati previsti",
          )}
        </span>
        <span>{countLabel(collected, "ritirato", "ritirati")}</span>
        <strong>
          {countLabel(rows.length - collected, "rimanente", "rimanenti")}
        </strong>
      </div>
      {codeHint?.revokedAt && (
        <p className="error">Codice revocato: il tagliando non è valido.</p>
      )}
      {codeHint?.meal &&
        codeHint.meal.dayId !== dayId &&
        !codeHint.revokedAt && (
          <p className="error">
            Tagliando per un’altra giornata: {dateLabel(codeHint.meal.day.date)}
            . Cambia giornata prima di registrare il ritiro.
          </p>
        )}
      {dayId && (
        <p>
          <a
            href={
              "/api/exports?type=operational&day=" +
              dayId +
              "&society=" +
              (p.society || "")
            }
          >
            Stampa elenco con codici di verifica
          </a>
        </p>
      )}
      <div className="table-wrap">
        <table className="mobile-table">
          <thead>
            <tr>
              <th>Società / partecipante</th>
              <th>Portate</th>
              <th>Codice</th>
              <th>Ritiro</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((m) => (
              <tr key={m.id}>
                <td>
                  <strong>
                    {m.participant.name || "Atleta " + m.participant.number}
                  </strong>
                  <br />
                  {m.booking.society.name}
                  {m.booking.status !== "PAID" && (
                    <p className="notice">
                      Da saldare in sede ·{" "}
                      {m.booking.paymentMethod === "POS" ? "POS" : "Contanti"}
                    </p>
                  )}
                </td>
                <td>
                  {m.choices.map((c) => (
                    <div key={c.id}>
                      {c.categoryName}: {c.optionName}
                    </div>
                  ))}
                </td>
                <td>
                  {m.notes && <p className="food-notes">Note: {m.notes}</p>}
                  <span className="ticket-code">{m.tickets[0]?.code}</span>
                </td>
                <td>
                  {m.collectedAt ? (
                    <>
                      <strong>Ritirato</strong>
                      <br />
                      {timeLabel(m.collectedAt)}
                      <details>
                        <summary>Correggi ritiro</summary>
                        <ActionForm
                          action={operationAction}
                          confirm="Annullare il ritiro registrato?"
                        >
                          <Hidden name="op" value="undo" />
                          <Hidden name="id" value={m.id} />
                          <label>
                            Motivazione
                            <input name="reason" required minLength={3} />
                          </label>
                          <button className="secondary">Annulla ritiro</button>
                        </ActionForm>
                      </details>
                    </>
                  ) : (
                    <ActionForm action={operationAction}>
                      <Hidden name="op" value="collect" />
                      <Hidden name="dayId" value={dayId!} />
                      <Hidden name="code" value={m.tickets[0]?.code || ""} />
                      <button>Segna come ritirato</button>
                    </ActionForm>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p className="empty">Nessun pasto autorizzato trovato.</p>
      )}
      <details>
        <summary>Contatori per società</summary>
        {societies
          .filter((s) => rows.some((m) => m.booking.societyId === s.id))
          .map((s) => {
            const meals = rows.filter((m) => m.booking.societyId === s.id),
              n = meals.filter((m) => m.collectedAt).length;
            return (
              <p key={s.id}>
                {s.name}: {meals.length} previsti · {n} ritirati ·{" "}
                {meals.length - n} rimanenti
              </p>
            );
          })}
      </details>
      <details>
        <summary>Uso del foglio cartaceo</summary>
        <p>
          Le annotazioni su carta non aggiornano i contatori. Riporta i ritiri
          in questa schermata. Una stampa non recepisce revoche successive e da
          sola non blocca copie duplicate.
        </p>
      </details>
    </Shell>
  );
}
