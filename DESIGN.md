---
name: PastiGare
description: Interfaccia operativa semplice per prenotazioni, pagamenti e ritiri pasti.
colors:
  ink: "#382e29"
  muted: "#716259"
  line: "#e6ddd4"
  paper: "#fff"
  surface: "#faf8f3"
  header: "#fff"
  brand-yellow: "#efd86b"
  heading: "#483326"
  accent: "#974e30"
  accent-hover: "#783c25"
  secondary-border: "#cfc0b3"
  secondary-hover: "#faf3df"
  danger: "#a62d38"
  danger-hover: "#82232c"
  field-border: "#bdae9e"
  field-hover: "#a36b45"
  focus: "#c08423"
  status-bg: "#eaf0f3"
  status-text: "#3e5664"
  paid-bg: "#e0f1e9"
  paid-text: "#196443"
  submitted-bg: "#fff0cd"
  submitted-text: "#795300"
  cancelled-bg: "#f9e5e7"
  cancelled-text: "#922d39"
  toolbar: "#f6eedb"
typography:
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
---

# Design System: PastiGare

## Overview

**Creative North Star: "Interfaccia operativa"**

Un'interfaccia semplice e ordinata per compilare prenotazioni e gestire pasti al banco. Il logo my food fornito dal cliente identifica il prodotto nella testata bianca; bordo giallo, superfici neutre calde e accenti terracotta rendono riconoscibili dati e azioni. Il brief privilegia chiarezza e controlli familiari, senza decorazioni promozionali.

Questa documentazione descrive `src/app/globals.css`, i componenti applicativi e il risultato visibile nelle schermate desktop e mobile. Gerarchia testuale, gruppi di campi e separatori sottili guidano il lavoro. Gli stati sono espressi con parole; il colore li accompagna.

## Colors

### Primary

Il terracotta `accent` identifica pulsanti principali, collegamenti, checkbox e navigazione attiva. Il suo tono più scuro segnala il passaggio del puntatore. Le azioni secondarie sono bianche con testo scuro e bordo neutro.

### Secondary

Il giallo `brand-yellow` richiama il logo e segna il bordo inferiore della testata. Rimane un accento di marca discreto; le azioni principali usano il terracotta.

### Neutral

La testata bianca contiene il logo e identità in testo scuro. Testo e titoli bruni si appoggiano su pannelli bianchi e un fondo avorio molto chiaro. Bordi neutri caldi separano i gruppi; fasce crema distinguono strumenti e riepiloghi economici. Alcuni dettagli secondari conservano i colori funzionali preesistenti.

I badge usano fondi tenui e testo esplicito: verde per pagato, ambra per inviato, rosso per annullato. Avvisi gialli ed errori rossi rimangono vicini all'operazione. Il focus globale è ambrato.

## Typography

Noto Sans, distribuito localmente tramite `@fontsource/noto-sans`, con fallback sans-serif. I pesi disponibili sono ordinario (400), semibold (600) e bold (700). La stessa famiglia copre testo, campi, pulsanti e titoli; non serve un font remoto.

La gerarchia usa i ruoli definiti nel frontmatter. Sul telefono il titolo di pagina scende a (25px) e il titolo di sezione principale a (18px). Etichette semibold e aiuti ordinari restano distinti; paragrafi limitati a (75ch). I codici dei tagliandi sono monospaziati, con dimensione mobile (22px); importi e riepiloghi usano cifre tabulari.

## Layout

Contenuto centrato entro (1256px), inclusi margini interni desktop (36px 28px 70px), per un'area utile massima di (1200px). Testata alta (80px), navigazione bianca alta (58px), allineate al contenuto. La navigazione scorre orizzontalmente quando necessario.

Le griglie generiche adattano le colonne allo spazio disponibile. L'editor menu dispone le portate in due colonne; le scelte della prenotazione hanno quattro colonne, poi due fino al breakpoint intermedio (950px). A quella larghezza le azioni di riga passano sotto i campi.

