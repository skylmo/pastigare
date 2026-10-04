# Specifiche per Codex — Prenotazione pasti per gare sportive

## 1. Obiettivo e istruzioni di implementazione

Realizzare un'applicazione web responsive, in italiano, per gestire le prenotazioni dei pasti delle società partecipanti a una gara sportiva. Sostituire e-mail, moduli cartacei ed Excel per raccolta delle scelte, riepiloghi cucina, verifica dei pagamenti e produzione dei tagliandi individuali.

Dimensionamento iniziale: circa 30–35 società, più giornate di gara e circa 400 pasti al giorno. Gli atleti di una società possono ritirare il pasto in momenti diversi.

Implementare un MVP completo e persistente, non soltanto schermate dimostrative. Prima di scrivere codice, esaminare repository, README e AGENTS.md e riutilizzare stack, autenticazione e convenzioni esistenti. Se il repository è vuoto, proporre uno stack semplice e attendere conferma prima di introdurre dipendenze infrastrutturali. Non integrare servizi a pagamento o pubblicare in produzione senza autorizzazione.

Queste specifiche distinguono i requisiti emersi dalla conversazione dalle assunzioni operative adottate per rendere implementabile l'MVP. Non aggiungere funzionalità fuori perimetro senza accordo.

## 2. Vincolo principale: bonifico e sblocco tagliandi

- L'unico metodo di pagamento della prima versione è il bonifico bancario esterno all'applicazione.
- Il gestore dei pasti verifica il pagamento fuori dal sistema e lo marca manualmente come effettuato.
- La società non può confermare autonomamente il pagamento.
- Prima della conferma del gestore non è possibile ottenere tagliandi utilizzabili: né visualizzazione, né download, né stampa, né accesso tramite API o URL diretto.
- Dopo la conferma diventano disponibili tutti i tagliandi della prenotazione pagata.
- Non integrare banche, carte, gateway di pagamento, riconciliazione automatica o caricamento obbligatorio di ricevute.
- Il riepilogo della prenotazione è disponibile anche prima del pagamento, ma deve riportare «Riepilogo prenotazione — non valido per il ritiro» e non contenere codici di ritiro.

## 3. Assunzioni operative dell'MVP

Sono scelte progettuali proposte, non tutte già concordate nella conversazione:

1. Una prenotazione per società e per evento, contenente i pasti di tutte le giornate selezionate. Un unico saldo sblocca l'intera prenotazione; non gestire pagamenti separati per giornata o atleta.
2. Un prezzo fisso del pasto configurabile per giornata, indipendente dalla scelta dei piatti. Prezzi differenti per combinazione sono fuori perimetro.
3. Nome dell'atleta facoltativo; in alternativa usare un identificativo progressivo stabile, ad esempio «Atleta 12».
4. La società può modificare liberamente una bozza fino alla scadenza. Dopo l'invio definitivo la prenotazione è bloccata; soltanto il gestore può riaprirla se non è pagata.
5. Una prenotazione pagata non è modificabile. Non introdurre rimborsi, integrazioni o ricalcoli automatici nella prima versione.
6. Controllo digitale del ritiro manuale mediante codice o elenco. QR code e scansione con fotocamera sono un'evoluzione, non un requisito MVP.
7. Il ritiro digitale richiede connessione. Le stampe permettono una gestione cartacea di emergenza, non una sincronizzazione offline automatica.
8. Il gestore può eccezionalmente inserire/modificare bozze e confermarle oltre scadenza, con motivazione registrata.

## 4. Ruoli e autorizzazioni

### Gestore

- Configura evento, giornate, menu, prezzi, termini e dati del bonifico.
- Crea e disattiva le società e i relativi accessi.
- Consulta tutte le prenotazioni e i riepiloghi.
- Può inserire una prenotazione per conto di una società.
- Conferma manualmente il saldo e, in caso di errore, revoca la conferma secondo le regole del punto 7.
- Scarica tagliandi soltanto per prenotazioni pagate.
- Registra il ritiro dei pasti e consulta i contatori.
- Esporta i dati operativi e consulta il registro delle operazioni rilevanti.

### Referente della società

