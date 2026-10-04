"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { dayAction } from "@/app/actions";
type Existing = {
  id: string;
  date: string;
  description: string;
  price: number;
  locked: boolean;
  categories: {
    name: string;
    required: boolean;
    options: { name: string }[];
  }[];
};
const COURSES = ["Primo", "Secondo", "Contorno", "Dolce"];
export function DayEditor({
  eventId,
  day,
}: {
  eventId: string;
  day?: Existing;
}) {
  const router = useRouter(),
    [pending, start] = useTransition(),
    [message, setMessage] = useState(""),
    [success, setSuccess] = useState(false);
  const [categories, setCategories] = useState(() => {
    const names = [
      ...COURSES,
      ...(day?.categories
        .filter((c) => !COURSES.includes(c.name))
        .map((c) => c.name) || []),
    ];
    return names.map((name) => {
      const existing = day?.categories.find((c) => c.name === name);
      return {
        name,
        required: existing?.required ?? true,
        options: existing?.options.map((o) => o.name) || [""],
      };
    });
  });
  function edit(i: number, j: number, value: string) {
    setCategories((cs) =>
      cs.map((c, ci) =>
        ci === i
          ? { ...c, options: c.options.map((v, oi) => (oi === j ? value : v)) }
          : c,
      ),
    );
    setMessage("");
  }
  return (
    <form
      className="menu-editor"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form),
          raw = String(f.get("price")).replace(",", ".");
        if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
          setSuccess(false);
          setMessage("Indica un prezzo valido, ad esempio 12,50.");
          return;
        }
        for (const c of categories) {
          if (c.options.some((v) => !v.trim())) {
            setSuccess(false);
            setMessage(
              `Completa tutti i piatti della sezione ${c.name}, oppure rimuovi il campo vuoto.`,
            );
            return;
          }
          if (
            new Set(c.options.map((v) => v.trim().toLowerCase())).size !==
            c.options.length
          ) {
            setSuccess(false);
            setMessage(
              `Hai inserito due volte lo stesso piatto nella sezione ${c.name}.`,
            );
            return;
          }
        }
        const [euros, cents = ""] = raw.split(".");
        start(async () => {
          const r = await dayAction({
            id: day?.id,
            eventId,
            date: f.get("date"),
            description: f.get("description"),
            price: Number(euros) * 100 + Number(cents.padEnd(2, "0")),
            categories: categories.map((c) => ({
              ...c,
              options: c.options.map((o) => o.trim()),
            })),
          });
          setSuccess(r.ok);
          setMessage(r.ok ? "Giornata e menu salvati." : r.message);
          if (r.ok) {
            if (!day) {
              form.reset();
              setCategories(
                COURSES.map((name) => ({
                  name,
                  required: true,
                  options: [""],
                })),
              );
            }
            router.refresh();
          }
        });
      }}
    >
      <fieldset disabled={pending || day?.locked}>
        <div className="form-section">
          <h3>Giornata e prezzo</h3>
          <div className="grid grid-three">
            <label>
              Data
              <input
                type="date"
                name="date"
                defaultValue={day?.date}
                required
              />
            </label>
            <label>
              Prezzo del pasto (€)
              <input
                name="price"
                inputMode="decimal"
                defaultValue={day ? (day.price / 100).toFixed(2) : ""}
                placeholder="12,50"
                required
              />
            </label>
            <label>
              Descrizione (facoltativa)
              <input
                name="description"
                defaultValue={day?.description || ""}
                maxLength={200}
              />
            </label>
          </div>
        </div>
        <div className="section-head">
          <h3>Componi il menu</h3>
          <span className="muted">Un campo per ogni alternativa</span>
        </div>
        <div className="course-grid">
          {categories.map((c, i) => (
            <section className="course-section" key={c.name}>
              <div className="course-heading">
                <span className="course-number">{i + 1}</span>
                <h4>{c.name}</h4>
              </div>
              <div className="stack">
                {c.options.map((option, j) => (
                  <div className="dish-field" key={j}>
                    <label>
                      {c.name} · piatto {j + 1}
                      <input
                        value={option}
                        onChange={(e) => edit(i, j, e.target.value)}
                        maxLength={160}
                        required
                        placeholder={
                          c.name === "Primo"
                            ? "Pasta al pomodoro"
                            : c.name === "Secondo"
                              ? "Pollo al forno"
                              : c.name === "Contorno"
                                ? "Patate al forno"
                                : "Crostata"
                        }
                      />
                    </label>
                    {c.options.length > 1 && (
                      <button
                        type="button"
                        className="remove-dish"
                        aria-label={`Rimuovi ${c.name.toLowerCase()} ${j + 1}`}
                        onClick={() => {
                          if (
                            !option ||
                            confirm("Rimuovere questo piatto dal menu?")
                          )
                            setCategories((cs) =>
                              cs.map((v, ci) =>
                                ci === i
                                  ? {
                                      ...v,
                                      options: v.options.filter(
                                        (_, oi) => oi !== j,
                                      ),
                                    }
                                  : v,
                              ),
                            );
                        }}
                      >
                        Rimuovi
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="add-option"
                disabled={c.options.length >= 30}
                onClick={() =>
                  setCategories((cs) =>
                    cs.map((v, ci) =>
                      ci === i ? { ...v, options: [...v.options, ""] } : v,
                    ),
                  )
                }
              >
                + Aggiungi alternativa · {c.name.toLowerCase()}
              </button>
            </section>
          ))}
        </div>
        <div className="form-footer">
          <button>{pending ? "Salvataggio…" : "Salva giornata e menu"}</button>
        </div>
      </fieldset>
      {day?.locked && (
        <p className="notice">
          Menu già utilizzato da un ordine inviato: non è modificabile.
        </p>
      )}
      {message && (
        <p
          role={success ? "status" : "alert"}
          className={success ? "success" : "error"}
        >
          {message}
        </p>
      )}
    </form>
  );
}
