# PastiGare

Prenotazioni pasti per società sportive, con PostgreSQL, tagliandi PDF, cucina e banco ritiri. Un admin amministra il servizio per più eventi e gestori; ogni evento ha un gestore assegnato.

## Ruoli e accessi

| Ruolo | Compiti |
| --- | --- |
| Admin (`ADMIN`) | Crea gli accessi dei gestori, li attiva/disattiva, reimposta le password, crea e assegna gli eventi. Può intervenire su tutti gli eventi, società, menu, ordini, incassi e ritiri per fornire supporto. |
| Gestore (`MANAGER`) | Configura giornate, menu e prezzi, associa le società e inserisce i dati per il bonifico dei propri eventi. Gestisce ordini, pagamenti ricevuti, tagliandi, cucina, esportazioni e ritiri. Nome, descrizione, scadenza, stato e assegnazione dell’evento sono riservati all’admin. |
| Società (`SOCIETY`) | Completa il profilo, prenota negli eventi associati, consulta i propri ordini e scarica i tagliandi autorizzati. |

I controlli sugli eventi si applicano anche alle azioni del server, agli URL diretti, ai PDF, ai CSV e ai codici di ritiro. Riassegnare un evento toglie al precedente gestore l’accesso a ordini, menu, incassi e ritiri di quell’evento. Disattivare un gestore chiude le sue sessioni; l’admin mantiene l’accesso agli eventi per supporto e riassegnazione.

Le società create da un gestore appartengono alla sua gestione. Un gestore vede anche le società associate ai propri eventi. Da **Configurazione evento → Iscrizione autonoma delle società** lo staff copia il link pubblico dell’evento. Il referente può creare un accesso con nome società, referente, telefono, email e password, oppure usare **Ho già un accesso**: la società viene associata automaticamente all’evento. Le iscrizioni richiedono evento pubblicato, gestore attivo e scadenza non trascorsa. Le nuove società appartengono al gestore assegnato. L’API generica di signup resta disabilitata. Per rimuovere una società dall’evento, togliere la spunta in **Società associate** e salvare; gli ordini precedenti restano consultabili.

Gli accessi possono essere creati anche dallo staff. In questo caso viene inviata un’email con un link monouso, valido 24 ore, per scegliere la password. In **Società e accessi → Invia link password** è possibile reinviarlo; il nuovo link sostituisce il precedente. La password esistente resta valida fino all’utilizzo del link. Per account condivisi con eventi di altri gestori, password e disattivazione restano riservate all’admin.

Solo l’admin può **cancellare una società**: la conferma esplicita indica che verranno eliminati accesso, iscrizioni a tutti gli eventi, ordini, pagamenti e tagliandi. Solo l’admin può **cancellare un evento**, purché non abbia società associate né ordini storici; vengono eliminati anche giornate, menu e logo. Entrambe le cancellazioni sono atomiche e registrate nell’audit. La migrazione `202610080002_event_registration` assegna un token di iscrizione univoco anche agli eventi esistenti: applicarla con `npm run db:migrate` prima di avviare questa versione.

## Sviluppo locale

Richiede Node.js 24, npm e PostgreSQL. Le dipendenze sono fissate in `package-lock.json`.

```sh
npm ci
# Copiare .env.example in .env e configurare BETTER_AUTH_SECRET.
npm run db:generate
npm run db:bootstrap
npm run db:migrate
npm run admin -- admin@example.it "Nome admin"
npm run dev
```

In PowerShell copiare il file con `Copy-Item .env.example .env`. L’esempio di sviluppo usa PostgreSQL su localhost, database `pastigare` e le credenziali locali concordate. `db:bootstrap` crea il database solo se manca e funziona esclusivamente su localhost. In produzione il database va predisposto dal responsabile del server, con un utente dedicato.

