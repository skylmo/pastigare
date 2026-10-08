export type OverviewEvent = {
  id: string;
  name: string;
  status: string;
  closesAt: Date;
  manager: { name: string; active: boolean } | null;
  days: { date: string }[];
  societies: unknown[];
};
export function eventIssues(e: OverviewEvent) {
  return [
    !e.manager
      ? "Assegna un gestore"
      : !e.manager.active
        ? "Verifica accesso gestore"
        : "",
    !e.days.length ? "Completa il menu" : "",
    !e.societies.length ? "Associa le società" : "",
  ].filter(Boolean);
}
export function eventMatches(
  e: OverviewEvent,
  p: Record<string, string>,
  now = new Date(),
) {
  const q = (p.q || "").trim().toLocaleLowerCase("it");
  return (
    (!q ||
      `${e.name} ${e.manager?.name || ""}`
        .toLocaleLowerCase("it")
        .includes(q)) &&
    (!p.status ||
      (p.status === "menu"
        ? !e.days.length
        : p.status === "expired"
          ? e.closesAt < now
          : e.status === p.status)) &&
    (!p.period || e.days.some((d) => d.date.startsWith(p.period)))
  );
}
export function overviewCounts(
  events: OverviewEvent[],
  managers: { active: boolean }[],
) {
  return {
    published: events.filter((e) => e.status === "PUBLISHED").length,
    activeManagers: managers.filter((m) => m.active).length,
    incomplete: events.filter((e) => eventIssues(e).length).length,
  };
}
