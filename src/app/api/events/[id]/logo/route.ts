import { currentUser } from "@/lib/session";
import { getEventLogo } from "@/lib/event-logo";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await currentUser(true);
  const logo = await getEventLogo(actor, (await params).id);
  if (!logo) return new Response(null, { status: 404 });
  const [header, data] = logo.split(",");
  return new Response(Buffer.from(data, "base64"), {
    headers: {
      "Content-Type": header.includes("png") ? "image/png" : "image/jpeg",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