- Accede soltanto ai dati della propria società.
- Compila, salva e invia la prenotazione.
- Consulta stato, importo e istruzioni del bonifico.
- Dopo la conferma del pagamento visualizza e scarica i propri tagliandi.
- Non modifica prezzi, stato del pagamento o stato di ritiro.

Nessuna registrazione pubblica. Nessun account individuale per atleti o genitori. Per l'MVP è sufficiente un referente per società. Prevedere attivazione/reset sicuro delle credenziali: non inviare password permanenti in chiaro. Un eventuale servizio e-mail va configurato esplicitamente; in sua assenza il gestore può copiare un link di attivazione monouso da consegnare al referente.

## 5. Configurazione dell'evento

Campi: nome, descrizione breve, giornate di servizio, apertura prenotazioni, scadenza prenotazioni, stato bozza/pubblicato/chiuso, intestatario conto, IBAN e istruzioni del bonifico.

Fuso orario operativo: Europe/Rome. Conservare i timestamp in UTC; le date di servizio sono date locali senza conversioni che ne cambino il giorno.

Per ogni giornata configurare:

- data e descrizione;
- prezzo del pasto in euro;
- categorie di portate e relative opzioni;
- obbligatorietà della scelta per categoria.

Configurazione minima: un primo e un secondo obbligatori. Un eventuale contorno può essere incluso nella descrizione del secondo o configurato come categoria aggiuntiva. Ogni categoria presente nel pasto consente una singola scelta.

Non permettere la rimozione di piatti già utilizzati. Nell'MVP, bloccare modifica di menu e prezzo di una giornata dopo la prima prenotazione inviata che la utilizza. Salvare comunque descrizioni e prezzi storici nella prenotazione.

## 6. Compilazione della prenotazione

Flusso del referente:

1. Seleziona l'evento e le giornate desiderate.
2. Aggiunge i partecipanti con nome facoltativo o identificativo automatico.
3. Per ogni partecipante seleziona i giorni in cui mangia e le portate di ciascun giorno.
4. Salva la bozza e può riprenderla successivamente.
5. Controlla il riepilogo per giorno, le quantità e il totale.
6. Invia definitivamente la prenotazione, accettando il blocco delle modifiche.
7. Visualizza importo, intestatario, IBAN e causale suggerita con codice prenotazione e società.
8. Attende la conferma manuale del bonifico.
9. Accede ai tagliandi dopo lo sblocco.

Ogni riga pasto rappresenta esattamente un partecipante in una giornata, non una quantità aggregata di pasti. Il numero totale deriva dalle righe inserite. Impedire duplicati per lo stesso identificativo partecipante e giornata nella prenotazione; consentire omonimi con identificativi distinti.

Consentire aggiunta rapida e duplicazione delle scelte per ridurre il lavoro del referente, senza duplicare gli identificativi. Mostrare chiaramente se ci sono modifiche non salvate. Le bozze possono essere incomplete; l'invio definitivo deve validare tutte le scelte e richiedere almeno un pasto.

Il totale è calcolato esclusivamente dal server usando prezzi configurati e quantità. Usare centesimi interi, non numeri floating point per gli importi.

## 7. Stati e pagamento

### Stati della prenotazione

| Stato | Significato | Modificabile dalla società | Tagliandi |
| --- | --- | --- | --- |
| DRAFT | Bozza, anche incompleta | Sì, entro scadenza | No |
| SUBMITTED | Inviata, in attesa di bonifico verificato | No | No |
| PAID | Saldo confermato manualmente dal gestore | No | Sì |
| CANCELLED | Annullata | No | No |

Transizioni consentite:

- DRAFT → SUBMITTED: referente entro scadenza oppure gestore.
- SUBMITTED → DRAFT: soltanto gestore, con motivazione; gli eventuali vecchi dati di invio non devono essere persi dal registro.
- SUBMITTED → PAID: soltanto gestore, dopo verifica del saldo integrale.
- PAID → SUBMITTED: soltanto gestore per correggere un errore di marcatura, con motivazione obbligatoria e solo se nessun pasto è stato ritirato.
- DRAFT/SUBMITTED → CANCELLED: soltanto gestore, con motivazione.

