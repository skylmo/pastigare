# My Food — specifiche restyle A / Petrolio
Stato: approvato dall'admin tramite il cliente il 04/10/2026.
Riferimento vincolante: .impeccable/mocks/my-food-restyle-2026-10-04/A-petrolio.png.
La scelta autorizza lo sviluppo. Non riaprire la selezione dello stile.

## Obiettivo e perimetro
My Food è un servizio che l'admin rivende a gestori di eventi. L'admin governa eventi, assegnazioni e accessi e interviene nelle operazioni per assistenza. Il gestore configura e opera sui soli eventi assegnati; le società prenotano.
Realizzare la nuova home admin e la navigazione distinta per ruolo; applicare identità, colori e componenti coerenti alle schermate esistenti, senza riscrivere le regole operative.
La tavola approvata governa composizione e linguaggio visivo. Non copiare la fascia di presentazione superiore, campioni colore, slogan, footer dimostrativo, numeri, nomi o date fittizi. Non introdurre abbonamenti, fatturazione del servizio, ricavi o licenze non esistenti.

## Identità e token
## UX per le tre persone: obiettivi, priorità e flussi
Principio: stessa identità, architettura dell'informazione distinta. Ogni ruolo deve capire dove si trova, su quale evento sta lavorando, quale azione conviene fare e quale effetto avrà. Non replicare la home admin per gli altri ruoli.

### Admin — fornitore del servizio e supporto ai gestori
- Scopo: attivare eventi per i clienti, assegnare responsabilità, controllare preparazione e accessi, intervenire rapidamente. Il primo livello riguarda il portafoglio eventi, non pasti o incassi delle società. Non confondere questi ultimi con ricavi dell'admin.
- Domanda iniziale: quali eventi richiedono il mio intervento? La panoramica A risponde con elenco, assegnazioni, attività da completare e scadenze. Le attività devono essere collegate direttamente alla schermata che risolve il problema; niente avvisi senza azione.
- Flusso principale: Nuovo evento → dati minimi già obbligatori e gestore → salvataggio → riepilogo con prossimi passi e accesso alla configurazione. Non obbligare a compilare menu o società durante la creazione. Se manca un gestore selezionabile, offrire il percorso di creazione e un ritorno chiaro, evitando di perdere i campi compilati.
- Flusso assistenza: cerca evento o gestore → apri evento → contesto persistente con nome e gestore → operazione → ritorno all'elenco conservando filtri. Il ruolo rimane Amministrazione; nessuna impersonificazione implicita.
- Gestori: cercare, vedere assegnazioni e stato accesso, modificare o reimpostare credenziali mediante le funzioni esistenti. Disattivazione con spiegazione delle conseguenze già previste dal dominio. Accessi condivisi gestiti in modo centralizzato senza duplicare anagrafiche.
- Evitare dashboard economiche inventate, configurazione cucina globale, contatori ornamentali e collegamenti duplicati che aprono la stessa vista con nomi diversi.
- Criterio UX: dall'elenco si raggiungono configurazione o operatività di un evento con una sola azione; si può sempre risalire alla panoramica mantenendo l'orientamento.

### Gestore — preparare e condurre gli eventi assegnati
- Scopo: rendere prenotabile l'evento e poi gestire ordini, pagamenti, cucina e ritiri. La sua home è operativa e circoscritta agli eventi assegnati, non commerciale.
- Con un solo evento, mostrarne subito il contesto operativo; con più eventi, scelta ben visibile e persistente nei link. Non obbligare a riselezionare l'evento a ogni sezione e non cambiare evento silenziosamente. Senza eventi, spiegare che serve l'assegnazione dell'admin.
- Prima dell'evento: evidenziare menu/giornate, società associate e scadenza prenotazioni. Proporre collegamenti alle configurazioni mancanti. Separare configurazione e operazioni quotidiane con sottosezioni comprensibili, evitando una pagina impostazioni interminabile.
- Durante l'evento: ordini e pagamenti, cucina e ritiro devono essere raggiungibili direttamente dalla navigazione contestuale. Conservare evento, giornata e filtri compatibili; azzerare filtri non validi al cambio evento con comportamento comprensibile. Non introdurre nuove fasi persistite o automatismi che nascondano strumenti.
- Ordini: ricerca e filtri leggibili, azioni vicino alla prenotazione interessata, importi allineati e significato esplicito. Separare saldo ricevuto da autorizzazione dei tagliandi: autorizzato al ritiro non significa pagato. Mostrare riscontro dopo l'azione e prevenire doppi invii durante il salvataggio.
- Cucina: privilegiare giornata, quantità, piatti e note alimentari, con gerarchia leggibile anche su tablet. Preservare l'ordine Primo, Secondo, Contorno, Dolce e le esportazioni disponibili.
- Ritiro: ricerca/codice e risultato in primo piano, controlli grandi, stato riconoscibile anche senza colore, riscontro chiaro per già ritirato, non valido o non autorizzato. Non richiedere conferme ridondanti per operazioni ordinarie già protette dal dominio.
- Azioni distruttive e correzioni amministrative mantengono conferme e motivazioni richieste; modifiche ordinarie non acquisiscono nuovi passaggi inutili.
- Criterio UX: evento e giornata sono sempre riconoscibili; il gestore raggiunge i tre strumenti quotidiani senza attraversare la configurazione; nessun controllo globale admin è esposto come azione disponibile.

