import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { db, ready } from "./db";
import { isStaff } from "./domain";
export async function currentUser(allowIncomplete = false) {
  // Read request data before connecting: authenticated pages render at runtime,
  // so a production build must not require a running database.
  const requestHeaders = await headers();
  await ready();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) redirect("/login");
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    include: { society: true },
  });
  if (
    !user?.active ||
    !["ADMIN", "MANAGER", "SOCIETY"].includes(user.role) ||
    (user.role === "SOCIETY" && !user.society?.active)
  )
    redirect("/login?disabled=1");
  if (
    !allowIncomplete &&
    user.role === "SOCIETY" &&
    !user.society?.profileCompleted
  )
    redirect("/profile");
  return user;
}
export async function staffUser() {
  const user = await currentUser();
  if (!isStaff(user)) redirect("/");
  return user;
}
export async function adminUser() {
  const user = await currentUser();
  if (user.role !== "ADMIN") redirect("/");
  return user;
}