Non consentire annullamento o riapertura diretta di una prenotazione PAID. La revoca della marcatura è una correzione amministrativa, non un rimborso. Se esistono ritiri, bloccarla e indicare che il caso richiede gestione fuori dall'MVP.

### Azione «Conferma pagamento»

Mostrare società, codice prenotazione, numero pasti e totale prima della conferma. Registrare importo confermato uguale al totale dovuto, data del bonifico indicata dal gestore, riferimento bonifico facoltativo, note facoltative, operatore e timestamp della conferma.

La conferma deve aggiornare lo stato e rendere disponibili i tagliandi in un'unica transazione. Ripetizioni o doppi clic non devono generare pagamenti o tagliandi duplicati. Non accettare conferme su bozze o prenotazioni annullate. Nessun pagamento parziale nell'MVP.

In caso di revoca, invalidare immediatamente tutti i codici emessi. Una successiva conferma deve emettere nuovi codici. I vecchi PDF già scaricati non possono essere rimossi dai dispositivi: il controllo online deve riconoscerli come non validi.

## 8. Tagliandi

Un tagliando per ogni pasto, con:

- evento e data del pasto;
- società;
- nome del partecipante, se presente, oppure identificativo;
- elenco completo delle portate scelte;
- codice univoco non prevedibile, leggibile e facilmente trascrivibile.

Il codice non deve derivare da ID incrementali né esporre dati personali. Non deve consentire da solo l'accesso pubblico alla prenotazione: la verifica richiede un gestore autenticato.

Funzionalità obbligatorie:

- visualizzazione del singolo tagliando nell'area autenticata;
- PDF singolo e PDF multipagina per società, filtrabile per giornata;
- stampa su A4, preferibilmente con più tagliandi per pagina, bordi per il ritaglio e nessun tagliando spezzato tra pagine;
- testo leggibile anche in bianco e nero e da telefono.

Download ripetuti devono mantenere gli stessi codici validi, non creare nuovi pasti o nuovi titoli di ritiro. I PDF dei tagliandi non sono ricevute fiscali.

Proteggere tutte le route di visualizzazione, generazione e download sul server verificando ruolo, appartenenza e stato PAID. Non salvare i PDF in percorsi pubblici; usare risposte autenticate con cache privata/no-store. Non basta nascondere il pulsante nell'interfaccia.

## 9. Ritiro al banco

Schermata dedicata al gestore, ottimizzata per poche azioni:

- selezione della giornata corrente;
- filtro per società e ricerca per codice o nome/identificativo;
- visualizzazione delle portate e dello stato del tagliando;
- azione esplicita «Segna come ritirato»;
- contatori previsti, ritirati e rimanenti per società e giornata.

La ricerca non consuma il tagliando. La conferma verifica che la prenotazione sia PAID, che il codice sia valido, che la giornata corrisponda a quella selezionata e che il pasto non risulti già ritirato. Un tagliando per un'altra giornata non deve essere consumato accidentalmente.

La marcatura è atomica: due operatori contemporanei non possono registrare due ritiri dello stesso pasto. Se già ritirato mostrare un avviso con data/ora. Prevedere annullamento di un ritiro errato da parte del gestore, con motivazione e registrazione nel log.

Se si opera esclusivamente con ritiro cartaceo, i contatori digitali non sono aggiornati automaticamente. Mostrare questo limite nell'aiuto operativo. Il controllo a campione non garantisce il blocco di tutte le copie cartacee duplicate.

## 10. Dashboard ed esportazioni

Dashboard gestore con filtri evento, giornata e società:

- società e stato della rispettiva prenotazione;
- pasti prenotati, pagati e ritirati;
- quantità per portata e per società;
- totale dovuto, confermato e ancora da verificare;
- riepilogo operativo delle combinazioni individuali.

Regole dei conteggi:

- le bozze e le prenotazioni annullate non entrano nei totali cucina;
- i totali cucina includono SUBMITTED e PAID, distinguendo chiaramente la parte non pagata;
- i pasti consegnabili sono soltanto quelli PAID e non ancora ritirati;
- gli importi si conteggiano per prenotazione, evitando duplicazioni quando si uniscono righe pasto e registrazioni pagamento;
- i conteggi partecipanti e pasti devono avere etichette distinte: una persona presente tre giorni produce tre pasti.

