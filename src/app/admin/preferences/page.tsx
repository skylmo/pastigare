import Link from "next/link";
import { adminUser } from "@/lib/session";
import { smtpConfigured } from "@/lib/mail";
import { Shell } from "@/components/shell";
export default async function Preferences() {
  await adminUser();
  return (
    <Shell>
      <h1>Impostazioni del servizio</h1>
      <section className="panel">
        <h2>Invio email</h2>
        <p className="status">
          {smtpConfigured() ? "SMTP configurato" : "SMTP non configurato"}
        </p>
        <p>
          L’invio dei tagliandi si avvia dal dettaglio dell’ordine. La
          configurazione SMTP è gestita nell’ambiente del server.
        </p>
        <Link href="/admin/mail-logs">Registro invii email e diagnostica</Link>
      </section>
      <section className="panel">
        <h2>Configurazione degli eventi</h2>
        <p>
          Scadenza, società, menu e dati del bonifico sono specifici di ogni
          evento.
        </p>
        <Link className="button secondary" href="/admin/events">
          Scegli un evento
        </Link>
      </section>
    </Shell>
  );
}