Al breakpoint mobile (650px) griglie, portate e scelte pasto diventano una sola colonna a tutta larghezza. Il contenuto usa margini interni (26px 16px 50px), la testata ha altezza automatica, minimo (80px), e dispone i controlli su più righe quando necessario; la navigazione misura (52px). I pannelli riducono il padding al token `mobile-panel`; filtri e pulsanti principali delle barre occupano tutta la larghezza. Le tabelle predisposte per telefono diventano gruppi verticali con etichette dove definite; le altre restano scorrevoli nel contenitore.

La barra «Salva bozza», totale e avviso di modifiche non salvate rimane nel normale flusso della pagina. L'invio della prenotazione è un'azione separata, accompagnata da spiegazione e conferma.

## Elevation & Depth

Superfici piatte, senza ombre. Bordi e fondi distinguono testata, strumenti, tabelle e pannelli. Hover e focus sono immediati: non sono previste animazioni decorative o gradienti.

## Shapes

Angoli moderatamente arrotondati, secondo i ruoli nel frontmatter: campi più compatti dei pannelli, pulsanti intermedi e badge discreti. Le tabelle mantengono separatori rettilinei; i tagliandi e le azioni di aggiunta opzione usano bordi tratteggiati. Il logo originale `public/my-food-logo.png` è il segno di marca; viene contenuto senza deformazioni in un riquadro (128px × 64px) nella testata, (104px × 52px) su telefono e (240px × 120px) nella schermata di accesso.

## Components

- **Pulsanti:** primari terracotta, secondari bianchi e azioni di riga testuali. Altezza minima (44px), salvo l'uscita compatta in testata (36px). Hover con cambio di fondo; disabilitazione con opacità (0.5) e cursore non disponibile.
- **Campi:** input, select e textarea nativi, etichetta visibile, bordo semplice e altezza minima (44px). Checkbox (20px); textarea ridimensionabile verticalmente. Focus globale con contorno (3px) distanziato di (3px).
- **Navigazione:** collegamenti semibold con indicatore inferiore terracotta sulla pagina corrente. Le sottosezioni usano la stessa grammatica con tab testuali. Admin e gestori condividono «Ordini e pagamenti», «Cucina», «Ritiro pasti» e «Impostazioni»; «Gestori» compare soltanto per l’admin. Il dettaglio dell’ordine mantiene attiva «Ordini e pagamenti». La testata esplicita il ruolo «Admin», «Gestore» o «Società»; per le società contiene il collegamento «Dati società».
- **Evento:** il collegamento «Modifica evento» è sempre visibile accanto al nome e apre direttamente i campi. Il selettore nativo «Evento» e l’azione «Apri evento» usano la barra strumenti esistente; selezione e titolo restano coerenti al cambio di evento. «Nuovo evento» e il campo obbligatorio «Gestore assegnato» compaiono soltanto per l’admin, che può intervenire su tutti gli eventi. Il gestore vede i soli eventi assegnati e il proprio nome come testo di aiuto; in assenza di assegnazioni compare un messaggio esplicito. Nuovi eventi pubblicati subito, società selezionate con checkbox, un solo termine «Scadenza prenotazioni». Lo stato spiega esplicitamente se il menu manca, l’evento è disabilitato o il termine è trascorso.
- **Menu:** selezione evento e sezioni espandibili per giornata; campi guidati per Primo, Secondo, Contorno e Dolce. Ogni portata raggruppa nomi dei piatti, rimozione e aggiunta opzione; niente numeri decorativi.
- **Società e password:** campo con etichetta, aiuto breve e pulsante testuale «Mostra»/«Nascondi» a fianco. La modifica delle credenziali si apre nei dettagli della società. Admin e gestori creano le società da «Società e accessi»; per gli accessi condivisi che il gestore non può modificare, la riga mostra «Accesso gestito dall’admin». La pagina «Gestori» dell’admin riusa pannelli espandibili, campi nativi e tabella adattiva: «Aggiungi gestore» raggruppa nome, email e password, mentre ogni riga mostra accesso attivo/disattivato, eventi assegnati con collegamenti, reimpostazione password e disattivazione/riattivazione. Sul telefono le righe diventano gruppi verticali secondo il comportamento delle tabelle esistenti.
- **Prenotazione:** una riga per partecipante con nome facoltativo, presenza, scelte per portata e duplicazione/rimozione. Azioni e selettori restano leggibili in colonna su telefono.
- **Note alimentari:** textarea con etichetta per atleta e giornata, estesa a tutte le colonne delle scelte pasto. Il campo ammette (500 caratteri) ed è ridimensionabile verticalmente. Le note mostrate mantengono gli a capo e spezzano parole lunghe; la duplicazione delle scelte lascia le note vuote.
- **Iscrizione:** pagina /register nello stesso contenitore di accesso, logo fornito, email e password come unici campi. Aiuto sulla password collegato con aria-describedby e link per chi ha già un account.
- **Profilo società:** tre campi in griglia adattiva: nome società, nome referente e telefono. Azione «Salva dati e continua»; il titolo distingue primo completamento e aggiornamento. I dati fiscali non compaiono nel profilo.
- **Fatturazione:** blocco finale «Pagamento e fatturazione» nell’editor dell’ordine. Checkbox «Richiedo la fattura per questo ordine» a 24px dal metodo di pagamento, con campi fiscali a comparsa e istruzione SDI oppure PEC. I dati salvati sono consultabili nei dettagli dell’ordine.
- **Pagamento:** selettore nativo «Come vuoi pagare?» dopo i partecipanti e prima del salvataggio; opzioni Bonifico, POS in sede e Contanti in sede. La scelta mantiene la stessa gerarchia visiva degli altri campi.
- **Incassi:** nel dettaglio dell’ordine inviato, admin e gestori trovano il pannello «Pagamento ricevuto», con società, codice ordine, numero pasti e importo prima dei campi. Data pagamento obbligatoria, riferimento e note facoltativi riusano la griglia a tre colonne e il suo adattamento a due e una colonna. Il pulsante primario «Segna pagamento ricevuto» richiede conferma del saldo con importo e società espliciti. Il pannello «Pagamento in sede» mantiene separata l’autorizzazione dei tagliandi dall’incasso; l’avviso «Da saldare in sede» indica importo e metodo finché il pagamento non viene confermato.
- **Riepiloghi e stati:** fasce compatte con importi, badge testuali e messaggi vicini all'operazione. Gli esiti dei form sono annunciati tramite regioni di stato.
- **Stampa:** testata, navigazione e pulsanti nascosti; fondo bianco e tagliandi mantenuti interi. Il codice rimane leggibile come testo.