Esportazioni obbligatorie: CSV UTF-8 compatibile con Excel per quantità cucina e riepiloghi per società; PDF stampabile dell'elenco operativo giornaliero. CSV è sufficiente per l'MVP, senza necessità di un generatore XLSX. Neutralizzare celle testuali che possano essere interpretate come formule.

L'elenco cartaceo deve indicare data/ora di generazione, stato pagamento e casella per annotare il ritiro. Tagliandi di ritiro validi restano disponibili solo dopo pagamento.

## 11. Modello dati indicativo

Adattare i nomi allo stack, mantenendo separazione e vincoli:

- User: identità, ruolo, società associata, stato attivo.
- Society: nome, referente, e-mail, stato attivo.
- Event: configurazione generale, scadenze, dati bonifico, stato.
- EventDay: evento, data locale, prezzo in centesimi.
- MenuCategory e MenuOption: giornata, categoria, descrizione, obbligatorietà/ordine.
- Booking: evento, società, codice, stato, totale, versione per controllo concorrenza, timestamp.
- Participant: prenotazione, identificativo stabile, nome facoltativo.
- Meal: prenotazione, partecipante, giornata, prezzo storico, stato ritiro e relativo operatore/timestamp.
- MealChoice: pasto, categoria/opzione e descrizioni storiche.
- PaymentConfirmation: prenotazione, importo, data bonifico, riferimento, note, confermato da/il, eventuale revoca e motivazione.
- Ticket: pasto, codice/token sicuro, data emissione, stato valido/revocato.
- AuditLog: autore, azione, entità, timestamp, dettagli necessari e motivazione.

Vincoli: unicità prenotazione società/evento; unicità pasto partecipante/giornata; unicità codice tagliando; al massimo un tagliando valido per pasto e una conferma pagamento attiva per prenotazione. Conservare lo storico delle revoche, non sovrascriverlo silenziosamente.

## 12. API e integrità

Implementare operazioni equivalenti a queste, adattando la forma REST/RPC al progetto:

- autenticazione, attivazione e recupero accesso;
- lettura/configurazione eventi e menu;
- gestione società e accessi;
- creazione, salvataggio e lettura prenotazione;
- invio, riapertura e annullamento;
- conferma/revoca pagamento;
- lettura/download tagliandi;
- ricerca tagliando e conferma/annullamento ritiro;
- dashboard ed esportazioni.

Per ogni operazione applicare autorizzazione e validazione sul server, non fidarsi di society_id, prezzi o stati inviati dal client. Gestire salvataggi concorrenti con versione/controllo ottimistico: non sovrascrivere silenziosamente dati aggiornati da un altro utente. La conferma del pagamento deve riferirsi alla versione e al totale mostrati al gestore; in caso di conflitto richiedere un nuovo controllo.

Tutte le mutazioni devono essere esplicite, mai effetto collaterale di una GET. Usare transazioni per cambio stato, pagamento, emissione/revoca dei tagliandi e ritiro. Registrare le azioni amministrative rilevanti, senza password o token nei log.

## 13. Interfaccia e requisiti tecnici

### Principio guida: semplicità d'uso

L'interfaccia deve essere pulita, funzionale e immediatamente comprensibile anche a utenti non tecnici. La semplicità è un requisito di prodotto, non una rifinitura estetica. Privilegiare una buona organizzazione di campi e azioni rispetto a testi che spiegano come utilizzare la schermata.

- Mostrare soltanto informazioni e comandi utili all'attività corrente, con una chiara azione primaria per schermata o sezione operativa.
- Usare layout coerenti, spaziature regolari, tipografia leggibile, colori sobri e contrasto adeguato. Evitare decorazioni, gradienti gratuiti, icone ornamentali, animazioni superflue e riquadri ripetitivi.
- Preferire elenchi e tabelle compatte per attività ripetitive, adattandoli al telefono senza nascondere dati essenziali. Non frammentare una compilazione semplice in molti passaggi o finestre modali.
- Ridurre clic e reinserimenti: mantenere filtri e giornata selezionata, offrire duplicazione delle scelte e rendere facilmente raggiungibili le azioni frequenti.
- Non aggiungere introduzioni, banner di benvenuto, slogan, sottotitoli generici o descrizioni delle funzionalità a ogni pagina. Evitare testi come «Gestisci facilmente le tue prenotazioni in un unico posto».

