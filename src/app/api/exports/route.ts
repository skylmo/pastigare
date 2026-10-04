import { eventScope } from "@/lib/domain";
import { staffUser } from "@/lib/session";
import { report, csv } from "@/lib/reports";
import { operationalPdf } from "@/lib/pdf";
import { db } from "@/lib/db";
import { dateLabel, statusLabel } from "@/lib/format";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const a = await staffUser(),
    q = new URL(request.url).searchParams;
  const day = q.get("day") || undefined,
    type = q.get("type");
  const r = await report(
    a,
    q.get("event") || undefined,
    day,
    q.get("society") || undefined,
  );
  const headers = { "Cache-Control": "private, no-store" };
  if (type === "operational") {
    if (!day)
      return new Response("Seleziona una giornata.", { status: 400, headers });
    const d = await db.eventDay.findFirst({
      where: { id: day, event: eventScope(a) },
    });
    if (!d)
      return new Response("Giornata non disponibile.", {
        status: 404,
        headers,
      });
    return new Response(
      Buffer.from(await operationalPdf(r, dateLabel(d.date))),
      {
        headers: {
          ...headers,
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="ritiri-${d.date}.pdf"`,
        },
      },
    );
  }
  let rows: unknown[][];
  if (type === "kitchen")
    rows = [
      [
        "Giornata",
        "Società",
        "Portata",
        "Scelta",
        "Pagati",
        "Non pagati",
        "Totale",
      ],
      ...r.quantities.map((v) => [
        dateLabel(v.date),
        v.society,
        v.category,
        v.option,
        v.paid,
        v.unpaid,
        v.paid + v.unpaid,
      ]),
    ];
  else if (type === "societies")
    rows = [
      [
        "Società",
        "Evento",
        "Codice",
        "Stato",
        "Pasti nel filtro",
        "Partecipanti nel filtro",
        "Totale prenotazione EUR (tutte le giornate)",
        "Confermato EUR",
        "Da verificare EUR",
      ],
      ...r.bookings.map((b) => {
        const meals = b.meals.filter((m) => !day || m.dayId === day);
        return [
          b.society.name,
          b.event.name,
          b.code,
          statusLabel[b.status],
          meals.length,
          new Set(meals.map((m) => m.participantId)).size,
          (b.total / 100).toFixed(2).replace(".", ","),
          (b.status === "PAID" ? b.total / 100 : 0)
            .toFixed(2)
            .replace(".", ","),
          (b.status === "SUBMITTED" ? b.total / 100 : 0)
            .toFixed(2)
            .replace(".", ","),
        ];
      }),
    ];
  else
    return new Response("Esportazione non valida.", { status: 400, headers });
  return new Response(csv(rows), {
    headers: {
      ...headers,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${type}.csv"`,
    },
  });
}
