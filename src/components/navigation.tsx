"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function Navigation({ admin = false }: { admin?: boolean }) {
  const path = usePathname();
  return (
    <nav aria-label="Menu principale">
      {[
        ["/admin", "Ordini e pagamenti"],
        ["/admin/kitchen", "Cucina"],
        ["/admin/pickup", "Ritiro pasti"],
        ["/admin/settings", "Impostazioni"],
        ...(admin ? [["/admin/managers", "Gestori"]] : []),
      ].map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={
            path === href || (href === "/admin" && path.startsWith("/bookings"))
              ? "page"
              : undefined
          }
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
