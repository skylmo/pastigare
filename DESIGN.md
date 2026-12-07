---
name: My Food
description: Interfaccia operativa semplice per prenotazioni, pagamenti e ritiri pasti.
colors:
  ink: "#192925"
  muted: "#52665f"
  line: "#dce6e1"
  paper: "#fff"
  surface: "#f7f9f8"
  header: "#fff"
  mint: "#e8f2ee"
  nav-active: "#d4e8df"
  heading: "#192925"
  accent: "#125c53"
  accent-hover: "#0d4942"
  secondary-border: "#b8cbc2"
  secondary-hover: "#e8f2ee"
  danger: "#a62d38"
  danger-hover: "#82232c"
  field-border: "#98afa4"
  field-hover: "#125c53"
  focus: "#125c53"
  status-bg: "#eaf0f3"
  status-text: "#3e5664"
  paid-bg: "#e0f1e9"
  paid-text: "#196443"
  submitted-bg: "#fff0cd"
  submitted-text: "#795300"
  cancelled-bg: "#f9e5e7"
  cancelled-text: "#922d39"
  toolbar: "#e8f2ee"
  label: "#273e34"
  placeholder: "#647782"
  navigation-text: "#526772"
  error-bg: "#fff0f1"
  error-text: "#942531"
  success-bg: "#e7f5ed"
  success-text: "#165c3d"
  destructive-soft: "#fff0f0"
typography:
  overview:
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1.25
  overview-mobile:
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.25
  subsection:
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.25
  amount:
    fontSize: "21px"
    fontWeight: 700
  deadline:
    fontSize: "22px"
    fontWeight: 700
  body:
    fontFamily: "Noto Sans, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
  headline:
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  section:
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.25
  label:
    fontSize: "13px"
    fontWeight: 600
  help:
    fontSize: "12px"
  code:
    fontFamily: "monospace"
    fontSize: "20px"
    fontWeight: 700
    letterSpacing: "0.12em"
rounded:
  status: "5px"
  field: "6px"
  button: "7px"
  ticket: "8px"
  toolbar: "9px"
  surface: "10px"
  auth: "12px"
spacing:
  tight: "8px"
  compact: "12px"
  regular: "16px"
  mobile-panel: "18px"
  group: "20px"
  panel: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.paper}"
    rounded: "{rounded.button}"
    padding: "10px 18px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "10px 18px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "10px 12px"
  panel:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.surface}"
    padding: "24px"
  navigation-admin:
    backgroundColor: "{colors.mint}"
    width: "232px"
    padding: "24px 16px"
  status-paid:
    backgroundColor: "{colors.paid-bg}"
    textColor: "{colors.paid-text}"
    rounded: "{rounded.status}"
    padding: "5px 10px"
---

# Design System: My Food

## Overview

**Creative North Star: "Operate"**

My Food è un ambiente di lavoro calmo e ordinato: petrolio per azioni e orientamento, menta per strumenti e navigazione, superfici bianche su fondo neutro. Il marchio locale unisce un simbolo vettoriale a due archi sopra un piatto e il nome My Food in testo HTML. La direzione A / Petrolio è stata approvata il 04/10/2026; composizione della prima superficie e origine del mock sono registrate nel brief `.impeccable/my-food-restyle-surface.md`.

Una sola identità accompagna tre percorsi distinti: amministrazione del portafoglio eventi, operazioni del gestore e prenotazioni della società. Gerarchia testuale, dati tabulari, etichette visibili e separatori sottili guidano il lavoro. Gli stati sono espressi con parole; il colore li accompagna. Il codice CSS e i componenti applicativi costituiscono la fonte del sistema documentato.

**Key Characteristics:**
- Leggibilità e ordine operativo.
- Controlli nativi con etichette visibili.
- Stati testuali e contesto evento riconoscibile.
- Superfici piatte e navigazione distinta per ruolo.

## Colors

### Primary

Il petrolio `accent` identifica pulsanti principali, collegamenti, checkbox, focus e navigazione attiva. `accent-hover` segnala il passaggio del puntatore. Le azioni secondarie sono bianche con testo scuro e bordo neutro.

### Secondary

La menta `mint` distingue strumenti, riepiloghi e sidebar admin. La variante `nav-active` evidenzia la destinazione corrente della sidebar; il testo resta petrolio scuro.

### Neutral

Testo antracite e testo secondario verde grigio si appoggiano su pannelli bianchi e un fondo quasi bianco. Bordi sottili separano sezioni, tabelle e campi. I badge usano fondi tenui e testo esplicito: verde per pagato, ambra per inviato, rosso per annullato. Avvisi ed errori restano vicini all'operazione. I colori funzionali degli stati mantengono un significato distinto dal marchio.