### Società — prenotare correttamente e ottenere i tagliandi
- Scopo: selezionare pasti per i partecipanti con poco sforzo, capire cosa deve ancora inviare o pagare, ritrovare ordini e tagliandi. Usare linguaggio concreto e non termini amministrativi interni.
- Accesso/registrazione: email e password, poi profilo minimo (società, referente, telefono). Dati fiscali solo quando si richiede fattura nel singolo ordine; non anticiparli nel profilo o nell'iscrizione.
- Home: eventi associati prenotabili e ordini esistenti, con priorità alla bozza da continuare e alle azioni reali disponibili. Separare chiaramente Nuova prenotazione, Continua bozza e visualizzazione ordini inviati. Menu in preparazione e prenotazioni chiuse devono spiegare perché non si può ordinare, senza nascondere lo storico.
- Compilazione: mantenere il flusso esistente ma organizzarlo in gruppi chiari: evento/giornate, partecipanti e scelte pasti, riepilogo, pagamento e fattura, invio. Non aggiungere uno wizard obbligatorio se aumenta i passaggi; i blocchi devono rendere visibile il progresso senza nascondere informazioni necessarie.
- Riutilizzare duplicazione e azioni esistenti per ridurre inserimenti ripetitivi; etichette esplicite, menu per giornata ben distinguibili, note alimentari associate al partecipante e alla giornata corretti. Nessuna copia automatica delle note dove il dominio la esclude.
- Mostrare totale e conteggi vicino alle azioni principali; su mobile l'eventuale riepilogo persistente non deve coprire campi, tastiera o messaggi. Salva bozza e Invia prenotazione rimangono distinti. Non suggerire autosalvataggio se non esiste; rendere chiaro lo stato delle modifiche e l'esito del salvataggio.
- Prima dell'invio, rendere controllabili evento, giornate, quantità, totale e modalità di pagamento. Errori vicino ai campi e riepilogo focalizzabile quando necessario; conservare tutti i valori inseriti in caso di errore.
- Dopo l'invio: conferma chiara con codice ordine, prossima azione e istruzioni di pagamento pertinenti, accesso ai tagliandi quando autorizzati. Distinguere ordine inviato, pagamento ricevuto e tagliandi disponibili. Non promettere email automatica: invio e ripetizione seguono il comportamento SMTP esistente.
- Ordini multipli: il nuovo ordine deve evidenziare il proprio importo e stato senza far credere che sostituisca il precedente; mantenere consultazione e tagliandi validi dello storico. Le società non più associate conservano la consultazione secondo il dominio.
- Criterio UX: la società distingue bozza e ordine inviato, sa quanto deve per ciascun ordine e trova i tagliandi disponibili dal dettaglio senza attraversare schermate gestionali.

### Regole trasversali e scenari di accettazione UX
- Un'azione primaria per blocco di lavoro, secondarie visivamente subordinate; salvataggi con feedback, disabilitazione temporanea durante l'invio e nessuna perdita di dati dovuta a errori validabili.
- Preservare posizione e filtri nei ritorni quando ragionevole; nomi evento lunghi e liste numerose non devono rompere il layout. Tooltip solo come aiuto aggiuntivo, non come unica spiegazione.
- I conteggi servono a decidere o raggiungere una lista filtrata; ogni metrica deve avere significato definito e corrispondere ai dati mostrati. Nessuna decorazione che sottragga spazio al lavoro.
- Verificare i percorsi completi: admin crea/assegna e torna all'elenco; admin assiste un evento e rientra; gestore prepara menu e apre ordini nello stesso evento; gestore cambia evento senza ereditare filtri invalidi; società riprende bozza, corregge un errore e invia; società ritrova pagamento e tagliandi di due ordini distinti.
- Questi miglioramenti sono autorizzati nell'ambito UX; non giustificano nuove regole commerciali, modifiche ai permessi o ampliamenti del modello dati. Se un miglioramento richiede tali modifiche, documentare il limite e implementare la parte compatibile.

