# Collaudo locale — aggiornato al 27 settembre 2026

Ambiente: Windows, Node.js 24.11.1, SQLite reale tramite Prisma 6.19.0, build Next.js di produzione e Chromium headless.

## Eseguito

- TypeScript e build di produzione completati.
- 14 test di dominio/integrità superati: caso 370 euro/30 pasti; permessi; bozze incomplete; menu bloccato; salvataggi concorrenti; conferme ripetute; revoca con storico; nuovi codici; doppio ritiro; riapertura contro pagamento; revoca contro ritiro; CSV sicuro; cambio d'ora; password iniziale e reset; scadenze e intervento gestore senza motivazione; omonimi e presenza su tre giorni; variazione prezzo prima dell'invio; ordini aggiuntivi con saldo dei soli nuovi pasti e conservazione dei codici precedenti; quattro portate con rifiuto di piatti duplicati o rimozione di piatti usati; pubblicazione immediata e controllo delle associazioni società/evento anche dopo rimozione.
- Scenario rappresentativo con 35 società e 400 pasti su una giornata, con conteggi verificati. È un test funzionale di volume, non una certificazione di prestazioni sotto carico.
- 3 test end-to-end superati: società → compilazione e persistenza dopo reload → invio → saldo → PDF → ritiro → ordine aggiuntivo → nuovo saldo → PDF cumulativo; creazione società con password → accesso → isolamento anche sul PDF cumulativo → reset password e invalidazione sessione; inserimento guidato di menu a quattro portate con rifiuto dei duplicati. Registrazione pubblica negata.
- PDF controllati con rendering Poppler: tagliando individuale, elenco operativo, griglia A4 a due colonne per cinque righe e testi lunghi. Estrazione testo sulle tre pagine del cumulativo: esattamente dieci codici di sei caratteri per pagina, trenta in totale; nessuna etichetta «Primo:» o «Secondo:». Verificato anche il download cumulativo di due ordini pagati.
- Screenshot desktop 1280×900 e telefono 390×844: compilazione, banco ritiri, ordini e menu; creazione e reset società su desktop. Nessun overflow della pagina nei casi verificati. Navigazione mobile a scorrimento orizzontale.
- Revisione UI indipendente conclusa positivamente dopo il controllo degli screenshot aggiornati: gerarchia, menu guidato e password accettati. Corretto il problema individuato sui nomi dei piatti troncati su telefono, passando i selettori delle portate a larghezza piena. Noto Sans locale, navigazione attiva e sezioni distinte per eventi/menu e società/accessi.
- Backup eseguito anche sul database del collaudo browser. Test dedicato con connessione SQLite/WAL attiva, ripristino su file separato, `integrity_check` e verifica del codice/stato di ritiro conservati.

Gli artefatti dimostrativi sono in `artifacts/` e non vengono versionati. I test non modificano il database di sviluppo `prisma/dev.db`.

## Correzione del flusso iniziale — 27 settembre

- Riprodotto nel sito di prova HTTP il blocco reale: `TypeError: crypto.randomUUID is not a function` premendo «Aggiungi partecipante». Verificati anche evento in bozza e apertura prenotazioni futura. Sul sito sono stati consultati i dati e provato il pulsante senza salvare modifiche.
- Aggiunto e superato `npm run test:clean`: database SQLite separato, inizialmente con il solo gestore. Creazione società, evento subito pubblicato e associato, stato «Menu in preparazione», inserimento menu, aggiunta e duplicazione partecipanti, salvataggio e persistenza dopo reload, disabilitazione, riattivazione e invio.
- Il test disabilita `crypto.randomUUID` nel browser per riprodurre la causa del sito HTTP; nessun errore JavaScript. I nuovi identificativi temporanei non dipendono da API riservate a contesti HTTPS.
- Screenshot desktop/mobile del nuovo edit evento e compilazione mobile controllati. Il pulsante di modifica è visibile senza aprire un pannello nascosto; nessuna casella motivazione nel percorso ordinario.
- Pacchetto standalone verificato localmente: migrazioni offline, SQLite, creazione gestore, avvio, login, CSS e font PDF. Include i motori Linux x64; l’esecuzione sul server Ubuntu della nuova versione resta da verificare dopo il caricamento.

## Da verificare sull'Ubuntu di destinazione

- Percorsi, utente, permessi e variabili reali.
- Dominio, certificati HTTPS già esistenti e `nginx -t`.
- Avvio PM2 al boot e controllo salute dopo un riavvio del server.
- Cron, rotazione log, copia esterna dei backup e ripristino nell'ambiente operativo.