**The Stato esplicito Rule.** Nessuno stato, errore o pagamento può dipendere dal solo colore.

## Typography

Noto Sans, distribuito localmente tramite `@fontsource/noto-sans`, con fallback sans-serif. I pesi disponibili sono ordinario (400), semibold (600) e bold (700). La stessa famiglia copre testo, campi, pulsanti e titoli; non serve un font remoto.

La gerarchia usa i ruoli definiti nel frontmatter; la panoramica porta il titolo a (32px), poi (26px) su telefono, e i conteggi a (30px), poi (26px). Sul telefono il titolo di pagina scende a (25px) e il titolo di sezione principale a (18px). Etichette semibold e aiuti ordinari restano distinti; paragrafi limitati a (75ch). I codici dei tagliandi sono monospaziati, con dimensione mobile (22px); importi e riepiloghi usano cifre tabulari.

## Layout

Per gestore e società, contenuto centrato entro (1256px), inclusi margini interni desktop (36px 28px 70px), per un'area utile massima di (1200px). Testata bianca con altezza minima (80px); navigazione gestore orizzontale alta (58px). La navigazione scorre orizzontalmente quando necessario.

Le griglie generiche adattano le colonne allo spazio disponibile. L'editor menu dispone le portate in due colonne; le scelte della prenotazione hanno quattro colonne, poi due fino al breakpoint intermedio (950px). A quella larghezza le azioni di riga passano sotto i campi.

Al breakpoint mobile (650px) griglie, portate e scelte pasto diventano una sola colonna a tutta larghezza. Il contenuto usa margini interni (26px 16px 50px), la testata ha altezza automatica, minimo (80px), e dispone i controlli su più righe quando necessario; la navigazione misura (52px). I pannelli riducono il padding al token `mobile-panel`; filtri e pulsanti principali delle barre occupano tutta la larghezza. Le tabelle predisposte per telefono diventano gruppi verticali con etichette dove definite; le altre restano scorrevoli nel contenitore.

La barra «Salva bozza», totale e avviso di modifiche non salvate rimane nel normale flusso della pagina. L'invio della prenotazione è un'azione separata, accompagnata da spiegazione e conferma.


La shell admin usa sidebar menta (232px) e contenuto flessibile con padding (32px 24px 64px); la testata attraversa entrambe le colonne. La panoramica ha contenuto principale e colonna di supporto (300px), distanziati di (24px). Sotto (1200px) i pannelli di supporto passano sotto l'elenco in due colonne; sotto (650px) ne resta una. Sotto (850px) la sidebar diventa una fascia compatta e i menu admin/gestore sono apribili tramite pulsante con `aria-expanded`. Il contesto evento rimane nel contenuto prima degli strumenti.
### Allineamento dei moduli

Le griglie dei campi hanno due colonne per le coppie di dati e tre colonne esplicite (`grid-three`) per profilo, giornata/prezzo, pagamento e fatturazione. Le griglie a tre colonne diventano due sotto 950px e una sotto 650px. Le righe di etichetta e controllo sono condivise con CSS subgrid: le etichette su più righe non spostano i campi vicini. Input e select mantengono altezza di 44px; il testo di aiuto della password vive sotto il controllo. Lo spazio finale dei gruppi segue il passo da 20px.

I filtri usano tre colonne e un’azione su desktop, due colonne su tablet e una su telefono. Le scelte pasto condividono le righe delle etichette. Nei menu, una colonna da 80px riserva lo spazio per Rimuovi su desktop, così tutti i campi hanno la stessa larghezza; su mobile l’azione segue il campo a tutta larghezza. I pulsanti Aggiungi alternativa sono allineati al fondo delle sezioni affiancate.

Le tabelle allineano il contenuto in alto anche quando si aprono dettagli o moduli. Il gruppo `header-actions` tiene insieme Dati società e Esci; sul telefono appare su una seconda riga allineata a destra. Titoli e azioni di sezione possono andare a capo senza sovrapporsi.


## Elevation & Depth

Superfici piatte, senza ombre. Bordi e fondi distinguono testata, strumenti, tabelle e pannelli. Hover e focus sono immediati: non sono previste animazioni decorative o gradienti.

## Shapes