Aprire [http://localhost:3000](http://localhost:3000). Il comando `admin` stampa un link monouso di 24 ore per impostare la password dell’admin. Può rigenerarlo per un admin esistente, senza trasformare un gestore o una società in admin.

La lunghezza minima delle password è 8 caratteri per admin, gestori, società, attivazione e demo; il limite massimo degli account è 128 caratteri.

| Variabile | Uso |
| --- | --- |
| `DATABASE_URL` | URL PostgreSQL, per esempio `postgresql://utente:password@localhost:5432/pastigare?schema=public`. Codificare eventuali caratteri speciali della password nell’URL. |
| `BETTER_AUTH_URL` | URL pubblico esatto dell’applicazione. |
| `BETTER_AUTH_SECRET` | Segreto casuale di almeno 32 caratteri, esterno a Git. |
| `MAIL_TRANSPORT`, `SENDMAIL_PATH` | Canale di invio: `sendmail` (predefinito) o `smtp`. Percorso predefinito `/usr/sbin/sendmail`. |
| `SMTP_FROM` | Mittente autorizzato per il sito; necessario per entrambi i canali. |
| `SMTP_HOST` | Server di invio quando `MAIL_TRANSPORT=smtp`. |
| `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` | Configurazione del server SMTP. |

Per generare il segreto: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

La demo facoltativa funziona solo in sviluppo. In PowerShell impostare `$env:ALLOW_DEMO='1'` e `$env:DEMO_PASSWORD='una-password-di-test'`, poi `npm run demo`. Crea `admin@example.test`, `gestore@example.test` e `societa@example.test`, con la password scelta. Il gestore ha un evento assegnato e la società dimostrativa. L’IBAN demo non è utilizzabile.

## Procedura operativa

1. L’admin crea il gestore da **Gestori**, poi un evento da **Impostazioni → Nuovo evento**, scegliendo il gestore assegnato e la scadenza. Società, menu e dati bancari possono essere completati successivamente. Un gestore può avere più eventi; un evento ha un solo gestore alla volta.
2. Il gestore crea le società e le associa all’evento, aggiunge giornate, prezzi e piatti. Finché manca il menu le società vedono **Menu in preparazione**. I dati bancari sono necessari prima dell’invio di un ordine con bonifico. **Modifica evento** permette anche di disabilitare o riattivare l’evento.
3. Le società ricevono un accesso creato dal gestore e scelgono la password dal link ricevuto via email. Completano nome società, referente e telefono. I dati fiscali vengono richiesti nel singolo ordine solo quando è selezionata la fattura.
4. Il referente aggiunge partecipanti e pasti, sceglie bonifico, POS o contanti, salva e invia. Primo, secondo, contorno e dolce sono configurabili con più alternative. Ogni atleta/giornata può avere note alimentari.
5. Quando riceve il saldo, il gestore apre l’ordine e usa **Segna pagamento ricevuto**, indicando data, riferimento e note facoltative. Funziona per bonifico, POS e contanti. L’ordine diventa pagato; vengono registrati importo, operatore e data della conferma. Il pagamento riguarda l’intero ordine, senza rate parziali.
6. Per POS/contanti è possibile **Autorizzare i tagliandi** prima dell’incasso: l’ordine resta da pagare. La successiva registrazione del saldo conserva i codici già emessi. L’invio di email e PDF è esplicito; SMTP non configurato non impedisce il download.
7. Il gestore consulta totali cucina ed esportazioni, poi registra i ritiri tramite il codice del tagliando. L’admin può eseguire le stesse operazioni su ogni evento.

Più ordini possono appartenere alla stessa società/evento, con un solo ordine in bozza alla volta. I pasti aggiunti hanno un saldo separato; ordini pagati e tagliandi precedenti restano validi. I PDF A4 contengono dieci tagliandi, in due colonne per cinque righe, con codici di sei caratteri. I codici storici sono conservati.

Menu e prezzi si bloccano al primo invio; piatti usati in bozze non sono rimovibili. Revoche, annullamenti e correzioni dei ritiri richiedono una motivazione. Pagamenti e correzioni hanno uno storico; i ritiri impediscono la revoca del pagamento. Gli eventi scaduti/disabilitati restano consultabili. Admin e gestore assegnato possono compilare per una società dopo la scadenza. Gli orari sono salvati in UTC e mostrati in Europe/Rome.

## Passaggio da SQLite

PostgreSQL usa una nuova migrazione iniziale in `prisma/migrations`. La cronologia SQLite è conservata in `prisma/legacy-sqlite-migrations` e non deve essere applicata a PostgreSQL. Non cambiare semplicemente il provider su un database di produzione senza importare i dati.

1. Fermare la vecchia applicazione ed effettuare il backup SQLite, includendo gli eventuali WAL/SHM.
2. Configurare un database PostgreSQL vuoto, generare il client e applicare `npm run db:migrate`.
3. Eseguire `npm run db:import-sqlite -- percorso/database.db`.
4. Accedere nuovamente come admin e creare/assegnare i gestori agli eventi precedenti.
5. Avviare il nuovo servizio e verificare ordini, pagamenti, tagliandi ed esportazioni.

L’importazione legge una fotografia coerente del database SQLite, incluso il WAL, e scrive in una transazione PostgreSQL. Conserva ID, account/password, menu, ordini, fatture, pagamenti, codici e registro operazioni. Rifiuta una destinazione già popolata e non modifica il database sorgente. Le sessioni vengono invalidate. Gli utenti storici `ADMIN` restano admin; gli eventi importati senza gestore rimangono accessibili all’admin fino all’assegnazione. Conservare la copia SQLite per un eventuale ripristino.

Il database locale `prisma/dev.db` è stato importato nel database PostgreSQL `pastigare` durante questa ristrutturazione.

## Verifiche

```sh
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run test:clean
python tests/backup_test.py
```

I test di dominio e browser usano schemi PostgreSQL temporanei con prefisso `pastigare_test_`, su localhost, separati dai dati di sviluppo; vengono eliminati al termine. `TEST_DATABASE_URL` può scegliere un altro database PostgreSQL locale. `PASTIGARE_TEST_PORT` sceglie la porta del server browser (predefinita 3000). Schermate e PDF sono in `artifacts/`, esclusi da Git.

I test coprono importi, ordini aggiuntivi, menu, versioni, concorrenza, 35 società/400 pasti, incassi POS/contanti, ruoli, isolamento tra gestori, riassegnazione e importazione SQLite. Il collaudo pulito verifica creazione società/evento/menu e partecipanti, anche senza `crypto.randomUUID` nel browser HTTP. Il test backup richiede `pg_dump`, `pg_restore` e `psql` nel PATH; per il container PostgreSQL locale usare `$env:PG_DOCKER_CONTAINER='postgres_db'`.

## Installazione e backup

Per hosting gestiti con **Enhance**, eseguire `npm run package:release -- --enhance`: genera `dist/pastigare-enhance.zip`, con istruzioni [deploy/ENHANCE.md](deploy/ENHANCE.md) e `.env.example` dedicato. Il pannello avvia direttamente `node start.cjs` e gestisce il processo; non serve PM2. Richiede Node.js 24, Linux x64 con OpenSSL 3, PostgreSQL e accesso SSH per migrazioni e creazione admin (oppure assistenza del provider). Estrarre fuori dalla document root.

`npm run package:release` compila Next.js e genera **`dist/pastigare-standalone.zip`**, pronto per Ubuntu/Debian Linux x64 con OpenSSL 3 e Node.js 24. Ogni pubblicazione sostituisce lo ZIP precedente; le cartelle temporanee vengono eliminate anche in caso di errore. Non serve PostgreSQL locale per preparare il pacchetto.

Lo ZIP contiene `server.js`, `.next`, `public`, le dipendenze runtime, la configurazione PM2, `.env.example` e gli strumenti di migrazione/admin. Non include `.env`, credenziali, database, dati demo o risultati dei test. `artifacts/` è riservata ai risultati dei test e può essere svuotata.

Sul server estrarre lo ZIP in `/srv/pastigare`, copiare `.env.example` in `.env` e impostare i parametri. Eseguire `node manage.cjs migrate`, poi `pm2 start ecosystem.config.cjs` e `pm2 save`. Non occorrono `npm install` o una build sul server. Vedere [deploy/INSTALLAZIONE.md](deploy/INSTALLAZIONE.md) per prima installazione e aggiornamenti.

Il collaudo completo facoltativo si esegue con `npm run package:release -- --smoke-test` e usa uno schema PostgreSQL locale temporaneo. `--skip-build` riutilizza la build esistente, solo quando è già aggiornata.

`python3 backup.py` legge `DATABASE_URL` dall’ambiente o dal `.env` accanto allo script. Usa `pg_dump` in formato custom, verifica l’archivio con `pg_restore --list` e conserva gli ultimi 14 backup riusciti. Un errore non sostituisce un backup valido. Installare client PostgreSQL compatibili con la versione del server e conservare copie fuori dal server. Il backup viene scritto in `backups/`; il database risiede nel server PostgreSQL.

Per ripristinare usare `pg_restore --dbname=<URL-libpq-destinazione> --no-owner --no-acl --exit-on-error backup.dump` su un database vuoto, senza il parametro Prisma `?schema=...` nell’URL. Conservare anche `.env`, configurazione e versione del codice. Il backup del solo filesystem dell’applicazione non include PostgreSQL.

Non sono previsti pagamenti online, rimborsi, sincronizzazione offline o più referenti per società.

## Ripristino dei dati di prova locali

`npm run demo:reset` svuota il database PostgreSQL locale configurato in `DATABASE_URL` e crea sei account, tre eventi, tre società e sei ordini di esempio (bozza, inviati, pagati e annullati), con menu, pagamenti e tagliandi. Impostare `ALLOW_DEMO=1` e `DEMO_PASSWORD` (8-128 caratteri). Il comando rifiuta database remoti e ambienti di produzione; eliminazione e inserimento avvengono in una sola transazione. Tutte le sessioni precedenti vengono eliminate. I dati sono fittizi e l’IBAN non va usato per bonifici.


## Email di accesso, diagnostica e logo evento

- Alla creazione di una società l’email di accesso parte automaticamente. La password manuale è facoltativa; senza password manuale l’account riceve una credenziale casuale non mostrata e il referente sceglie la propria dal link. Se SMTP manca o l’invio fallisce, la società rimane creata: correggere la configurazione e usare **Invia link password**, oppure impostare manualmente una password da **Reimposta password**.
- `BETTER_AUTH_URL` deve essere l’URL pubblico esatto del sito, perché viene usato per il link `/activate`. SMTP e URL si configurano nel `.env` del server; riavviare l’app dopo averli cambiati.
- **Registro invii email** è nel menu admin e gestore, anche collegato dal dettaglio ordine e dalle impostazioni admin. Mostra data, destinatario, tipo, esito, riferimento e diagnostica (codice, risposta SMTP, comando, errore di rete/TLS). L’admin vede tutti gli invii; il gestore quelli avviati dal proprio account. Il filtro **Solo errori** e la paginazione aiutano la ricerca.
- Gli errori sono anche nei log del processo Node.js con prefisso `[mail]` e lo stesso riferimento; se il registro database non è disponibile, il log del processo rimane consultabile. Password, token e contenuto delle email non vengono registrati. `SENT` significa accettata dal server SMTP: eventuali rimbalzi successivi e spam vanno verificati presso il servizio email.
- In **Configurazione evento → Logo dell’evento**, admin e gestore assegnato caricano/sostituiscono/rimuovono un PNG o JPEG, massimo 512 KB e 4096 × 4096 pixel. Creare prima l’evento. Il logo compare nel contesto evento e nelle pagine degli ordini delle società. È salvato nel database e incluso nei backup PostgreSQL; non modifica i PDF dei tagliandi.
- Aggiornamento: pubblicare il nuovo pacchetto, eseguire **`node manage.cjs migrate`** (oppure `npm run db:migrate` in sviluppo), quindi riavviare. La migrazione aggiunge `Event.logo` e la tabella `MailLog` senza eliminare dati.


## Invio tramite sendmail del sito Enhance

Il canale predefinito è ora `sendmail`, lo stesso verificato sul sito. Nel `.env` del server impostare:

```dotenv
MAIL_TRANSPORT=sendmail
SENDMAIL_PATH="/usr/sbin/sendmail"
SMTP_FROM="My Food <mittente@dominio-del-sito.it>"
```

Usare il mittente consentito per il sito e già provato con successo. SMTP_HOST, SMTP_USER e SMTP_PASSWORD non vengono usati in questo canale. Il sito deve avere il servizio email di Enhance configurato e sendmail disponibile per l’utente dell’app. Dopo aver caricato il nuovo pacchetto e modificato il `.env`, riavviare l’app Node.js. Se sono già state applicate le migrazioni per logo e registro email, questo cambio di canale non aggiunge migrazioni.

Il comando usa `-i -f <mittente> <destinatari>`, con timeout di 20 secondi. I messaggi MIME mantengono i PDF allegati. Codice di uscita non zero, stderr, errori di esecuzione e timeout vengono registrati nel Registro invii email e nei log Node.js; contenuti delle email e token non vengono stampati. Presa in carico significa accettazione da parte di sendmail, non consegna finale: controllare eventuali rimbalzi nei log email di Enhance.

Per usare un server SMTP esterno (per esempio in sviluppo Windows), impostare `MAIL_TRANSPORT=smtp` e i parametri SMTP del provider. Non è previsto un tentativo automatico sul secondo canale dopo un errore, per evitare invii duplicati. La cartella degli script di prova è stata eliminata.
