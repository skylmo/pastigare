import { db, ready } from "./db";
import { Actor, requireStaff, eventScope, bookingInclude } from "./domain";
import { NO_CHOICE } from "./meal-choices";
export function courseOrder(name: string) {
  const index = ["primo", "secondo", "contorno", "dolce"].indexOf(
    name.toLowerCase(),
  );
  return index < 0 ? 99 : index;
}
export async function report(
  a: Actor,
  eventId?: string,
  dayId?: string,
  societyId?: string,
) {
  requireStaff(a);
  await ready();
  const bookings = await db.booking.findMany({
    where: {
      event: eventScope(a),
      ...(eventId ? { eventId } : {}),
      ...(societyId ? { societyId } : {}),
      ...(dayId ? { meals: { some: { dayId } } } : {}),
    },
    include: bookingInclude,
    orderBy: { society: { name: "asc" } },
  });
  const rows = bookings.flatMap((b) =>
    b.meals
      .filter((m) => !dayId || m.dayId === dayId)
      .map((m) => ({ ...m, booking: b })),
  );
  const kitchen = rows.filter((m) =>
    ["SUBMITTED", "PAID"].includes(m.booking.status),
  );
  const quantities = new Map<
    string,
    {
      date: string;
      society: string;
      category: string;
      option: string;
      paid: number;
      unpaid: number;
    }
  >();
  for (const m of kitchen)
    for (const c of m.choices) {
      if (c.optionId === NO_CHOICE) continue;
      const key = JSON.stringify([
        m.dayId,
        m.booking.societyId,
        c.categoryName,
        c.optionName,
      ]);
      const value = quantities.get(key) || {
        date: m.day.date,
        society: m.booking.society.name,
        category: c.categoryName,
        option: c.optionName,
        paid: 0,
        unpaid: 0,
      };
      if (m.booking.status === "PAID") value.paid++;
      else value.unpaid++;
      quantities.set(key, value);
    }
  return {
    bookings,
    rows,
    kitchen,
    quantities: [...quantities.values()].sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        courseOrder(a.category) - courseOrder(b.category) ||
        a.category.localeCompare(b.category) ||
        a.option.localeCompare(b.option) ||
        a.society.localeCompare(b.society),
    ),
    paid: kitchen.filter((m) => m.booking.status === "PAID").length,
    collected: kitchen.filter((m) => m.collectedAt).length,
  };
}
export function csvCell(value: unknown) {
  let s = String(value ?? "");
  if (/^[\s]*[=+@\-]/.test(s) || /^[\t\r\n]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function csv(rows: unknown[][]) {
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
}
