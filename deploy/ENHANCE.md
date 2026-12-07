# PastiGare / My Food su Enhance

## Requisiti

Il pacchetto richiede Node.js 24, Linux x64 Ubuntu/Debian con OpenSSL 3 e un database PostgreSQL. Il provider deve abilitare Node.js nel piano e consentire SSH (o eseguire i comandi di migrazione e creazione admin per te). Se il server è ARM o usa un'altra piattaforma, occorre un pacchetto per quella piattaforma. Non serve installare PM2: Enhance gestisce il processo.

Prepara un database PostgreSQL vuoto e un utente dedicato con permessi di connessione, uso e creazione nello schema public. Annota host, porta, nome database, utente e password. Non usare MySQL/MariaDB. Usa l'host comunicato dal provider: localhost nel container del sito non è necessariamente il server database. Se PostgreSQL non compare nel tuo piano, chiedi al provider un database PostgreSQL oppure usa un servizio PostgreSQL raggiungibile dal sito.

## Caricamento

1. Crea/seleziona il sito sul dominio definitivo e attiva il certificato HTTPS.
2. Nel File Manager, oppure via SFTP, crea una cartella `pastigare` nella home del sito, **fuori da public_html e dalla document root**. Carica `pastigare-enhance.zip` ed estrailo lì. Se il File Manager non permette estrazione o accesso alla home, usa SFTP e SSH oppure chiedi al provider di estrarlo. Con SSH: `unzip pastigare-enhance.zip -d pastigare` dalla home, se la cartella è vuota.
3. Controlla che `pastigare/start.cjs`, `pastigare/server.js`, `pastigare/.next`, `pastigare/public` e `pastigare/tools` siano presenti. I file sono direttamente alla radice dello ZIP; attiva la visualizzazione dei file nascosti.
4. Copia `.env.example` in `.env` nella stessa cartella di `start.cjs` e inserisci i tuoi valori come descritto sotto. Non caricare il `.env` dello sviluppo locale.

## Variabili d'ambiente

Questo pacchetto carica esplicitamente il file `.env` tramite `start.cjs` e `manage.cjs`; i valori del file prevalgono sulle variabili già presenti nel processo. Non occorre un editor di variabili nel pannello Enhance. Il file va salvato come testo UTF-8 e deve chiamarsi esattamente `.env`, senza estensione `.txt`.

```dotenv
DATABASE_URL="postgresql://UTENTE:PASSWORD_URL_ENCODED@HOST_DB:5432/NOME_DB?schema=public"
BETTER_AUTH_URL="https://pasti.tuodominio.it"
BETTER_AUTH_SECRET="INCOLLA_QUI_IL_SEGRETO_CASUALE"
HOSTNAME="0.0.0.0"
PORT="3000"
MAIL_TRANSPORT=sendmail
SENDMAIL_PATH="/usr/sbin/sendmail"
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_FROM=
SMTP_USER=
SMTP_PASSWORD=
```

- `DATABASE_URL`: sostituisci utente, password, host, porta e nome database con quelli effettivi. Codifica i caratteri speciali di utente/password nell'URL, per esempio `@` diventa `%40`, `#` diventa `%23`, `%` diventa `%25`. Usa i parametri SSL richiesti dal provider; se richiede TLS aggiungi `&sslmode=require`. Mantieni `?schema=public`.
- `BETTER_AUTH_URL`: URL pubblico HTTPS definitivo, senza slash finale; deve coincidere con il dominio primario usato per accedere.
- `BETTER_AUTH_SECRET`: genera un segreto con il comando seguente, copia il risultato nel file e conservalo anche negli aggiornamenti. Non pubblicare il segreto.
- `HOSTNAME`: lascia `0.0.0.0`, per consentire al proxy di raggiungere l'app nel container del sito.
- `PORT`: lascia `3000` e imposta la stessa porta nel proxy Enhance.
- SMTP è facoltativo. Senza configurarlo puoi accedere e scaricare i PDF. Per l'invio email imposta host, mittente, utente e password forniti dal servizio email; normalmente porta 587 con `SMTP_SECURE=false` (STARTTLS), oppure 465 con `SMTP_SECURE=true`.

Genera il segreto dal terminale locale o via SSH con Node disponibile:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

In SSH, come utente del sito:

```sh
cd ~/pastigare
cp .env.example .env
chmod 600 .env
# Modifica ora .env con i tuoi valori, prima di procedere.
```

Se hai già creato `.env` dal File Manager, salta il comando `cp` per non sovrascriverlo. Il file deve restare fuori dalla document root e leggibile soltanto dall'utente del sito.

## Migrazioni e primo admin

