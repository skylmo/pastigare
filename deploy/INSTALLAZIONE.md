# Installazione PastiGare con PostgreSQL

Eseguire `npm run package:release`: il risultato è `dist/pastigare-standalone.zip`. Le cartelle di lavoro vengono eliminate e lo ZIP precedente viene sostituito solo dopo il successo. La pubblicazione non richiede un database locale. Il pacchetto contiene Next.js standalone, asset statici, dipendenze runtime, migrazioni PostgreSQL, strumenti admin/importazione e backup. Richiede Node.js 24, PostgreSQL, PM2 e OpenSSL 3 su Ubuntu/Debian Linux x64. Per il backup installare anche i client `pg_dump`, `pg_restore` e `psql`, compatibili con il server PostgreSQL.

## Prima installazione

1. Predisporre un database PostgreSQL vuoto `pastigare`, con un utente dedicato che può creare tabelle e applicare migrazioni nel proprio schema.
2. Caricare lo ZIP sul server ed estrarlo in `/srv/pastigare` (`unzip pastigare-standalone.zip -d /srv/pastigare`). I file sono direttamente alla radice dello ZIP. Assegnare la cartella all’utente del servizio.
3. Copiare `.env.example` in `.env`. Impostare `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` e una `PORT` libera.

```sh
cd /srv/pastigare
cp .env.example .env
chmod 600 .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# Modificare .env con URL pubblico, URL PostgreSQL e il segreto generato.
node manage.cjs migrate
node manage.cjs admin admin@example.it "Nome admin"
pm2 start ecosystem.config.cjs
pm2 save
```

Aprire il link riservato stampato dal comando `admin` per impostare la password. Da **Gestori**, creare i gestori e assegnare loro gli eventi dalle impostazioni. Non serve `npm install` sul server. `start.cjs` carica `.env` dalla cartella del pacchetto; il database è sul server PostgreSQL, non nella cartella dell’app.

Configurare Nginx usando la stessa porta di `.env`, TLS e intestazioni proxy. Il controllo salute è `/api/health`. Configurare `pm2 startup` per il riavvio automatico. Impostare SMTP per le email con link password alla creazione delle società e per l’invio manuale dei tagliandi. Dopo questo aggiornamento eseguire `node manage.cjs migrate` prima di riavviare: aggiunge il registro email e il logo evento.

## Aggiornamento da SQLite

Fermare il vecchio servizio e salvare codice, `.env` e database SQLite, inclusi WAL/SHM. Non sovrascrivere il database originale. Predisporre una destinazione PostgreSQL vuota, installare il nuovo pacchetto e configurare `DATABASE_URL`.

```sh
node manage.cjs migrate
node manage.cjs import-sqlite /percorso/vecchio/pastigare.db
```

L’importazione conserva account/password, ID, ordini, fatture, incassi, tagliandi e audit. È atomica e rifiuta una destinazione già popolata. Le sessioni precedenti non vengono copiate: gli utenti accedono nuovamente. Gli admin storici mantengono il ruolo e assegnano i gestori agli eventi importati. La cronologia SQLite resta nella repository come riferimento; il pacchetto applica solo le migrazioni PostgreSQL.

Riavviare dopo aver controllato ordini e tagliandi. Per tornare alla versione precedente ripristinare codice e copia SQLite insieme, a servizio fermo. Un ripristino può perdere i dati creati successivamente.

## Aggiornamenti PostgreSQL

1. Fermare il servizio e fare un backup PostgreSQL verificato.
2. Conservare `.env`, configurazione PM2/Nginx e pacchetto precedente.
3. Estrarre il nuovo ZIP in una cartella vuota e copiarvi il `.env` di produzione, senza sostituirlo con l’esempio. Conservare i backup fuori dalla cartella sostituita.
4. Eseguire `node manage.cjs migrate`, portare la nuova cartella in `/srv/pastigare`, poi `pm2 restart pastigare --update-env`. Se cambia il percorso usare `pm2 delete pastigare` e `pm2 start ecosystem.config.cjs`, poi `pm2 save`.
5. Controllare salute, accessi, eventi, esportazioni e PDF.

## Backup e ripristino

```sh
python3 /srv/pastigare/backup.py
```

Lo script legge `DATABASE_URL` dall’ambiente o dal `.env` accanto allo script. Esegue `pg_dump`, verifica l’indice dell’archivio con `pg_restore --list`, rinomina il file solo dopo il successo e conserva gli ultimi 14 dump in `backups/`. Le password vengono passate tramite ambiente. Per un server locale in Docker è supportato `PG_DOCKER_CONTAINER`, con i client installati nel container.

Installare il cron d’esempio come utente del servizio e conservare copie anche fuori dal server. Il backup della cartella applicativa non include il database PostgreSQL.

Ripristinare su un database vuoto con `pg_restore --dbname=<URL-libpq-destinazione> --no-owner --no-acl --exit-on-error backup.dump`. Rimuovere `?schema=...` dall’URL usato con i client PostgreSQL: quel parametro appartiene a Prisma. Configurare `PGPASSWORD` o `.pgpass` per non inserire la password nella riga di comando. Conservare codice e database della stessa versione.
