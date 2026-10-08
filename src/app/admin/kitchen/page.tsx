import { staffContext } from "@/lib/staff-context";
import { staffUser } from "@/lib/session";
import { report } from "@/lib/reports";
import { Shell } from "@/components/shell";
import { Filters } from "@/components/filters";
import { dateLabel } from "@/lib/format";
export default async function Kitchen({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const a = await staffUser(),
    { values: p, event } = await staffContext(a, await searchParams),
    r = await report(a, p.event, p.day, p.society);
  const query = new URLSearchParams(p).toString();
  return (
    <Shell eventId={event?.id} returnTo={p.return}>
      <h1>Cucina</h1>
      <Filters values={p} />
      <div className="summary">
        <span>{r.kitchen.length} pasti prenotati</span>
        <span>{r.paid} pagati</span>
        <span>{r.kitchen.length - r.paid} non pagati</span>
        <span>
          {r.kitchen.filter((m) => m.booking.ticketsReleased).length -
            r.collected}{" "}
          da consegnare
        </span>
      </div>
      <div className="toolbar">
        <a
          className="button secondary"
          href={"/api/exports?type=kitchen&" + query}
        >
          CSV cucina
        </a>
        <a
          className="button secondary"
          href={"/api/exports?type=societies&" + query}
        >
          CSV società
        </a>
        {p.day && (
          <a
            className="button secondary"
            href={"/api/exports?type=operational&" + query}
          >
            Elenco giornaliero PDF
          </a>
        )}
      </div>
      {!p.day && (
        <p className="help">
          Seleziona una giornata per stampare l’elenco con i codici di
          verifica.
        </p>
      )}
      <div className="table-wrap">
        <table className="mobile-table">
          <thead>
            <tr>
              <th>Giornata</th>
              <th>Società</th>
              <th>Portata</th>
              <th>Scelta</th>
              <th>Pagati</th>
              <th>Non pagati</th>
              <th>Totale</th>
            </tr>
          </thead>
          <tbody>
            {r.quantities.map((q, i) => (
              <tr key={i}>
                <td data-label="Giornata">{dateLabel(q.date)}</td>
                <td data-label="Società">{q.society}</td>
                <td data-label="Portata">{q.category}</td>
                <td data-label="Scelta">{q.option}</td>
                <td data-label="Pagati">{q.paid}</td>
                <td data-label="Non pagati">{q.unpaid}</td>
                <td data-label="Totale">{q.paid + q.unpaid}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!r.quantities.length && (
        <p className="empty">Nessun pasto confermato nei filtri selezionati.</p>
      )}
      <details>
        <summary>Combinazioni individuali</summary>
        <div className="table-wrap">
          <table className="mobile-table">
            <thead>
              <tr>
                <th>Società</th>
                <th>Partecipante</th>
                <th>Giornata</th>
                <th>Portate</th>
                <th>Note alimentari</th>
                <th>Pagamento</th>
              </tr>
            </thead>
            <tbody>
              {r.kitchen.map((m) => (
                <tr key={m.id}>
                  <td>{m.booking.society.name}</td>
                  <td>
                    {m.participant.name || "Atleta " + m.participant.number}
                  </td>
                  <td>{dateLabel(m.day.date)}</td>
                  <td>
                    {m.choices
                      .map((c) => c.categoryName + ": " + c.optionName)
                      .join(" · ")}
                  </td>
                  <td className="food-notes">{m.notes || "—"}</td>
                  <td>
                    {m.booking.status === "PAID" ? "Pagato" : "Da verificare"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Shell>
  );
}
