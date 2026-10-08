# PastiGare
Gestionale in italiano per 30–35 società sportive e circa 400 pasti al giorno.
Referenti: compilare, inviare, leggere il bonifico e scaricare i tagliandi.
Gestori: configurare, verificare pagamenti, preparare cucina e registrare ritiri.
Priorità concordata: semplicità d'uso, struttura e codice. Nessuna decorazione promozionale.
Next.js, PostgreSQL, Ubuntu headless, PM2 e Nginx.
Il documento Specifiche_Codex_Prenotazione_Pasti_MVP.md e il piano concordato definiscono le regole iniziali. Le correzioni successive dell'utente prevalgono:

- Più ordini per società/evento, ciascuno con saldo separato dei soli nuovi pasti; una sola bozza aperta. Gli ordini pagati e i tagliandi precedenti restano validi.
- Quattro portate: primo, secondo, contorno e dolce. Inserimento guidato con un campo per piatto e aggiunta esplicita delle alternative.
- Iscrizione autonoma rimossa su richiesta del 04/10/2026. Gli accessi sono creati dallo staff; resta disponibile la reimpostazione della password da parte del gestore.
- Permessi evento aggiornati il 04/10/2026: solo l’admin modifica nome, descrizione, scadenza, stato e gestore assegnato. Il gestore configura giornate, menu e prezzi, associa le società e inserisce intestatario, IBAN e istruzioni di pagamento dei propri eventi. Le modifiche alle società e al bonifico hanno azioni server separate che non accettano i dati generali dell’evento.
- Tagliandi A4 in due colonne per cinque righe: data, società, nome e cognome, piatti senza etichette delle portate e codice di controllo di sei caratteri.
- Interfaccia semplice ma ordinata, con sezioni distinte, navigazione attiva, campi leggibili e azioni esplicite; font Noto Sans locale.
- Eventi subito pubblicati, senza apertura programmata: si imposta soltanto la scadenza delle prenotazioni. Disabilitazione e riattivazione da **Modifica evento**, sempre visibile.
- L’admin può creare un evento e assegnarlo a un gestore prima di inserire società e menu. L’elenco delle società è modificabile; le società non associate non possono creare o modificare ordini, ma conservano la consultazione degli ordini precedenti.
- Nessuna motivazione per associare società o compilare ordini, anche quando interviene il gestore. Le motivazioni restano per revoche, annullamenti e correzioni amministrative.
- Finché non è presente una giornata con menu, le società vedono «Menu in preparazione». Le chiavi temporanee dei partecipanti funzionano anche nel sito di prova HTTP.

Le modifiche non riscrivono menu già bloccati o tagliandi già emessi. La configurazione di pubblicazione resta Ubuntu headless con PM2 e Nginx.

Aggiornamento cliente del 29/09/2026: marchio my food (logo originale, giallo e terracotta), anagrafica iniziale con nome società, referente e telefono; dati fiscali e richiesta fattura nel singolo ordine alla scelta del pagamento, note alimentari per atleta/giornata. Pagamento selezionabile tra bonifico, POS e contanti; lo staff può autorizzare i tagliandi prima dell’incasso in sede senza marcare l’ordine pagato. Invio esplicito email con PDF tramite SMTP configurabile, con data ultimo invio e possibilità di riprovare. Quantità sempre in ordine Primo, Secondo, Contorno, Dolce.

Feedback del 01/10/2026: iscrizione con soli email e password, poi profilo con nome società, nome referente e telefono. I dati fiscali sono richiesti soltanto se si seleziona la fattura nel blocco finale di pagamento dell’ordine. Richiesta e dati sono memorizzati per ordine. Le associazioni agli eventi restano gestite dallo staff.

Aggiornamento del 04/10/2026: il servizio supporta più eventi e più gestori. L’admin crea gli eventi, assegna a ciascuno un gestore e mantiene il controllo completo per fornire supporto. Il gestore configura società, menu e giornate dei soli eventi assegnati, gestisce ordini, esportazioni e ritiri e può marcare il saldo di una società come ricevuto. La conferma registra importo, data, operatore, riferimento e note; per POS/contanti conserva i tagliandi eventualmente autorizzati prima dell’incasso. PostgreSQL sostituisce SQLite; account, ordini e codici storici sono conservati tramite importazione. Le credenziali di società condivise tra gestori restano amministrate dall’admin.

Restyle approvato del 04/10/2026: il nome visibile è **My Food**, con direzione **A / Petrolio** e sistema operativo **Operate**. Questa scelta aggiorna l'identità precedente; il marchio originale rimane conservato come asset storico. L'admin è il fornitore del servizio che lo rivende ai gestori di eventi: governa il portafoglio eventi, crea e assegna gli eventi, amministra accessi condivisi e offre assistenza mantenendo il ruolo Amministrazione. La home admin è quindi una panoramica degli eventi, con preparazione e responsabilità, mentre il gestore entra nelle operazioni dei soli eventi assegnati e la società nel proprio flusso di prenotazione. Il ruolo commerciale non introduce abbonamenti, ricavi, licenze o fatturazione del servizio: i pagamenti e le richieste di fattura già presenti riguardano gli ordini pasti delle società. Restano valide tutte le regole di dominio e le note prodotto riportate sopra.


Aggiornamento del 08/10/2026: alla creazione della società parte l’email con link monouso per scegliere la password, valido 24 ore. La password manuale resta facoltativa; lo staff può reinviare il link da Società e accessi. SMTP non configurato o invio fallito non annullano la società creata. Registro invii email nel menu per admin (tutti gli invii) e gestori (propri invii), con diagnostica SMTP/rete/TLS e riferimento presente anche nei log Node.js, senza password/token. Il logo evento è caricabile da admin e gestore assegnato dopo la creazione dell’evento: PNG/JPEG statici fino a 512 KB e 4096 × 4096 pixel, normalizzati in PNG entro 1024 × 1024. Persistenza nel database, visibilità nelle pagine evento/ordini e inclusione nei backup. I PDF dei tagliandi conservano il formato esistente.
