import { currentUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { ActionForm } from "@/components/forms";
import { profileAction } from "@/app/actions";
export default async function Profile() {
  const user = await currentUser(true);
  const s = user.society;
  if (!s) redirect("/");
  return (
    <Shell allowIncomplete>
      <h1>
        {s.profileCompleted ? "Dati della società" : "Completa il tuo profilo"}
      </h1>
      <p>
        Servono solo il nome della società e i contatti del referente. Potrai
        richiedere la fattura quando scegli come pagare l’ordine.
      </p>
      <ActionForm action={profileAction}>
        <div className="grid grid-three">
          <label>
            Nome della società
            <input
              name="name"
              defaultValue={s.name === "Società da completare" ? "" : s.name}
              required
              minLength={2}
              maxLength={160}
              autoComplete="organization"
            />
          </label>
          <label>
            Nome referente
            <input
              name="contact"
              defaultValue={s.contact}
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
            />
          </label>
          <label>
            Telefono referente
            <input
              name="phone"
              type="tel"
              defaultValue={s.phone}
              required
              minLength={5}
              maxLength={40}
              autoComplete="tel"
            />
          </label>
        </div>
        <p>
          <button>Salva dati e continua</button>
        </p>
      </ActionForm>
    </Shell>
  );
}
