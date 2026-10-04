import Link from "next/link";
import { isStaff } from "@/lib/domain";
import { currentUser } from "@/lib/session";
import { SignOut } from "./forms";
import { Navigation } from "./navigation";
export async function Shell({
  children,
  allowIncomplete = false,
}: {
  children: React.ReactNode;
  allowIncomplete?: boolean;
}) {
  const user = await currentUser(allowIncomplete);
  return (
    <>
      <header className="site-header">
        <Link className="brand" href="/">
          <img className="brand-logo" src="/my-food-logo.png" alt="my food" />
        </Link>
        <span className="identity">
          {user.society?.name || user.name} ·{" "}
          {user.role === "ADMIN"
            ? "Admin"
            : user.role === "MANAGER"
              ? "Gestore"
              : "Società"}
        </span>
        <div className="header-actions">
          {user.role === "SOCIETY" && <Link href="/profile">Dati società</Link>}
          <SignOut />
        </div>
      </header>
      {isStaff(user) && <Navigation admin={user.role === "ADMIN"} />}
      <main>{children}</main>
    </>
  );
}
