import { z } from "zod";
import { Actor, RuleError, transaction, audit } from "./domain";
const schema = z.object({
  name: z.string().trim().min(2).max(160),
  contact: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(5).max(40),
});
export async function saveProfile(a: Actor, input: unknown) {
  const data = schema.parse(input);
  if (!a.societyId) throw new RuleError("Società non disponibile.");
  return transaction(async (tx) => {
    await tx.society.update({
      where: { id: a.societyId! },
      data: { ...data, profileCompleted: true },
    });
    await tx.user.updateMany({
      where: { societyId: a.societyId! },
      data: { name: data.contact },
    });
    await audit(tx, a, "ANAGRAFICA_AGGIORNATA", a.societyId!);
  });
}
