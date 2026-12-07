"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BillingFields } from "./billing-fields";
import { billingSchema, billingError } from "@/lib/billing";
import { DraftInput } from "@/lib/domain";
import { saveDraftAction, operationAction } from "@/app/actions";
import { ActionForm, Hidden } from "./forms";
import { dateLabel, money, countLabel } from "@/lib/format";
import { NO_CHOICE, NO_CHOICE_LABEL } from "@/lib/meal-choices";
type Day = {
  id: string;
  date: string;
  price: number;
  categories: {
    id: string;
    name: string;
    required: boolean;
    options: { id: string; name: string }[];
  }[];
};
export function BookingEditor({
  id,
  version,
  initial,
  days,
  labels,
  nextNumber,
}: {
  id: string;
  version: number;
  initial: DraftInput;
  days: Day[];
  labels: Record<string, number>;
  nextNumber: number;
}) {
  const [data, setData] = useState(initial),
    [dayId, setDayId] = useState(days[0]?.id || ""),
    [dirty, setDirty] = useState(false),
    [message, setMessage] = useState(""),
    [pending, start] = useTransition();
  // Temporary keys exist only in this editor; persistent IDs are issued by the server.
  const nextTemporaryId = useRef(0);
  const router = useRouter();
  useEffect(() => {
    const stored = localStorage.getItem("booking-day:" + id);
    if (days.some((d) => d.id === stored)) setDayId(stored!);
  }, [id, days]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const day = days.find((d) => d.id === dayId);
  const defaultChoices = (d: Day) =>
    Object.fromEntries(
      d.categories
        .filter((c) => c.options.length === 1)
        .map((c) => [c.id, c.options[0].id]),
    );
  const change = (participants: DraftInput["participants"]) => {
    setData({ ...data, participants });
    setDirty(true);
    setMessage("");
  };
  const update = (
    index: number,
    fn: (
      p: DraftInput["participants"][number],
    ) => DraftInput["participants"][number],
  ) => change(data.participants.map((p, i) => (i === index ? fn(p) : p)));
  const add = (source?: DraftInput["participants"][number]) =>
    change([
      ...data.participants,
      {
        id: "new-" + ++nextTemporaryId.current,
        name: "",
        meals: source
          ? source.meals.map((m) => ({ ...structuredClone(m), notes: "" }))
          : day
            ? [{ dayId: day.id, choices: defaultChoices(day) }]
            : [],
      },
    ]);
  const total = data.participants
    .flatMap((p) => p.meals)
    .reduce((n, m) => n + (days.find((d) => d.id === m.dayId)?.price || 0), 0);
  return (
    <section className="booking-editor">
      <div className="section-head">
        <h2>Partecipanti e pasti</h2>
        <span className="muted">
          {countLabel(data.participants.length, "partecipante", "partecipanti")}
        </span>
      </div>
      <p className="muted" id="meal-choice-help">
        Puoi rinunciare a una o più portate scegliendo «Nessuna scelta». Il
        prezzo del pasto rimane invariato. Scegli almeno un piatto per ogni
        pasto previsto.
      </p>
      <div className="toolbar editor-toolbar">
        <label>
          Giornata
          <select
            value={dayId}
            onChange={(e) => {
              setDayId(e.target.value);
              localStorage.setItem("booking-day:" + id, e.target.value);
            }}
          >
            {days.map((d) => (
              <option key={d.id} value={d.id}>
                {dateLabel(d.date)} · {money(d.price)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="secondary" onClick={() => add()}>
          Aggiungi partecipante
        </button>
      </div>
      {data.participants.length === 0 && (
        <p className="empty">
          Aggiungi il primo partecipante per scegliere i pasti.
        </p>
      )}
      {day &&
        data.participants.map((p, index) => {
          const meal = p.meals.find((m) => m.dayId === dayId);
          const number =
            labels[p.id] ??
            nextNumber +
              data.participants
                .slice(0, index)
                .filter((x) => x.id.startsWith("new-")).length;
          return (
            <div className="meal-row" key={p.id}>
              <label>
                Nome e cognome (facoltativo)
                <input
                  aria-label={"Nome atleta " + number}
                  value={p.name}
                  maxLength={120}
                  onChange={(e) =>
                    update(index, (x) => ({ ...x, name: e.target.value }))
                  }
                />
                <small>Atleta {number}</small>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!meal}
                  onChange={(e) =>
                    update(index, (x) => ({
                      ...x,
                      meals: e.target.checked
                        ? [...x.meals, { dayId, choices: defaultChoices(day) }]
                        : x.meals.filter((m) => m.dayId !== dayId),
                    }))
                  }
                />
                Pasto previsto
              </label>
              <div className="meal-choices">
                {meal ? (
                  day.categories.map((c) => (
                    <label key={c.id}>
                      {c.name}
                      {!c.required ? " (facoltativo)" : ""}
                      <select
                        aria-label={`${c.name} atleta ${number}`}
                        aria-describedby="meal-choice-help"
                        value={meal.choices[c.id] || ""}
                        onChange={(e) =>
                          update(index, (x) => ({
                            ...x,
                            meals: x.meals.map((m) =>
                              m.dayId === dayId
                                ? {
                                    ...m,
                                    choices: {
                                      ...m.choices,
                                      [c.id]: e.target.value,
                                    },
                                  }
                                : m,
                            ),
                          }))
                        }
                      >
                        <option value="">Seleziona</option>
                        <option value={NO_CHOICE}>{NO_CHOICE_LABEL}</option>
                        {c.options.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))
                ) : (
                  <p className="muted">Nessun pasto in questa giornata.</p>
                )}
                {meal && (
                  <label className="meal-notes">
                    Note alimentari atleta {number}
                    <textarea
                      maxLength={500}
                      value={meal.notes || ""}
                      placeholder="Intolleranze, allergie o altre esigenze"
                      onChange={(e) =>
                        update(index, (x) => ({
                          ...x,
                          meals: x.meals.map((m) =>
                            m.dayId === dayId
                              ? { ...m, notes: e.target.value }
                              : m,
                          ),
                        }))
                      }
                    />
                  </label>
                )}
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => add(p)}
                >
                  Duplica scelte
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    if (
                      window.confirm(
                        "Rimuovere il partecipante e tutti i suoi pasti?",
                      )
                    )
                      change(data.participants.filter((_, i) => i !== index));
                  }}
                >
                  Rimuovi
                </button>
              </div>
            </div>
          );
        })}
      <section className="panel" aria-label="Riepilogo della prenotazione">
        <h2>Riepilogo pasti</h2>
        <p>Controlla le giornate e le quantità prima di salvare e inviare.</p>
        <ul>
          {days.map((d) => {
            const meals = data.participants.filter((p) =>
              p.meals.some((m) => m.dayId === d.id),
            ).length;
            return meals > 0 ? (
              <li key={d.id}>
                {dateLabel(d.date)} · {countLabel(meals, "pasto", "pasti")} ·{" "}
                {money(meals * d.price)}
              </li>
            ) : null;
          })}
        </ul>
        <strong>Totale ordine: {money(total)}</strong>
      </section>
      <h2>Pagamento e fatturazione</h2>
      <label>
        Come vuoi pagare?
        <select
          value={data.paymentMethod || "TRANSFER"}
          onChange={(e) => {
            setData({
              ...data,
              paymentMethod: e.target.value as "TRANSFER" | "POS" | "CASH",
            });
            setDirty(true);
          }}
        >
          <option value="TRANSFER">Bonifico</option>
          <option value="POS">POS in sede</option>
          <option value="CASH">Contanti in sede</option>
        </select>
      </label>
      <BillingFields
        requested={data.invoiceRequested ?? false}
        value={data.billing || billingSchema.parse({})}
        onChange={(invoiceRequested, billing) => {
          setData({ ...data, invoiceRequested, billing });
          setDirty(true);
          setMessage("");
        }}
      />
      {data.invoiceRequested &&
        billingError(data.billing || billingSchema.parse({})) && (
          <p className="help">
            Puoi salvare la bozza e completare i dati di fatturazione prima di
            inviare.
          </p>
        )}
      <div className="sticky-actions">
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await saveDraftAction(id, version, data, "");
              setMessage(r.ok ? "Bozza salvata." : r.message);
              if (r.ok) {
                setDirty(false);
                router.refresh();
              }
            })
          }
        >
          {pending ? "Salvataggio…" : "Salva bozza"}
        </button>
        <span>
          {countLabel(
            data.participants.flatMap((p) => p.meals).length,
            "pasto",
            "pasti",
          )}{" "}
          · {money(total)}
        </span>
        {dirty && <span className="notice">Modifiche non salvate</span>}
      </div>
      {message && (
        <p
          role="status"
          className={message === "Bozza salvata." ? "success" : "error"}
        >
          {message}
        </p>
      )}
      {dirty && (
        <p className="help">Salva la bozza prima di inviare la prenotazione.</p>
      )}
      <div className="panel">
        <p>
          L’invio blocca le modifiche. Controlla il riepilogo salvato prima di
          confermare.
        </p>
        <ActionForm
          action={operationAction}
          confirm="Inviare la prenotazione? Dopo l’invio non potrai modificarla."
        >
          <Hidden name="id" value={id} />
          <Hidden name="version" value={version} />
          <Hidden name="op" value="submit" />
          <button
            disabled={
              dirty ||
              pending ||
              initial.participants.every((p) => p.meals.length === 0)
            }
          >
            Invia prenotazione
          </button>
        </ActionForm>
      </div>
    </section>
  );
}
