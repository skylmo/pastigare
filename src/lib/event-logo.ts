import sharp from "sharp";
import { db } from "./db";
import {
  Actor,
  requireStaff,
  requireEventAccess,
  eventScope,
  isStaff,
  transaction,
  audit,
  RuleError,
} from "./domain";
export const maxLogoBytes = 512 * 1024;
export async function readLogo(file: File) {
  if (!file.size || file.size > maxLogoBytes)
    throw new RuleError("Il logo deve pesare al massimo 512 KB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!png && !jpeg) throw new RuleError("Scegli un’immagine PNG o JPEG.");
  try {
    const decoder = sharp(bytes, {
      limitInputPixels: 4096 * 4096,
      failOn: "warning",
    });
    const info = await decoder.metadata();
    if (
      !info.width ||
      !info.height ||
      info.width > 4096 ||
      info.height > 4096 ||
      (info.pages || 1) > 1
    )
      throw new Error("dimensioni o immagine animata");
    // Decode the image fully and strip metadata/trailing content before storing it.
    const image = await decoder
      .rotate()
      .resize({
        width: 1024,
        height: 1024,
        fit: "inside",
        withoutEnlargement: true,
      })
      .png()
      .toBuffer();
    if (image.length > maxLogoBytes) throw new Error("dimensione normalizzata");
    return `data:image/png;base64,${image.toString("base64")}`;
  } catch {
    throw new RuleError(
      "Immagine non valida: usa PNG o JPEG statico, massimo 512 KB e 4096 × 4096 pixel.",
    );
  }
}
export async function saveEventLogo(
  a: Actor,
  eventId: string,
  file: File | null,
  remove = false,
) {
  requireStaff(a);
  // Check access before decoding uploaded content.
  await requireEventAccess(db, a, eventId);
  if (!remove && (!file || !file.size))
    throw new RuleError("Seleziona un logo da caricare.");
  const logo = remove ? null : await readLogo(file!);
  await transaction(async (tx) => {
    await requireEventAccess(tx, a, eventId);
    await tx.event.update({ where: { id: eventId }, data: { logo } });
    await audit(
      tx,
      a,
      remove ? "LOGO_EVENTO_RIMOSSO" : "LOGO_EVENTO_SALVATO",
      eventId,
    );
  });
}
export async function getEventLogo(a: Actor, id: string) {
  const access = isStaff(a)
    ? eventScope(a)
    : a.role === "SOCIETY" && a.societyId
      ? {
          OR: [
            { societies: { some: { societyId: a.societyId } } },
            { bookings: { some: { societyId: a.societyId } } },
          ],
        }
      : { id: "__forbidden__" };
  const event = await db.event.findFirst({
    where: { id, ...access },
    select: { logo: true },
  });
  return event?.logo || null;
}