Sono stati forniti accessi web al sito di prova, utilizzati per riprodurre il problema. Nessun accesso SSH: non è stata pubblicata la nuova versione sul server. Configurazioni e istruzioni sono incluse in `deploy/` e nel README.

## Aggiornamento 29 settembre 2026 — my food

- Build di produzione e controllo TypeScript superati.
- 16 test di dominio superati, inclusi POS/contanti prima del saldo, codici conservati dopo incasso, revoca, note, anagrafica/fattura, SMTP assente e ordinamento portate.
- Quattro scenari browser superati: flusso bonifico/PDF/ritiro, account e isolamento, menu, nuovo percorso POS con autorizzazione e saldo successivo. Aggiornato il collaudo con compilazione anagrafica al primo accesso.
- Revisione grafica indipendente: Pass per logo e palette, composizione desktop/mobile, note e ordinamento; profilo e interfaccia pagamento/email verificati anche nel sorgente. Nessuna correzione grafica bloccante. Documentazione DESIGN.md e sidecar aggiornata.
- SMTP reale non ancora configurato: nessuna email inviata a destinatari reali. Verificata la gestione esplicita della configurazione mancante; consegna reale e credenziali da collaudare sul server.
- Migrazione predisposta, non applicata a database di produzione. Nessun deploy effettuato.
- In questo ambiente Windows il runner browser resta attivo nella chiusura del server anche dopo il completamento dei casi; i processi di test sono stati interrotti dopo gli esiti dei singoli test.
- Superato anche il collaudo da database pulito: nuova società, anagrafica iniziale, evento, menu, prenotazione e disabilitazione.

## Aggiornamento 1 ottobre 2026 — iscrizione e fattura al pagamento

- Iscrizione autonoma email/password verificata nel browser: creazione, sessione, reindirizzamento al profilo, tre soli campi, accesso successivo senza ripetere il completamento.
- 18 test di logica superati, più un test mirato della migrazione su dati preesistenti (19 complessivi). Verificati ruolo fisso SOCIETY, duplicati senza società orfane, password con hash, profilo senza dati fiscali, fattura incompleta salvabile in bozza ma non inviabile, fattura memorizzata per ordine e ordini successivi senza fattura.
- Cinque scenari browser superati più il collaudo da database pulito (6 complessivi), inclusa compilazione fattura e consultazione staff. SMTP non utilizzato.
- Build di produzione e TypeScript superati. Schermate registrazione desktop, profilo desktop/mobile e ordine con fattura controllate; nessun overflow nei casi verificati. Detector sui componenti modificati senza segnalazioni.
- Migrazione 202610010001_order_billing predisposta e verificata: conserva la richiesta fattura e i dati degli ordini esistenti, senza cambiare pagamento/importo/tagliandi. Non applicata in produzione, nessun deploy.
- Test browser eseguiti su porta 3101 perché 3000 era già occupata. Come nel collaudo precedente, arresto manuale del runner durante la chiusura del server dopo l’esito positivo di tutti i casi.

## Revisione generale dell’impaginazione

- Corretti i moduli società/accessi, evento, giornata/menu, profilo, nuovo ordine, pagamento e fatturazione: etichette e controlli allineati anche con testo su più righe o aiuti aggiuntivi.
- Rivisti filtri, tabelle, azioni dei menu e testata mobile. Conservati logo, palette, testi e flussi applicativi.
- Build di produzione superata. Cinque scenari end-to-end superati; esiti precedenti all’ultimo affinamento CSS di tabelle e campi menu, seguito da nuovo build e controllo visivo completo.
- Verificate 10 schermate reali del server di prova a 1280, 768, 390 e 320px: 40 controlli finali senza disallineamenti dei campi, overflow della pagina o errori JavaScript. Schermate: ordini staff, società/accessi, evento, menu, cucina, ritiri, home cliente, profilo, compilazione ordine/fattura, conferma pagamento.
- Screenshot finali in artifacts/layout-review-final; risultati geometrici in results.json. Scan di layout senza segnalazioni.
- Nessuna modifica allo schema/database. Per pubblicare basta rigenerare e caricare il pacchetto aggiornato.

## Ristrutturazione del 4 ottobre 2026 — admin, gestori e PostgreSQL

