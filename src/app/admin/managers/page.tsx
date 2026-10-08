import Link from "next/link";
import { adminUser } from "@/lib/session";
import { db } from "@/lib/db";
import { Shell } from "@/components/shell";
import { ActionForm, Hidden } from "@/components/forms";
import { PasswordField } from "@/components/password-field";
import { managerAction } from "@/app/actions";

export default async function Managers({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await adminUser();
  const p = await searchParams,
    q = (p.q || "").trim().slice(0, 120).toLocaleLowerCase("it");
  const managers = await db.user.findMany({
    where: { role: "MANAGER" },
    orderBy: { name: "asc" },
    include: { managedEvents: true },
  });
  const filtered = managers.filter(
    (m) => !q || `${m.name} ${m.email}`.toLocaleLowerCase("it").includes(q),
  );
  return (
    <Shell>
      <h1>Gestori</h1>
      <p>
        Crea gli accessi dei gestori e assegna gli eventi dalle impostazioni.
        Ogni gestore vede solo gli eventi assegnati; l’admin può intervenire su
        tutti.
      </p>
      <details className="panel" open={managers.length === 0}>
        <summary>Aggiungi gestore</summary>
        <ActionForm action={managerAction}>
          <Hidden name="op" value="create" />
          <div className="form-section grid">
            <label>
              Nome gestore
              <input name="name" required maxLength={120} />
            </label>
            <label>
              Email di accesso
              <input type="email" name="email" required maxLength={200} />
            </label>
            <PasswordField />
          </div>
          <div className="form-footer">
            <button>Crea gestore</button>
          </div>
        </ActionForm>
      </details>
      <form className="toolbar event-picker">
        <label>
          Cerca gestore
          <input
            name="q"
            type="search"
            defaultValue={p.q || ""}
            maxLength={120}
            placeholder="Nome o email"
          />
        </label>
        <button className="secondary">Cerca</button>
        {q && <Link href="/admin/managers">Ripristina ricerca</Link>}
      </form>
      {q && !filtered.length && (
        <p className="empty">
          Nessun gestore corrisponde alla ricerca. Modifica nome o email oppure
          ripristina l’elenco.
        </p>
      )}
      {managers.length === 0 ? (
        <p className="empty">
          Nessun gestore. Crea il primo accesso per assegnare un evento.
        </p>
      ) : (
        <div className="table-wrap">
          <table className="mobile-table">
            <thead>
              <tr>
                <th>Gestore</th>
                <th>Eventi assegnati</th>
                <th>Accesso</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((manager) => (
                <tr key={manager.id} id={`gestore-${manager.id}`}>
                  <td>
                    <strong>{manager.name}</strong>
                    <br />
                    {manager.email}
                    <br />
                    <span
                      className={
                        "status " + (manager.active ? "PAID" : "CANCELLED")
                      }
                    >
                      {manager.active ? "Attivo" : "Disattivato"}
                    </span>
                  </td>
                  <td data-label="Eventi assegnati">
                    {manager.managedEvents.length
                      ? manager.managedEvents.map((event) => (
                          <p key={event.id}>
                            <Link
                              href={`/admin/settings?event=${event.id}&edit=1`}
                            >
                              {event.name}
                            </Link>
                          </p>
                        ))
                      : "Nessun evento"}
                  </td>
                  <td data-label="Accesso">
                    <details className="inline-details">
                      <summary>Reimposta password</summary>
                      <ActionForm
                        action={managerAction}
                        confirm="Sostituire la password? Il gestore dovrà accedere nuovamente."
                      >
                        <Hidden name="op" value="password" />
                        <Hidden name="id" value={manager.id} />
                        <PasswordField label="Nuova password" />
                        <button>Salva nuova password</button>
                      </ActionForm>
                    </details>
                    <ActionForm
                      action={managerAction}
                      confirm={
                        manager.active
                          ? "Disattivare l’accesso del gestore?"
                          : undefined
                      }
                    >
                      <Hidden name="op" value="active" />
                      <Hidden name="id" value={manager.id} />
                      <Hidden name="active" value={String(!manager.active)} />
                      <button className="text-button">
                        {manager.active
                          ? "Disattiva accesso"
                          : "Riattiva accesso"}
                      </button>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
