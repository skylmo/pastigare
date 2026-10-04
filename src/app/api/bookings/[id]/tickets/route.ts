import { currentUser } from "@/lib/session";
import { paidBooking, bookingInclude } from "@/lib/domain";
import { ticketPdf } from "@/lib/pdf";
import { db } from "@/lib/db";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser(true);
  const { id } = await params;
  const q = new URL(request.url).searchParams;
  try {
    const b = await paidBooking(user, id),
      day = q.get("day") || undefined,
      meal = q.get("meal") || undefined;
    const bookings =
      q.get("all") === "1"
        ? await db.booking.findMany({
            where: {
              societyId: b.societyId,
              eventId: b.eventId,
              ticketsReleased: true,
            },
            include: bookingInclude,
          })
        : [b];
    const printable = { ...b, meals: bookings.flatMap((order) => order.meals) };
    if (
      !printable.meals.some(
        (m) => (!day || m.dayId === day) && (!meal || m.id === meal),
      )
    )
      return new Response("Nessun tagliando per questi filtri.", {
        status: 404,
      });
    const bytes = await ticketPdf(printable, day, meal);
    const current = await db.booking.findMany({
      where: { id: { in: bookings.map((order) => order.id) } },
      select: { id: true, ticketsReleased: true, version: true },
    });
    if (
      bookings.some(
        (order) =>
          !current.some(
            (c) =>
              c.id === order.id &&
              c.ticketsReleased &&
              c.version === order.version,
          ),
      )
    )
      return new Response("Prenotazione modificata. Ricarica la pagina.", {
        status: 409,
      });
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="tagliandi-${b.code}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.startsWith("Testi troppo lunghi")
    )
      return new Response(error.message, {
        status: 422,
        headers: { "Cache-Control": "private, no-store" },
      });
    return new Response("Tagliandi non disponibili.", {
      status: 403,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
}
