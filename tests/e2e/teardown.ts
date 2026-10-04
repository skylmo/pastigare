import { dropTestDatabase } from "../postgres";
export default async function teardown() {
  await dropTestDatabase(process.env.DATABASE_URL!);
}