## Sistema visivo condiviso
### Copertura obbligatoria dell'intero portale
Precisazione esplicita del cliente: tutto il portale deve adottare lo stesso stile A, incluse le parti gestori e società. Non limitarsi alla dashboard admin o a un cambio dei colori globali. Inventariare tutte le route e portare shell, gerarchia, spaziature, form, tabelle, riepiloghi, navigazione, messaggi ed empty state nello stesso sistema.
La copertura include accesso, registrazione, attivazione, profilo società, elenco eventi e prenotazioni società, creazione e modifica prenotazione con partecipanti e menu, pagamento e fatturazione, dettaglio ordine, area gestore con configurazione eventi/menu/giornate/società, ordini e pagamenti, cucina, ritiro pasti, gestione gestori e impostazioni admin, pagine di errore e non trovato. Preservare i workflow e differenziare la navigazione per ruolo.
Il nuovo logo deve essere coerente in tutte le superfici web. Non ridisegnare la struttura dei PDF e dei tagliandi stampabili né modificare quelli già emessi; qualsiasi riferimento al marchio nei documenti nuovi deve rispettare i vincoli del layout di stampa esistente.
La verifica visuale deve includere almeno una schermata admin, una operativa gestore, una prenotazione società e la schermata di accesso, a desktop e mobile. Riportare nella consegna l'inventario delle superfici aggiornate ed eventuali lacune.

- Nome visibile esatto: My Food.
- Logo vettoriale locale: due archi morbidi intrecciati a formare una M sopra una sottile ellisse aperta che richiama un piatto. Marchio petrolio e logotipo antracite; aderire alla silhouette approvata. Creare SVG pulito, variante simbolo e favicon se prevista. Conservare l'originale PNG. Niente texture, gradienti o raster per testo e controlli.
- Petrolio principale #125C53; hover #0D4942; menta #E8F2EE; fondo #F7F9F8; superficie #FFFFFF; testo #192925; testo secondario indicativamente #52665F; separatori #DCE6E1. Regolare secondari per contrasto verificato, mantenendo la palette.
- Verde, ambra, rosso e neutro per stati: sempre accompagnati da testo; non confondere brand e significato.
- Noto Sans locale già disponibile, pesi 400/600/700. Corpo 14–16px, titoli 28–32px desktop e 24–26px mobile, sottotitoli 18–20px. Cifre tabulari dove utile.
- Ritmo spaziature 4/8/12/16/24/32; controlli almeno 44px; raggi 6–10px, bordi fini, superfici quasi piatte. Ombre soltanto per sovrapposizioni funzionali.
- Icone lineari coerenti, 18–20px, etichette testuali; niente dipendenze pesanti per poche icone.

## Struttura e ruoli
1. Admin: home Panoramica con tutti gli eventi, sidebar menta di circa 220–240px. Logo e indicazione Amministrazione; Panoramica, Eventi, Gestori, Società e accessi, Impostazioni. Identità utente ed Esci facilmente raggiungibili. Navigazione attiva inequivocabile.
2. Panoramica presenta titolo Tutti gli eventi, sottotitolo Organizza gli eventi e assegna i gestori, azione primaria Nuovo evento.
3. Eventi è l'elenco completo filtrabile; può riusare lo stesso componente della panoramica ma deve avere destinazione e stato attivo coerenti. Nessun collegamento fittizio.
4. Gestori e Società e accessi riusano le operazioni reali già implementate, separandole visivamente dalle impostazioni dell'evento. Impostazioni globali mostra solo opzioni esistenti e autorizzate.
5. Entrando in un evento, mostrare nome evento, ritorno a Tutti gli eventi e navigazione contestuale: configurazione, ordini e pagamenti, cucina, ritiro. L'admin conserva il supporto completo senza impersonare il gestore. Il contesto evento resta in tutti i link e nelle azioni di ritorno.
6. Gestore: ingresso sulle operazioni dei propri eventi, senza panoramica globale o gestione utenti admin. Società: flusso prenotazioni invariato, con nuova identità.
7. È consentito aggiungere route e componenti e riorganizzare pagine. Preservare URL operativi esistenti ove possibile; aggiornare link, redirect e revalidation coerentemente quando si spostano contenuti. Verificare /admin, query event, ritorni dai dettagli prenotazione e login per tutti i ruoli.

