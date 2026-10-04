# PastiGare

Prenotazioni pasti per società sportive, con PostgreSQL, tagliandi PDF, cucina e banco ritiri. Un admin amministra il servizio per più eventi e gestori; ogni evento ha un gestore assegnato.

## Ruoli e accessi

| Ruolo | Compiti |
| --- | --- |
| Admin (`ADMIN`) | Crea gli accessi dei gestori, li attiva/disattiva, reimposta le password, crea e assegna gli eventi. Può intervenire su tutti gli eventi, società, menu, ordini, incassi e ritiri per fornire supporto. |
| Gestore (`MANAGER`) | Completa gli eventi assegnati: società partecipanti, giornate, menu, prezzi, dati per il bonifico, scadenza e disponibilità. Gestisce ordini, pagamenti ricevuti, tagliandi, cucina, esportazioni e ritiri dei propri eventi. |
| Società (`SOCIETY`) | Completa il profilo, prenota negli eventi associati, consulta i propri ordini e scarica i tagliandi autorizzati. |

I controlli sugli eventi si applicano anche alle azioni del server, agli URL diretti, ai PDF, ai CSV e ai codici di ritiro. Riassegnare un evento toglie al precedente gestore l’accesso a ordini, menu, incassi e ritiri di quell’evento. Disattivare un gestore chiude le sue sessioni; l’admin mantiene l’accesso agli eventi per supporto e riassegnazione.

Le società create da un gestore appartengono alla sua gestione. Un gestore vede anche le società associate ai propri eventi. Le società iscritte autonomamente sono inizialmente amministrate dall’admin, che può associarle a un evento e assegnarne la gestione da **Società e accessi → Assegna gestione società**. Per account condivisi con eventi di altri gestori, password e disattivazione restano riservate all’admin, perché modificano l’accesso a tutti gli eventi della società.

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

| Variabile | Uso |
| --- | --- |
| `DATABASE_URL` | URL PostgreSQL, per esempio `postgresql://utente:password@localhost:5432/pastigare?schema=public`. Codificare eventuali caratteri speciali della password nell’URL. |
| `BETTER_AUTH_URL` | URL pubblico esatto dell’applicazione. |
| `BETTER_AUTH_SECRET` | Segreto casuale di almeno 32 caratteri, esterno a Git. |
| `SMTP_HOST`, `SMTP_FROM` | Abilitano l’invio esplicito delle email con tagliandi. |
| `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` | Configurazione del server SMTP. |

Per generare il segreto: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

La demo facoltativa funziona solo in sviluppo. In PowerShell impostare `$env:ALLOW_DEMO='1'` e `$env:DEMO_PASSWORD='una-password-di-test'`, poi `npm run demo`. Crea `admin@example.test`, `gestore@example.test` e `societa@example.test`, con la password scelta. Il gestore ha un evento assegnato e la società dimostrativa. L’IBAN demo non è utilizzabile.

## Procedura operativa

1. L’admin crea il gestore da **Gestori**, poi un evento da **Impostazioni → Nuovo evento**, scegliendo il gestore assegnato e la scadenza. Società, menu e dati bancari possono essere completati successivamente. Un gestore può avere più eventi; un evento ha un solo gestore alla volta.
2. Il gestore crea le società e le associa all’evento, aggiunge giornate, prezzi e piatti. Finché manca il menu le società vedono **Menu in preparazione**. I dati bancari sono necessari prima dell’invio di un ordine con bonifico. **Modifica evento** permette anche di disabilitare o riattivare l’evento.
3. Le società si iscrivono con email e password oppure ricevono un accesso creato dal gestore. Completano nome società, referente e telefono. I dati fiscali vengono richiesti nel singolo ordine solo quando è selezionata la fattura.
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

`npm run package:release` prepara il pacchetto compilato per Ubuntu/Debian Linux x64 con OpenSSL 3, PM2 e Nginx. PostgreSQL deve essere disponibile sul server. Non sono inclusi credenziali, database locali o dati demo. Il controllo del pacchetto usa uno schema PostgreSQL locale temporaneo. Vedere [deploy/INSTALLAZIONE.md](deploy/INSTALLAZIONE.md).

`python3 backup.py` legge `DATABASE_URL` dall’ambiente o dal `.env` accanto allo script. Usa `pg_dump` in formato custom, verifica l’archivio con `pg_restore --list` e conserva gli ultimi 14 backup riusciti. Un errore non sostituisce un backup valido. Installare client PostgreSQL compatibili con la versione del server e conservare copie fuori dal server. Il backup viene scritto in `backups/`; il database risiede nel server PostgreSQL.

Per ripristinare usare `pg_restore --dbname=<URL-libpq-destinazione> --no-owner --no-acl --exit-on-error backup.dump` su un database vuoto, senza il parametro Prisma `?schema=...` nell’URL. Conservare anche `.env`, configurazione e versione del codice. Il backup del solo filesystem dell’applicazione non include PostgreSQL.

Non sono previsti pagamenti online, rimborsi, sincronizzazione offline o più referenti per società.
