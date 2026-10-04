import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { transaction, audit } from "./domain";
const schema = z.object({
  email: z
    .email()
    .max(200)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(8).max(128),
});
export async function registerSociety(input: unknown) {
  const data = schema.parse(input);
  const password = await hashPassword(data.password);
  return transaction(async (tx) => {
    const society = await tx.society.create({
      data: { name: "Società da completare", contact: "", email: data.email },
    });
    const user = await tx.user.create({
      data: {
        id: randomUUID(),
        name: data.email,
        email: data.email,
        role: "SOCIETY",
        active: true,
        emailVerified: false,
        societyId: society.id,
      },
    });
    await tx.account.create({
      data: {
        id: randomUUID(),
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password,
      },
    });
    await audit(tx, user, "REGISTRAZIONE", society.id);
    return user;
  });
}
