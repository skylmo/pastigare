import Link from "next/link";
import { headers } from "next/headers";
import { Brand } from "@/components/brand";
import { ActionForm, Hidden } from "@/components/forms";
import { PasswordField } from "@/components/password-field";
import { eventRegistrationAction } from "@/app/actions";
import { getRegistrationEvent } from "@/lib/event-registration";
import { auth } from "@/lib/auth";

export default async function Register({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const p = await searchParams;
  const h = await headers();
  let event;
  try {
    event = await getRegistrationEvent(p.token || "");
  } catch {
    return (
      <main className="auth">
        <Brand />
        <h1>Iscrizione all’evento</h1>
        <p className="error" role="alert">
          Iscrizioni non disponibili. Richiedi un link valido al gestore
          dell’evento.
        </p>
        <Link href="/login">Accedi a My Food</Link>
      </main>
    );
  }
  const session = await auth.api.getSession({ headers: h });
  const existing = p.existing === "1";
  const switchUrl = `/register?token=${encodeURIComponent(p.token)}${existing ? "" : "&existing=1"}`;
  return (
    <main className="auth">
      <Brand />
      <h1>Iscrivi la società a {event.name}</h1>
      {event.description && <p>{event.description}</p>}
      <p className="help">
        L’iscrizione associa la società all’evento. Potrai poi prenotare i pasti
        dal tuo account.
      </p>
      {session ? (
        <ActionForm action={eventRegistrationAction}>
          <Hidden name="token" value={p.token} />
          <p>Accesso corrente: {session.user.email}</p>
          <button>Iscrivi la mia società</button>
        </ActionForm>
      ) : (
        <>
          <ActionForm
            action={eventRegistrationAction}
            key={existing ? "join" : "create"}
          >
            <Hidden name="token" value={p.token} />
            <Hidden name="op" value={existing ? "join" : "create"} />
            <div className="stack">
              {!existing && (
                <>
                  <label>
                    Nome società
                    <input
                      name="name"
                      required
                      maxLength={120}
                      autoComplete="organization"
                    />
                  </label>
                  <label>
                    Nome e cognome referente
                    <input
                      name="contact"
                      required
                      maxLength={120}
                      autoComplete="name"
                    />
                  </label>
                  <label>
                    Telefono
                    <input
                      name="phone"
                      type="tel"
                      required
                      maxLength={40}
                      autoComplete="tel"
                    />
                  </label>
                </>
              )}
              <label>
                Email di accesso
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={200}
                  autoComplete="username"
                />
              </label>
              <PasswordField
                help={
                  existing
                    ? "Inserisci la password del tuo accesso società."
                    : "Scegli una password da 8 a 128 caratteri."
                }
                autoComplete={existing ? "current-password" : "new-password"}
              />
              {!existing && (
                <label>
                  Conferma password
                  <input
                    type="password"
                    name="confirm"
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                  />
                </label>
              )}
              <button>
                {existing
                  ? "Accedi e iscrivi la società"
                  : "Crea accesso e iscrivi la società"}
              </button>
            </div>
          </ActionForm>
          <p>
            <Link href={switchUrl}>
              {existing ? "Crea un nuovo accesso società" : "Ho già un accesso"}
            </Link>
          </p>
        </>
      )}
      <p>
        <Link href="/">Torna a My Food</Link>
      </p>
    </main>
  );
}