- PostgreSQL locale `pastigare` inizializzato e migrazione `202610040001_postgresql_roles` applicata. Importati dal database SQLite di sviluppo: 2 società, 4 utenti/account, 1 evento, 3 ordini, 1 conferma pagamento e 3 tagliandi, oltre a menu, partecipanti e audit. Il database SQLite originale è conservato; le sessioni non sono trasferite. Eventi storici sotto il controllo dell’admin fino all’assegnazione.
- 22 test di dominio passati su schemi PostgreSQL temporanei, inclusi concorrenza, importi, 35 società/400 pasti, isolamento gestori, pagamento/ritiro su eventi altrui respinti, riassegnazione, account condivisi, reset e importazione atomica. Verificata inoltre la conservazione UTC delle date SQLite nel test mirato dell’importazione.
- Sei scenari browser passati, più il collaudo da database pulito (7 scenari distinti). Verificate creazione di due gestori e due eventi tramite admin, creazione evento senza società/dati bancari iniziali, società create dal gestore, navigazione isolata e incassi. Dopo la correzione del selettore evento, ricontrollati i due scenari interessati e il collaudo pulito: 3/3 passati.
- Build di produzione e controllo TypeScript passati. Gli strumenti admin/importazione sono stati anche compilati in CJS e verificati nella gestione degli argomenti. Sintassi degli script di esecuzione e backup verificata. Non è stato generato un nuovo archivio release né eseguito un deploy.
- Backup PostgreSQL e ripristino collaudati nel container locale su database temporanei: dati conservati, archivio precedente mantenuto e file temporaneo rimosso in caso di errore.
- Schermate desktop/mobile di Gestori, assegnazione evento, impostazioni gestore e Pagamento ricevuto in `artifacts/screenshots`. Controlli di overflow a 390px passati. Il reviewer UI ha segnalato un selettore evento incoerente dopo redirect; corretto con key dell’evento e regressione browser. Verdetto finale: `ship`, nessun problema materiale aperto.
- Aggiornati README, PRODUCT, paragrafi pertinenti di DESIGN e installazione/backup PostgreSQL. Il drift preesistente dei metadati della skill grafica non è stato riparato fuori richiesta.

## Verifiche dell’8 ottobre 2026 — iscrizione autonoma e cancellazioni

- Suite di dominio: 29/29 test passati su schemi PostgreSQL temporanei. Verificati link valido/non valido, email duplicate, accesso esistente, ruolo società, accessi disattivati, evento chiuso/scaduto, rimozione associazioni, permessi admin e cancellazione completa di società con ordini pagati e tagliandi. Gli eventi con associazioni o ordini storici non possono essere cancellati.
- Suite browser finale: 9/9 scenari passati, inclusi registrazione pubblica, accesso con credenziali esistenti, rimozione dal gestore, cancellazione società con invalidazione sessione e cancellazione evento senza associazioni. Verificata anche la disabilitazione della signup API generica.
- Corretto il redirect server dopo la cancellazione evento: evita di aggiornare la pagina dell’evento ormai eliminato. Corretto il pulsante Mostra nella pagina pubblica, che riduceva eccessivamente il campo password; controllo geometrico desktop/mobile e screenshot finali superati.
- Corretto il test SMTP per usare lo stesso import Nodemailer dell’applicazione: import dinamico ESM e import statico CJS caricavano due moduli distinti, impedendo al mock di intercettare l’invio. Il test ora verifica accettazione, errore, registro e rimozione dei segreti senza connessioni SMTP esterne.
- Build di produzione e TypeScript passati. Migrazioni `202610080001_access_mail_event_logo` e `202610080002_event_registration` applicate con successo al database locale `pastigare`. Nessun deploy eseguito.
- Screenshot di registrazione e configurazione evento, desktop e mobile, in `artifacts/screenshots/registration-*.png`.

## Verifiche del 9 ottobre 2026 — Nessuna scelta

- Aggiunta rinuncia esplicita per ogni portata, distinta dalla selezione mancante; prezzo per giornata invariato. Almeno un piatto effettivo richiesto all’invio. Rinunce conservate nei dettagli e tagliandi, escluse dalle quantità cucina.
- Aggiunti test di dominio per solo primo, persistenza delle rinunce, prezzo pieno, quantità cucina prima/dopo il pagamento, tagliando, tutte le portate rinunciate e categoria inesistente. Aggiornato il flusso browser per solo primo e persistenza dopo ricaricamento.
- TypeScript e formattazione dei file coinvolti superati. Build standalone completata con `next build --webpack` fuori dal sandbox; Turbopack nel sandbox non riusciva a creare le junction e il packaging webpack nel sandbox incontrava EPERM.
- `npm test` tentato anche fuori dal sandbox: PostgreSQL localhost:5432 non raggiungibile, quindi i test di dominio non hanno eseguito gli scenari. I tre test senza database sono passati. Collaudo browser e visivo non eseguito perché richiede lo stesso database; resta da completare quando sarà disponibile.
- Nessuna migrazione necessaria per questa modifica. Nessun deploy o nuovo archivio release eseguito.