Angoli moderatamente arrotondati, secondo i ruoli nel frontmatter: campi più compatti dei pannelli, pulsanti intermedi e badge discreti. Le tabelle mantengono separatori rettilinei; i tagliandi e le azioni di aggiunta opzione usano bordi tratteggiati. Il componente Brand usa `public/my-food-symbol.svg` (46px × 42px) e il nome My Food come testo HTML, con simbolo mobile (37px × 35px) e accesso (62px × 58px). `public/my-food-logo.svg` è la variante vettoriale completa; il PNG originale è conservato come asset storico.

## Components

- **Pulsanti:** primari petrolio, secondari bianchi e azioni di riga testuali. Altezza minima (44px), inclusi Esci e Dati società nella testata. Hover con cambio di fondo; disabilitazione con opacità (0.5) e cursore non disponibile.
- **Campi:** input, select e textarea nativi, etichetta visibile, bordo semplice e altezza minima (44px). Checkbox (20px); textarea ridimensionabile verticalmente. Focus globale con contorno (3px) distanziato di (3px).
- **Navigazione:** admin con sidebar «Panoramica», «Eventi», «Gestori», «Società e accessi», «Impostazioni»; il gestore con «Ordini e pagamenti», «Cucina», «Ritiro pasti», «Configurazione», «Società e accessi». Lo stato attivo è dichiarato con `aria-current`; icone SVG lineari accompagnano etichette testuali. Dentro l'evento l'admin ha la navigazione contestuale «Configurazione», «Ordini e pagamenti», «Cucina», «Ritiro pasti»; il gestore usa una sola navigazione operativa che conserva l'evento. Il nome evento e il gestore restano visibili; l'unico selettore «Cambia evento» è nel contesto Shell e mostra soltanto quelli ammessi dal ruolo. Quando l'evento è già nel contesto, Filters lo invia come campo nascosto e mostra soltanto Giornata e Società. I collegamenti operativi portano `event`, quelli contestuali conservano `day` quando compatibile e `return` quando presente. L'admin mantiene l'identità Amministrazione e può tornare all'elenco filtrato; la società vede il flusso prenotazioni e «Dati società» nella testata.
- **Panoramica eventi:** `/admin` senza evento per l'admin e `/admin/events` condividono un elenco con ricerca evento/gestore, stato e mese delle giornate. Conteggi reali compatti, pagine di (12 eventi), attività da completare e scadenze prenotazioni. «Gestisci» apre la configurazione, «Apri ordini» apre `/admin?event=…`. Un risultato vuoto offre il reset; in assenza di eventi compare il percorso di creazione. L'ingresso del gestore resta operativo e limitato agli eventi assegnati.
- **Evento:** il collegamento «Modifica evento» è sempre visibile accanto al nome e apre direttamente i campi. Il selettore nativo «Evento» e l’azione «Apri evento» usano la barra strumenti esistente; selezione e titolo restano coerenti al cambio di evento. «Nuovo evento» e il campo obbligatorio «Gestore assegnato» compaiono soltanto per l’admin, che può intervenire su tutti gli eventi. Il gestore vede i soli eventi assegnati e il proprio nome come testo di aiuto; in assenza di assegnazioni compare un messaggio esplicito. Nuovi eventi pubblicati subito, società selezionate con checkbox, un solo termine «Scadenza prenotazioni». Lo stato spiega esplicitamente se il menu manca, l’evento è disabilitato o il termine è trascorso.
- **Menu:** selezione evento e sezioni espandibili per giornata; campi guidati per Primo, Secondo, Contorno e Dolce. Ogni portata raggruppa nomi dei piatti, rimozione e aggiunta opzione; niente numeri decorativi.
- **Società e password:** campo con etichetta, aiuto breve e pulsante testuale «Mostra»/«Nascondi» a fianco. La modifica delle credenziali si apre nei dettagli della società. Admin e gestori creano le società da «Società e accessi»; per gli accessi condivisi che il gestore non può modificare, la riga mostra «Accesso gestito dall’admin». La pagina «Gestori» dell’admin riusa pannelli espandibili, campi nativi e tabella adattiva: «Aggiungi gestore» raggruppa nome, email e password, mentre ogni riga mostra accesso attivo/disattivato, eventi assegnati con collegamenti, reimpostazione password e disattivazione/riattivazione. Sul telefono le righe diventano gruppi verticali secondo il comportamento delle tabelle esistenti.
- **Prenotazione:** una riga per partecipante con nome facoltativo, presenza, scelte per portata e duplicazione/rimozione. Azioni e selettori restano leggibili in colonna su telefono. Prima del blocco pagamento compare il riepilogo pasti con quantità per giornata e portata, in ordine Primo, Secondo, Contorno, Dolce.
- **Note alimentari:** textarea con etichetta per atleta e giornata, estesa a tutte le colonne delle scelte pasto. Il campo ammette (500 caratteri) ed è ridimensionabile verticalmente. Le note mostrate mantengono gli a capo e spezzano parole lunghe; la duplicazione delle scelte lascia le note vuote.
- **Iscrizione:** pagina /register nello stesso contenitore di accesso, marchio locale, email e password come unici campi. Aiuto sulla password collegato con aria-describedby e link per chi ha già un account.
- **Profilo società:** tre campi in griglia adattiva: nome società, nome referente e telefono. Azione «Salva dati e continua»; il titolo distingue primo completamento e aggiornamento. I dati fiscali non compaiono nel profilo.
- **Fatturazione:** blocco finale «Pagamento e fatturazione» nell’editor dell’ordine. Checkbox «Richiedo la fattura per questo ordine» a 24px dal metodo di pagamento, con campi fiscali a comparsa e istruzione SDI oppure PEC. I dati salvati sono consultabili nei dettagli dell’ordine.
- **Pagamento:** selettore nativo «Come vuoi pagare?» dopo i partecipanti e prima del salvataggio; opzioni Bonifico, POS in sede e Contanti in sede. La scelta mantiene la stessa gerarchia visiva degli altri campi.
- **Incassi:** nel dettaglio dell’ordine inviato, admin e gestori trovano il pannello «Pagamento ricevuto», con società, codice ordine, numero pasti e importo prima dei campi. Data pagamento obbligatoria, riferimento e note facoltativi riusano la griglia a tre colonne e il suo adattamento a due e una colonna. Il pulsante primario «Segna pagamento ricevuto» richiede conferma del saldo con importo e società espliciti. Il pannello «Pagamento in sede» mantiene separata l’autorizzazione dei tagliandi dall’incasso; l’avviso «Da saldare in sede» indica importo e metodo finché il pagamento non viene confermato.
- **Riepiloghi e stati:** fasce compatte con importi, badge testuali e messaggi vicini all'operazione. ActionForm conserva i campi quando l'azione fallisce, focalizza il messaggio di errore e disabilita il fieldset durante l'invio; successo e errore sono annunciati rispettivamente come status e alert.
- **Stampa:** testata, navigazione e pulsanti nascosti; fondo bianco e tagliandi mantenuti interi. Il codice rimane leggibile come testo.