## Panoramica desktop
Contenuto principale flessibile più colonna destra di circa 300–320px a larghezze sufficienti. Riprodurre proporzioni e densità della tavola a 1536px senza la fascia branding esterna.
- Riepilogo orizzontale compatto, non grandi schede: Eventi pubblicati, Gestori attivi, Da completare, tutti calcolati sui dati reali. Dichiarare nei testi/tooltip le definizioni; menu mancante non implica evento non pubblicato.
- Ricerca evento o gestore; filtro stato e periodo. Label accessibili, query persistenti nell'URL, ripristino filtri. Non promettere ricerca località se il dato non esiste.
- Tabella principale: Evento, Gestore, Date, Stato, Azioni. Nome cliccabile, date da giornate effettive, assenza date resa come Da definire. Gestore assente solo se realmente supportato dal modello; nessun allentamento dei vincoli per riprodurre il mock.
- Stati derivati dalle regole esistenti: pubblicazione/abilitazione, menu in preparazione, termine prenotazioni trascorso. Mostrare informazioni distinte quando coesistono; non trasformare label di presentazione in nuovi stati persistiti.
- Gestisci apre la configurazione; Apri evento apre l'area operativa. Scegliere nomi consistenti per azioni equivalenti. Assegna gestore solo dove il modello e i permessi lo consentono; la creazione mantiene il gestore obbligatorio se previsto.
- Colonna destra Da completare: azioni reali e conteggi deduplicati per evento; evidenziare menu mancanti e altre incompletezze già riconoscibili. Non introdurre falsi task o workflow.
- Prossime scadenze: ordinare le vere scadenze prenotazioni future. Se si mostrano inizi evento, etichettarli esplicitamente Inizio evento, senza confonderli con scadenze. Gestire date Europe/Rome e formato italiano.
- Sezione Gestori sotto elenco: nome, email dove appropriata ai permessi, eventi assegnati, stato accesso, collegamenti reali; riepilogo limitato e Vedi tutti per elenchi lunghi.
- Empty state utile con azione Nuovo evento; filtri senza risultati con azione di reset. Liste lunghe con paginazione o limite esplicito, nessun taglio silenzioso. Errori e caricamento leggibili.

## Adattamento e accessibilità
- Da circa 1200px: spostare colonna destra sotto elenco quando lo spazio rende il testo troppo stretto.
- Tablet: navigazione compatta senza nascondere il contesto; mobile 360–430px: menu apribile accessibile, header breve, riepilogo a capo, filtri impilati, eventi in righe/schede etichettate leggibili, priorità sotto elenco.
- Nessun overflow della pagina, azioni sempre raggiungibili. Tabelle operative larghe possono scorrere dentro un contenitore esplicito.
- Focus visibile, tastiera completa, aria-current, label dei campi, nomi accessibili delle icone, intestazioni semantiche. Contrasto WCAG AA: 4.5:1 testo normale, 3:1 grandi testi e componenti ove applicabile. Rispettare reduced-motion.

## Vincoli funzionali
Autorizzazione lato server per route, query e mutazioni. Preservare isolamento tra gestori, accessi condivisi amministrati dall'admin, ordini multipli e saldi, pagamenti, autorizzazione tagliandi, menu bloccati, PDF già emessi, SMTP e revoche. Non migrare schema o alterare dati per esigenze estetiche. Nessun dato dimostrativo nella produzione. Non avviare seed o test distruttivi sul DB corrente.
Conservare le modifiche preesistenti: README.md, next-env.d.ts, scripts/demo.ts, src/app/activate/page.tsx, src/lib/settings.ts, tests/domain.test.ts risultano già modificati all'avvio del lavoro.

## Consegna e verifiche
1. Ispezionare codice, specifiche prodotto e immagine approvata prima di intervenire. Usare la skill impeccable; approvazione A già acquisita, nessuna nuova tornata di concept.
2. Implementare logo e token condivisi, shell per ruolo, dashboard admin, link contestuali e restyle delle superfici esistenti. Riutilizzare query e azioni sicure, evitare duplicazioni.
3. Aggiornare PRODUCT.md per il ruolo commerciale dell'admin e DESIGN.md per il sistema realmente realizzato; registrare immagine approvata e decisione nel brief della superficie.
4. Eseguire typecheck e build, più test mirati significativi per navigazione per ruolo, scope eventi, conteggi e filtri se introdotti. Leggere setup test prima di eseguirli per non alterare il DB reale.
5. Verificare nel browser desktop e mobile; salvare screenshot e confrontare con A, esclusi elementi di presentazione. Verificare admin con/senza eventi, menu assente, filtri vuoti, gestore con eventi assegnati e società. Correggere in un passaggio raggruppato, confermare con un secondo al massimo.
6. Consegnare riepilogo file, test eseguiti con esito, screenshot, eventuali limiti reali. Non dichiarare completate verifiche non eseguite. Non pubblicare o deployare senza richiesta.