### Testi e campi: niente spiegazioni superflue

- Ogni campo deve avere un'etichetta breve, visibile e precisa: «Società», «Primo», «Secondo», «Data bonifico». Il placeholder non sostituisce l'etichetta.
- Non inserire sistematicamente descrizioni sotto i campi, tooltip o paragrafi introduttivi. Evitare ripetizioni come «Nome società» seguito da «Inserisci qui il nome della tua società».
- Usare placeholder solo se chiariscono un formato non ovvio; indicare «facoltativo» accanto ai campi opzionali quando utile.
- Aggiungere un aiuto contestuale soltanto se comunica una regola non evidente o previene un errore concreto. Non spostare tutte le spiegazioni ridondanti in tooltip.
- Conservare le informazioni operative necessarie: blocco dopo l'invio, dati per il bonifico, motivo dell'indisponibilità dei tagliandi e conseguenze di revoche/annullamenti. Mostrarle nel punto e nel momento pertinenti, una sola volta.
- Usare pulsanti specifici: «Salva bozza», «Invia prenotazione», «Conferma pagamento», «Scarica tagliandi», «Segna come ritirato». Evitare etichette vaghe come «Procedi» se l'azione può essere esplicitata.
- Mostrare errori brevi vicino al campo interessato, indicando come correggerli; per esempio «Seleziona un primo». Conferme e notifiche devono essere concise, senza toni promozionali o celebrativi.

Esempi: usare «Nome atleta (facoltativo)» senza testo esplicativo aggiuntivo; quando i tagliandi sono bloccati mostrare «Tagliandi disponibili dopo la conferma del bonifico», non un paragrafo sul funzionamento del servizio.

### Accessibilità e verifica dell'usabilità

La pulizia visiva non deve eliminare etichette, stati, feedback o controlli necessari. Garantire navigazione da tastiera, focus visibile, nomi accessibili e pulsanti facilmente utilizzabili al tocco. Non affidare azioni importanti a sole icone non comprensibili.

Verificare i flussi principali senza spiegazioni esterne: un referente deve individuare come compilare, salvare, inviare e scaricare i tagliandi; un gestore deve individuare come confermare un pagamento e registrare un ritiro. Se serve una spiegazione lunga, semplificare prima struttura ed etichette.

### Pagine e requisiti tecnici

Pagine società: accesso; evento e stato prenotazione; compilazione per giornate/partecipanti; riepilogo e bonifico; tagliandi.

Pagine gestore: dashboard; società; configurazione evento/menu; dettaglio prenotazione; pagamenti; riepiloghi cucina; banco ritiri; esportazioni.

Richiedere conferma per invio definitivo, pagamento, revoca e annullamenti. Usare etichette testuali per gli stati, non soltanto colori. Mostrare messaggi di errore comprensibili e mantenere i dati inseriti in caso di errore recuperabile.

Persistenza su database, migrazioni versionate, sessioni sicure, password gestite da libreria affidabile, protezione CSRF dove applicabile e limitazione dei tentativi di accesso/ricerca codici. Segreti solo in variabili di ambiente. Dati minimizzati: non raccogliere informazioni sanitarie o altri dati degli atleti oltre al nome facoltativo. Predisporre backup e istruzioni di ripristino; non introdurre funzionamento offline o sincronizzazioni complesse.

## 14. Esclusioni esplicite

- Pagamenti online, integrazioni bancarie, pagamenti parziali e rimborsi.
- Prenotazioni individuali di genitori o atleti.
- Scansione QR obbligatoria e app native.
- Magazzino ingredienti, ricette e contabilità/fatturazione.
- Gestione strutturata di allergie o dati sanitari.
- Modifiche economiche a prenotazioni già pagate.
- Sincronizzazione offline e notifiche automatiche avanzate.

## 15. Criteri di accettazione e test obbligatori

