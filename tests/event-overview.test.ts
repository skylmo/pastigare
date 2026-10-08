import { test } from "node:test";
import assert from "node:assert/strict";
import {
  eventIssues,
  eventMatches,
  overviewCounts,
  OverviewEvent,
} from "../src/lib/event-overview";
const now = new Date("2026-10-04T12:00:00Z");
const complete: OverviewEvent = {
  id: "one",
  name: "Trofeo Riviera",
  status: "PUBLISHED",
  closesAt: new Date("2026-10-12"),
  manager: { name: "Giulia Bianchi", active: true },
  days: [{ date: "2026-10-15" }],
  societies: [{}],
};
test("stato pubblicato indipendente da menu e conteggi deduplicati", () => {
  const incomplete = { ...complete, days: [], societies: [], manager: null };
  assert.deepEqual(
    overviewCounts(
      [complete, incomplete],
      [{ active: true }, { active: false }],
    ),
    { published: 2, activeManagers: 1, incomplete: 1 },
  );
  assert.equal(eventIssues(incomplete).length, 3);
  assert.equal(eventMatches(incomplete, { status: "PUBLISHED" }, now), true);
  assert.equal(eventMatches(incomplete, { status: "menu" }, now), true);
});
test("ricerca evento o gestore, periodo delle giornate reali e scadenza", () => {
  assert.equal(
    eventMatches(complete, { q: "  GIULIA ", period: "2026-10" }, now),
    true,
  );
  assert.equal(eventMatches(complete, { q: "Milano" }, now), false);
  assert.equal(eventMatches(complete, { period: "2026-11" }, now), false);
  assert.equal(
    eventMatches({ ...complete, days: [] }, { period: "2026-10" }, now),
    false,
  );
  assert.equal(eventMatches(complete, { status: "expired" }, now), false);
  assert.equal(
    eventMatches(
      { ...complete, closesAt: new Date("2026-10-01") },
      { status: "expired" },
      now,
    ),
    true,
  );
});
test("gestore inattivo richiede intervento senza alterare disponibilità dell’evento", () => {
  const e = { ...complete, manager: { name: "Giulia", active: false } };
  assert.deepEqual(eventIssues(e), ["Verifica accesso gestore"]);
  assert.equal(e.status, "PUBLISHED");
});
