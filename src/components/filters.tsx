import { staffUser } from "@/lib/session";
import { eventScope, societyScope } from "@/lib/domain";
import { db } from "@/lib/db";
import { dateLabel } from "@/lib/format";
export async function Filters({
  values,
  day = true,
  society = true,
}: {
  values: Record<string, string>;
  day?: boolean;
  society?: boolean;
}) {
  const actor = await staffUser();
  const [events, societies, days] = await Promise.all([
    db.event.findMany({
      where: eventScope(actor),
      orderBy: { opensAt: "desc" },
    }),
    society
      ? db.society.findMany({
          where: {
            ...societyScope(actor),
            ...(values.event
              ? { events: { some: { eventId: values.event } } }
              : {}),
          },
          orderBy: { name: "asc" },
        })
      : [],
    day
      ? db.eventDay.findMany({
          where: {
            event: eventScope(actor),
            ...(values.event ? { eventId: values.event } : {}),
          },
          include: { event: true },
          orderBy: { date: "asc" },
        })
      : [],
  ]);
  return (
    <form
      className={`toolbar filters ${values.event ? "filters-context" : ""}`}
    >
      {values.return && (
        <input type="hidden" name="return" value={values.return} />
      )}
      {values.event ? (
        <input type="hidden" name="event" value={values.event} />
      ) : (
        <label>
          Evento
          <select name="event" defaultValue={values.event || ""}>
            <option value="">Tutti gli eventi</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {day && (
        <label>
          Giornata
          <select name="day" defaultValue={values.day || ""}>
            <option value="">Tutte le giornate</option>
            {days.map((d) => (
              <option key={d.id} value={d.id}>
                {dateLabel(d.date)} · {d.event.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {society && (
        <label>
          Società
          <select name="society" defaultValue={values.society || ""}>
            <option value="">Tutte le società</option>
            {societies.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <button className="secondary">Applica filtri</button>
    </form>
  );
}
