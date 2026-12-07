import Link from "next/link";
import { adminUser } from "@/lib/session";
import { db } from "@/lib/db";
import { Shell } from "@/components/shell";
import { timeLabel } from "@/lib/format";
import { mailConfigured, mailTransportLabel } from "@/lib/mail-transport";
export default async function MailLogs({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await adminUser();
  const p = await searchParams;
  const failed = p.status === "error";
  const where = {
    ...(failed ? { status: "ERROR" } : {}),
  };
  const page = Math.max(
    1,
    Math.min(10000, Number.parseInt(p.page || "1", 10) || 1),
  );
  const [logs, count] = await Promise.all([
    db.mailLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 30,
      skip: (page - 1) * 30,
    }),
    db.mailLog.count({ where }),
  ]);
  const query = failed ? "&status=error" : "";
  return (
    <Shell>
      <h1>Registro invii email</h1>
      <p className="help">
        Tutti gli invii del servizio.{" "}
        La presa in carico da parte del servizio email non garantisce la
        consegna in casella: verifica anche spam e notifiche di mancata
        consegna.
      </p>
      {!mailConfigured() && (
        <p className="notice">
          Invio email da configurare. Imposta SMTP_FROM e MAIL_TRANSPORT
          nell’ambiente del server, poi riavvia l’applicazione.
        </p>
      )}
      <form className="toolbar">
        <label>
          Esito
          <select name="status" defaultValue={failed ? "error" : "all"}>
            <option value="all">Tutti gli invii</option>
            <option value="error">Solo errori</option>
          </select>
        </label>
        <button className="secondary">Filtra</button>
      </form>
      {!logs.length ? (
        <p className="empty">Nessun invio da mostrare.</p>
      ) : (
        <div className="table-wrap">
          <table className="mobile-table">
            <thead>
              <tr>
                <th>Data e riferimento</th>
                <th>Email</th>
                <th>Esito e diagnostica</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td>
                    {timeLabel(log.createdAt)}
                    <br />
                    <small>{log.id}</small>
                  </td>
                  <td>
                    {log.kind === "ACCESS"
                      ? "Link password"
                      : log.kind === "TICKETS_RECORD"
                        ? "Aggiornamento storico tagliandi"
                        : "Email e tagliandi"}
                    <br />
                    {log.recipient || "Destinatario non disponibile"}
                  </td>
                  <td>
                    <span
                      className={`status ${log.status === "SENT" ? "PAID" : "CANCELLED"}`}
                    >
                      {log.status === "SENT"
                        ? "Presa in carico dal servizio email"
                        : "Errore"}
                    </span>
                    {log.diagnostic && (
                      <pre className="mail-diagnostic">{log.diagnostic}</pre>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="toolbar">
        {page > 1 && <Link href={`?page=${page - 1}${query}`}>Precedenti</Link>}
        <span>
          {count} invii · pagina {page}
        </span>
        {page * 30 < count && (
          <Link href={`?page=${page + 1}${query}`}>Successivi</Link>
        )}
      </div>
      <p className="help">
        Canale attuale: {mailTransportLabel()}. Con sendmail, ESENDMAIL indica
        un errore del comando; ENOENT un percorso inesistente; EACCES un
        problema di permessi. Consulta stderr e i log email di Enhance.
      </p>
      <p className="help">
        Errori SMTP frequenti: EAUTH / 535 = credenziali o autorizzazione;
        ECONNECTION / ETIMEDOUT = host, porta o rete; errori di certificato =
        TLS; 550 / 553 = destinatario o mittente rifiutato. Il dettaglio è anche
        nei log Node.js con prefisso [mail]. Dopo aver corretto la
        configurazione SMTP, riavvia l’app e riprova dalla società o
        dall’ordine.
      </p>
    </Shell>
  );
}
