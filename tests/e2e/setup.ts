import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { prepareTestDatabase } from "../postgres";
export default async function setup() {
  mkdirSync("artifacts", { recursive: true });
  await prepareTestDatabase(process.env.DATABASE_URL!);
  if (process.env.PASTIGARE_CLEAN_TEST) {
    const { PrismaClient } = await import("@prisma/client");
    const { hashPassword } = await import("better-auth/crypto");
    const client = new PrismaClient();
    await client.user.create({
      data: {
        id: "clean-admin",
        name: "Gestore collaudo",
        email: "admin@example.test",
        role: "ADMIN",
        emailVerified: true,
        accounts: {
          create: {
            id: "clean-account",
            accountId: "clean-admin",
            providerId: "credential",
            password: await hashPassword("Test-PastiGare-2026!"),
          },
        },
      },
    });
    await client.user.create({
      data: {
        id: "clean-manager",
        name: "Gestore collaudo",
        email: "gestore@example.test",
        role: "MANAGER",
        emailVerified: true,
        accounts: {
          create: {
            id: "clean-manager-account",
            accountId: "clean-manager",
            providerId: "credential",
            password: await hashPassword("Test-PastiGare-2026!"),
          },
        },
      },
    });
    await client.$disconnect();
    return;
  }
  execFileSync(process.execPath, ["--import", "tsx", "scripts/demo.ts"], {
    env: {
      ...process.env,
      ALLOW_DEMO: "1",
      DEMO_PASSWORD: "Test-PastiGare-2026!",
      NODE_ENV: "development",
    },
    stdio: "pipe",
  });
}
