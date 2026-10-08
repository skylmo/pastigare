# My Food — superficie admin e restyle A / Petrolio

Decisione acquisita: A / Petrolio, approvata dall'admin tramite il cliente il 04/10/2026. Specifica vincolante: `SPECIFICHE_RESTYLE_MY_FOOD_A.md`. La direzione globale è Operate; questo brief registra la composizione della superficie e non riapre la scelta.

## Origine e autorità visiva

Mock approvato: `mocks/my-food-restyle-2026-10-04/A-petrolio.png`, generato con image_gen. Prompt, tre proposte esplorate e selezione sono conservati in `mocks/my-food-restyle-2026-10-04/prompts.json`. Il raster guida proporzioni, densità e silhouette del marchio. Fascia branding esterna, campioni colore, slogan, footer, nomi, date e quantità dimostrative non appartengono all'applicazione. Il marchio implementato usa SVG locale e testo HTML.

## Scopo e composizione implementata

L'admin fornitore del servizio governa eventi, gestori e accessi e offre assistenza. `/admin` senza query evento apre la panoramica; `/admin/events` è la destinazione dell'elenco filtrabile. Sidebar menta di 232px, testata bianca, contenuto flessibile e colonna di supporto di 300px. Titolo Tutti gli eventi, azione Nuovo evento, conteggi compatti e tabella centrale precedono il riepilogo gestori. Attività da completare e prossime scadenze derivano dai dati reali.

Ricerca per evento o gestore, stato e mese delle giornate sono query URL. La lista ha pagine di 12 eventi e reset esplicito. Gestisci apre configurazione, Apri ordini apre `/admin?event=…`. Il ritorno conserva la query della lista. Gli stati di pubblicazione, preparazione del menu e termine trascorso sono informazioni distinte, senza introdurre fasi persistite nuove.

Dentro l'evento, Shell espone nome e gestore, mantiene l'identità Amministrazione e offre all'admin la navigazione contestuale configurazione, ordini e pagamenti, cucina e ritiro. Il gestore usa una sola navigazione operativa, evitando la duplicazione degli strumenti. I collegamenti includono event; gli strumenti compatibili conservano day e return. Il cambio evento offre soltanto gli eventi consentiti ed è l'unico selettore evento nella Shell; Filters conserva l'evento come campo nascosto e mostra Giornata e Società. Esci e Dati società mantengono target alti almeno 44px. Il gestore entra nelle operazioni dei propri eventi; la società mantiene accesso, profilo, prenotazione, pagamento e tagliandi.

Sotto 1200px il supporto passa sotto l'elenco; sotto 850px i menu staff diventano apribili; sotto 650px filtri e pannelli sono in una colonna e le tabelle adattive mostrano righe etichettate. La stampa nasconde shell e contesto, conservando il layout dei tagliandi.

## Fonti e limiti

Ground truth: `src/app/globals.css`, `src/components/brand.tsx`, `shell.tsx`, `navigation.tsx`, `event-overview.tsx`, `src/app/admin/page.tsx`, `admin/events/page.tsx` e `admin/preferences/page.tsx`. Token e primitive sono registrati in DESIGN.md e design.json. Questo brief descrive il codice ispezionato e non costituisce attestazione di test browser, contrasto o build; tali verifiche vanno riportate con i loro esiti nella consegna.

Restano valide regole e note di PRODUCT.md: scope server dei gestori, accessi condivisi, ordini multipli, saldi, autorizzazione separata dei tagliandi, menu bloccati, PDF storici, SMTP e revoche. Nessuna gestione di ricavi, abbonamenti, licenze o fatturazione del servizio è introdotta dalla direzione commerciale dell'admin.