1. Il gestore configura tre giornate con menu e prezzi diversi; il referente vede soltanto le opzioni della giornata corretta.
2. Una società inserisce partecipanti con e senza nome, salva una bozza e la ritrova dopo un nuovo accesso.
3. Una persona che mangia in tre giorni genera tre pasti e tre futuri tagliandi; un partecipante assente in un giorno non genera il relativo pasto.
4. L'invio fallisce se mancano scelte obbligatorie; il totale viene ricalcolato dal server anche se il client invia importi alterati.
5. Dopo l'invio la società vede dati bonifico e totale, ma non può modificare la prenotazione o confermare il pagamento.
6. Prima del pagamento nessun endpoint, URL diretto o esportazione restituisce un tagliando utilizzabile, anche al gestore.
7. La conferma manuale del saldo rende disponibili esattamente tanti tagliandi quanti sono i pasti; doppio clic e richieste ripetute non creano duplicati.
8. La società A non può leggere, scaricare o modificare dati e tagliandi della società B, nemmeno alterando gli identificativi nelle richieste.
9. Scaricando due volte i PDF si ottengono gli stessi codici. Tutti i tagliandi sono completi, leggibili e senza tagli di pagina.
10. Una revoca consentita blocca subito download e utilizzo dei codici precedenti; una nuova conferma genera codici differenti. La revoca è impedita se ci sono pasti ritirati.
11. Due richieste simultanee di ritiro producono una sola consegna; un tagliando già ritirato o riferito ad altra giornata genera un avviso e non un nuovo ritiro.
12. La riapertura di una prenotazione non pagata rimuove i suoi pasti dai totali confermati cucina finché non viene inviata nuovamente.
13. Una prenotazione da 20 pasti a 12,00 euro e 10 pasti a 13,00 euro totalizza 370,00 euro. Dopo il saldo sono disponibili 30 tagliandi.
14. I riepiloghi distinguono bozze, prenotati non pagati, pagati e ritirati; esportazioni e schermate coincidono per gli stessi filtri.
15. Scadenze e date funzionano nel fuso Europe/Rome, anche in prossimità del cambio d'ora.
16. Un conflitto tra modifica/riapertura e conferma pagamento non può generare un saldo riferito a un totale obsoleto.
17. Le modifiche amministrative e l'annullamento di un ritiro lasciano traccia verificabile nel registro.
18. I campi comuni hanno etichette chiare e nessuna descrizione ridondante; ogni testo di aiuto presente deve comunicare una regola non evidente o prevenire un errore specifico.
19. Le schermate non contengono slogan, introduzioni generiche o elementi puramente decorativi che ostacolino le operazioni. Le azioni principali sono riconoscibili su desktop e telefono.
20. I flussi di prenotazione, conferma pagamento e ritiro sono verificati senza istruzioni esterne; focus, etichette e feedback restano accessibili anche con navigazione da tastiera.

Prevedere test unitari per calcoli e stati, test di integrazione per permessi/transazioni e almeno un test end-to-end dell'intero flusso società → invio → conferma bonifico → download → ritiro. Verificare visivamente i PDF generati e il layout su telefono e desktop.

## 16. Ordine di lavoro e consegna richiesta a Codex

1. Esaminare il repository e presentare un breve piano con eventuali incompatibilità rispetto a queste specifiche.
2. Implementare modello dati, migrazioni, autenticazione e autorizzazioni.
3. Implementare evento/menu e prenotazioni, con riepiloghi e calcoli server-side.
4. Implementare bonifico manuale, stati, blocchi e registro operazioni.
5. Implementare tagliandi protetti e PDF; quindi banco ritiri ed esportazioni.
6. Eseguire test e verifiche visive, correggendo i problemi rilevati.
7. Consegnare README con avvio, variabili di ambiente, migrazioni, creazione primo gestore, backup/ripristino e procedura operativa; dati demo solo fittizi; riepilogo di test eseguiti e limiti residui.

Non dichiarare conclusa una funzionalità se esiste solo nell'interfaccia o usa dati simulati. Segnalare chiaramente dipendenze non configurate, test non eseguiti e assunzioni da validare.