## Do's and Don'ts

- **Do:** mantenere etichette italiane dirette, focus evidente, controlli nativi e dati facilmente scansionabili.
- **Do:** riusare Noto Sans locale, palette e spaziature esistenti; mantenere le scelte pasto a tutta larghezza su telefono.
- **Do:** lasciare salvataggio e totale nel flusso della pagina.
- **Don't:** introdurre illustrazioni, slogan, gradienti o animazioni decorative.
- **Don't:** comunicare stato o errore con il solo colore, né sovrapporre azioni ai campi della prenotazione.

## Allineamento dei moduli e adattamento delle pagine

Le griglie dei campi hanno due colonne per le coppie di dati e tre colonne esplicite (`grid-three`) per profilo, giornata/prezzo, pagamento e fatturazione. Le griglie a tre colonne diventano due sotto 950px e una sotto 650px. Le righe di etichetta e controllo sono condivise con CSS subgrid: le etichette su più righe non spostano i campi vicini. Input e select mantengono altezza di 44px; il testo di aiuto della password vive sotto il controllo. Lo spazio finale dei gruppi segue il passo da 20px.

I filtri usano tre colonne e un’azione su desktop, due colonne su tablet e una su telefono. Le scelte pasto condividono le righe delle etichette. Nei menu, una colonna da 80px riserva lo spazio per Rimuovi su desktop, così tutti i campi hanno la stessa larghezza; su mobile l’azione segue il campo a tutta larghezza. I pulsanti Aggiungi alternativa sono allineati al fondo delle sezioni affiancate.

Le tabelle allineano il contenuto in alto anche quando si aprono dettagli o moduli. Il gruppo `header-actions` tiene insieme Dati società e Esci; sul telefono appare su una seconda riga allineata a destra. Titoli e azioni di sezione possono andare a capo senza sovrapporsi.