Esegui come utente del sito, con Node.js 24 disponibile. Se Node non è ancora nel PATH, configura prima l'app in modalità Manual e segui le indicazioni del provider per inizializzare Node; la documentazione Enhance indica `install_nvm_and_node.sh`, seguito da logout/login e `nvm use 24`.

```sh
cd ~/pastigare
node --version
node manage.cjs migrate
node manage.cjs admin tua-email@example.it "Nome amministratore"
```

Le migrazioni creano le tabelle e tengono traccia di quelle già applicate. Il comando admin stampa un link riservato monouso, valido 24 ore: aprilo dopo l'avvio dell'app per impostare la password. Non occorrono npm install, npm ci o una build sul server. Non inserire migrazioni o creazione admin nel comando di avvio automatico.

## Configurazione nel pannello Enhance

Apri **Websites → il tuo sito → Advanced → Node.js → Deploy app** e imposta:

| Campo | Valore |
| --- | --- |
| Node version | 24 |
| Working directory | `pastigare` (relativa alla home del sito) |
| Startup command | `node start.cjs` |
| Mode | Automatic, dopo le migrazioni |
| Enable proxy | Attivo |
| Proxy path | `/` |
| Proxy port | `3000` (uguale a PORT nel .env) |

Se hai già creato l'app in Manual, modifica quella esistente anziché crearne un'altra sullo stesso percorso. Il proxy della documentazione Enhance si applica al dominio primario: usa quello anche in BETTER_AUTH_URL e configura eventuali alias con un redirect verso il dominio primario.

Apri `https://pasti.tuodominio.it/api/health`: deve restituire `{"status":"ok"}`. Poi verifica `/login`, attiva l'admin con il link stampato e controlla caricamento del logo, pagine e creazione del primo gestore/evento.

## Modifiche, errori e aggiornamenti

Ogni modifica a `.env` richiede un riavvio. La documentazione Enhance indica di passare da Automatic a Manual e poi nuovamente ad Automatic. I log sono nella home del sito, in `persistent_app_ID.log`. In caso di errore DB verifica host e raggiungibilità, permessi utente, password codificata e TLS. Se vedi un errore proxy, verifica avvio dell'app e corrispondenza delle porte.

Prima di aggiornare, salva database PostgreSQL e `.env`. Ferma l'app, estrai il nuovo ZIP in una cartella vuota fuori dalla document root, copia il `.env` di produzione, applica `node manage.cjs migrate` da quella cartella e aggiorna Working directory prima di tornare in Automatic. Conserva la versione precedente. Le migrazioni non si annullano semplicemente ripristinando i file: per un ripristino completo servono codice e database coerenti.

Verifica con il provider che i backup includano anche PostgreSQL e che esista una procedura di ripristino. Il backup dei soli file dell'app non include il DB. Il pacchetto include anche `backup.py`, utilizzabile se Python e i client PostgreSQL sono disponibili: vedi INSTALLAZIONE.md per i dettagli.

## Preparazione del pacchetto per futuri aggiornamenti

Dal progetto di sviluppo: `npm run package:release -- --enhance`. Il risultato è `dist/pastigare-enhance.zip`, senza credenziali, database o dati demo, con le dipendenze runtime già incluse.

Riferimento ufficiale per i campi del pannello, proxy, log e riavvio: https://enhance.com/docs/website-tools/nodejs (consultato il 7 ottobre 2026). Le opzioni effettivamente disponibili dipendono dalla versione e dal piano del provider.


## Aggiornamento email di accesso e logo evento (08/10/2026)

Il nuovo pacchetto aggiunge il link password inviato alla creazione delle società, il **Registro invii email** e il **Logo dell’evento**. Dopo aver sostituito i file dell’applicazione conservando `.env`, eseguire `node manage.cjs migrate`, quindi riavviare l’app Node.js. La migrazione aggiunge `Event.logo` e `MailLog`, senza eliminare gli ordini o le società.

Configurare `SMTP_HOST`, `SMTP_FROM`, porta/TLS e credenziali del provider. `BETTER_AUTH_URL` deve essere il dominio pubblico corretto per i link password. Dopo una modifica al `.env`, riavviare. Il referente riceve un link monouso valido 24 ore; per riprovare usare **Società e accessi → Invia link password**. Se l’email fallisce, la società rimane creata.

Dal menu **Registro invii email** si leggono codice/risposta SMTP e riferimento dell’errore. Lo stesso riferimento compare nei log dell’app Node.js con prefisso `[mail]`. Non vengono registrate password o link di attivazione. Un’email accettata da SMTP può ancora essere classificata come spam o rimbalzare successivamente.

I log email e i loghi risiedono in PostgreSQL: il backup del database li include. Il logo si carica dopo la creazione dell’evento, in **Configurazione evento → Logo dell’evento** (PNG/JPEG fino a 512 KB).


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
