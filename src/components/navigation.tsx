"use client";
import Link from "next/link";
import { Icon } from "./icons";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
export function Navigation({
  admin = false,
  eventId = "",
}: {
  admin?: boolean;
  eventId?: string;
}) {
  const path = usePathname(),
    params = useSearchParams(),
    [open, setOpen] = useState(false);
  const contextual =
    eventId &&
    (path === "/admin" ||
      path.startsWith("/bookings") ||
      ["/admin/settings", "/admin/kitchen", "/admin/pickup"].includes(path)) &&
    params.get("section") !== "societies";
  const links = admin
    ? [
        ["/admin", "Panoramica"],
        ["/admin/events", "Eventi"],
        ["/admin/managers", "Gestori"],
        ["/admin/settings?section=societies", "Società e accessi"],
        ["/admin/preferences", "Impostazioni"],
        ["/admin/mail-logs", "Registro invii email"],
      ]
    : [
        ["/admin", "Ordini e pagamenti"],
        ["/admin/kitchen", "Cucina"],
        ["/admin/pickup", "Ritiro pasti"],
        ["/admin/settings", "Menu e società"],
        ["/admin/mail-logs", "Registro invii email"],
        ["/admin/settings?section=societies", "Società e accessi"],
      ];
  return (
    <div className={admin ? "admin-navigation" : "manager-navigation"}>
      <button
        className="secondary menu-toggle"
        aria-expanded={open}
        aria-controls="main-navigation"
        onClick={() => setOpen(!open)}
      >
        {open ? "Chiudi menu" : "Apri menu"}
      </button>
      <nav
        id="main-navigation"
        className={open ? "is-open" : ""}
        aria-label="Menu principale"
      >
        {links.map(([href, label]) => {
          const target = new URL(href, "http://localhost"),
            societies = target.searchParams.get("section") === "societies";
          const active =
            path === target.pathname &&
            (path !== "/admin/settings" ||
              societies === (params.get("section") === "societies")) &&
            !(admin && contextual && href === "/admin");
          if (!admin && eventId) target.searchParams.set("event", eventId);
          return (
            <Link
              key={href}
              href={target.pathname + target.search}
              aria-current={active ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              <Icon name={label} />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
export function EventNavigation({ eventId }: { eventId: string }) {
  const path = usePathname(),
    params = useSearchParams();
  return (
    <nav className="event-navigation" aria-label="Strumenti dell’evento">
      {[
        ["/admin/settings", "Configurazione"],
        ["/admin", "Ordini e pagamenti"],
        ["/admin/kitchen", "Cucina"],
        ["/admin/pickup", "Ritiro pasti"],
      ].map(([href, label]) => {
        const query = new URLSearchParams({ event: eventId });
        if (href !== "/admin/settings" && params.get("day"))
          query.set("day", params.get("day")!);
        if (href !== "/admin/settings" && params.get("society"))
          query.set("society", params.get("society")!);
        if (params.get("return")) query.set("return", params.get("return")!);
        return (
          <Link
            key={href}
            href={`${href}?${query}`}
            aria-current={
              path === href ||
              (href === "/admin" && path.startsWith("/bookings"))
                ? "page"
                : undefined
            }
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