## Do's and Don'ts

- **Do:** mantenere etichette italiane dirette, focus evidente, controlli nativi e dati facilmente scansionabili.
- **Do:** riusare Noto Sans locale, palette e spaziature esistenti; mantenere le scelte pasto a tutta larghezza su telefono.
- **Do:** lasciare salvataggio e totale nel flusso della pagina.
- **Don't:** introdurre illustrazioni, slogan, gradienti o animazioni decorative.
- **Don't:** comunicare stato o errore con il solo colore, né sovrapporre azioni ai campi della prenotazione.


## Controlli accesso, invii e logo (08/10/2026)

Le nuove funzioni mantengono la direzione A / Petrolio e il modo Operate. In Società e accessi, la password manuale è facoltativa e l’aiuto descrive l’email automatica con link monouso. La creazione completata con email fallita usa lo stato notice e offre il percorso di recupero nella riga della società. **Invia link password** è un’azione testuale, con durata e sostituzione del link esplicite; Reimposta password resta nei dettagli.

**Registro invii email** riusa Shell, icona lineare della busta, barra filtro, tabella adattiva, stati testuali e paginazione. Codice/risposta SMTP e riferimento sono leggibili e spezzabili anche su telefono. L’admin vede tutti gli invii, il gestore quelli del proprio account.

**Logo dell’evento** è una sezione della configurazione, accessibile a admin e gestore assegnato. Input file nativo con etichetta/aiuto collegati, anteprima del logo salvato e azioni esplicite Carica/Sostituisci/Rimuovi. Nel contesto evento e nei titoli delle società l’immagine conserva le proporzioni con object-fit: contain (96 × 64 px); anteprima 180 × 100 px. Testo alternativo con il nome evento. Il logo è servito attraverso una rotta autenticata.


Invio Enhance verificato e integrato: canale predefinito `sendmail` del sito (`/usr/sbin/sendmail`), mittente in `SMTP_FROM`, PDF MIME conservati. `MAIL_TRANSPORT=smtp` seleziona il canale esterno. Le diciture dell’interfaccia descrivono la presa in carico da parte del servizio email e gli errori del canale selezionato, incluso stderr e codice di uscita per sendmail. Eliminati gli script di prova temporanei.
