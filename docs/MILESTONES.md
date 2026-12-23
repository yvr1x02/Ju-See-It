# MILESTONES — Ju saw it? v1

Si lavora su **una milestone alla volta**: quella segnata come attiva. Ogni milestone termina con qualcosa che funziona e si può provare online.

**Regola per ogni milestone:** ogni nuova pagina entra nel controllo di accessibilità (axe, WCAG 2.2 AA) nello stesso commit che la aggiunge, in italiano e in polacco.

**Milestone attiva:** M10 (scadenze e novità sulle piattaforme, in revisione nella pull request; M9 liste condivise unita il 2026-12-15; v1 con M0–M8 chiusa il 2026-12-14, M0 resta aperta solo per il logo TMDB)

## M0 — Fondamenta (lavoro fatto il 2026-12-11; chiusura dopo la pubblicazione su Vercel)

- Progetto Next.js 16 con TypeScript, Tailwind CSS v4 e lint ([ADR-0001](adr/0001-stack.md)).
- Vitest e Playwright con axe, con un test di esempio ciascuno.
- Schema OpenAPI di TMDB nel repository e tipi generati; client TMDB minimo sul server.
- Lingue: struttura `/[lang]/`, selettore, file di traduzione nelle quattro lingue ([ADR-0004](adr/0004-lingue-e-paesi.md)).
- **Direzione visiva** in `docs/DESIGN.md`: palette, font, aspetto di una card. Approvata prima di scrivere i componenti.
- Layout di base con le attribuzioni TMDB e JustWatch.
- Scelta del meccanismo di cache sulla versione di Next.js installata ([ADR-0003](adr/0003-dati-cache-limiti.md)).
- Finto TMDB locale per i test end-to-end.
- Pubblicazione su Vercel; comandi nel `CLAUDE.md`.

Esito del 2026-12-11:

- Fatto: progetto, lint, tipi da `schema/tmdb-api.json`, client TMDB con cache, quattro lingue con il selettore e la prima visita nella lingua del browser, palette e caratteri di DESIGN, header, footer con le attribuzioni, pagina 404 per lingua, Home di prova con i generi di TMDB nella lingua scelta. 11 test unitari e 17 end-to-end (axe a 1280 e 320px in italiano e polacco) passano.
- **Aperti:** pubblicazione su Vercel, da collegare dall'utente con `TMDB_API_READ_TOKEN` tra le variabili; il **logo TMDB** approvato nel footer (oggi c'è il nome con il link, perché il logo va preso dalla pagina ufficiale di TMDB e messo nel repository come file dell'app, da verificare che sia ammesso).

## M1 — Ricerca, Dettaglio, Dove vederlo, Persone

- Ricerca di film e persone, pagina e ricerca rapida ⌘K.
- Dettaglio del film con **Dove vederlo** e le attribuzioni.
- Pagina della persona con la filmografia come regista e come attore.
- Filtri della Ricerca: regista, attore, genere, decennio, piattaforma (con regista + attore insieme).
- Le mie piattaforme, nelle preferenze (il paese è sempre l'Italia, deciso il 2026-12-12).

Esito del 2026-12-11:

- Fatto: client TMDB con gli errori tipizzati (404, 429 con `Retry-After`, altri); ricerca rapida (⌘K / Ctrl+K, frecce e Invio, risultati mentre si scrive) e pagina Ricerca per titolo o con i filtri regista, attore, genere, decennio e piattaforme in abbonamento; scheda del film con dati, regia, cast, trailer, uscite nel paese, film simili e **Dove vederlo** (abbonamento, gratis, noleggio, acquisto; le piattaforme dell'utente per prime, in pistacchio; link alla pagina di TMDB e attribuzione JustWatch); pagina della persona con la filmografia da regista o da attore, ordinata per anno o voto, con il filtro "solo sulle mie piattaforme"; preferenze con il paese e le piattaforme, in cookie `HttpOnly`. Trama e biografia in inglese quando manca la traduzione, segnate con `lang="en"`.
- Test: 52 unitari (compresa la sintassi ICU dei testi nelle quattro lingue) e 70 end-to-end sul finto TMDB, con axe a 1280 e 320 px su tutte le pagine in italiano e polacco, anche con il menu delle lingue e la ricerca rapida aperti.
- Fuori ambito, annotato: il paese selezionabile era implementato come proposta; il 2026-12-12 è stato tolto (solo Italia, in M4); i loghi delle piattaforme arrivano da TMDB (nei test non ci sono e si vede l'iniziale); il filtro "solo sulle mie piattaforme" della persona controlla i primi 20 film per non moltiplicare le richieste.

## M2 — Login e La mia lista

- Il nome dell'account TMDB nel saluto della Home ("Buonasera, Julia").
- Login TMDB e verifiche di [ADR-0002](adr/0002-lista-su-tmdb.md).
- La mia lista: Da vedere, Visti, Preferiti; voto, filtri per voto e per piattaforma.
- Modalità demo.

Esito del 2026-12-11:

- Fatto: login con TMDB (sessione v3, [ADR-0002](adr/0002-lista-su-tmdb.md)), "Accedi con TMDB" ed "Esci" nell'header, il nome dell'account nel saluto ("Buonasera, Julia") senza rendere dinamica la Home (lo chiede il browser a `/api/account`); La mia lista con Da vedere, Visti, Preferiti, filtro per voto (`?rating=8`), pagine, "Togli" con focus sul titolo e annuncio; sulla scheda del film i pulsanti Da vedere e Preferito (`aria-pressed`) e il voto da 0,5 a 10, che toglie il film da Da vedere; modalità demo con una lista pubblica. Il finto TMDB ha la pagina di approvazione e un account per ogni login.
- **Aperto:** scegliere la lista pubblica per la demo e metterne l'id in `TMDB_DEMO_LIST_ID` su Vercel.
- Fuori ambito, annotato: il segno "visto / in watchlist" sulle card di Ricerca e Persone (servirebbe una richiesta per film o le liste intere); TMDB v3 non dà le date di aggiunta.

## M3 — Home e telefono

- Ora al cinema, di tendenza, in uscita questa settimana, "Dalla tua watchlist, ora sulle tue piattaforme".

Esito del 2026-12-12:

- Fatto: Home con il saluto, il film in evidenza al cinema, "Dalla tua watchlist, ora sulle tue piattaforme" (con login e piattaforme: i primi 20 film della watchlist, al massimo 6 proposte), Ora al cinema, Di tendenza, In uscita questa settimana nel paese, generi che portano alla Ricerca. Ogni riga gestisce da sola i problemi di TMDB.
- Telefono (richiesta del 2026-12-12): header su una riga, barra di navigazione in basso, righe che scorrono di lato, scheda del film più compatta, "Film simili" in riga. axe anche a 390 px.
- Fuori ambito, annotato: "Cosa guardo stasera?" resta per M4.

## M4 — Cosa guardo stasera?

- Il suggerimento per tempo disponibile, come nella SPEC.
- **A caso per generi scelti** (richiesta del 2026-12-12).
- **Stessa premessa:** film legati dallo stesso espediente narrativo o tropo, anche di generi diversi, dalle parole chiave di TMDB (richiesta del 2026-12-12, SPEC sezione 10).

Esito del 2026-12-12:

- Fatto: pagina `/tonight` con il tempo (1 ora e mezza, 2 ore, 2 ore e mezza, serata intera), i generi (uno basta), "Solo sulle mie piattaforme" attivo di default se ne hai scelte; fino a 3 proposte con il motivo (sulle tue piattaforme, gratis o a noleggio, tra le prime in watchlist), "Altre proposte" e "Ricomincia dalle prime"; senza niente di adatto, il link alla durata successiva. **Un film a caso** tra i film adatti della lista, o tra 20 film noti di TMDB se la lista non ne ha; l'estrazione sta nell'indirizzo (`seed`), quindi un link mostra sempre lo stesso film, e "Un altro" ne estrae un altro. Senza login usa la lista demo. Voce "Stasera" nella navigazione e pulsante nella Home.
- **Stessa premessa** sulla scheda del film: fino a 3 parole chiave che descrivono la storia (scartate fonti, fatti di produzione, decenni, luoghi), poi i film più votati con quelle parole, prima quelli di un altro genere; ogni film dice il legame. Arriva dopo il resto della pagina (streaming) e sparisce se TMDB non risponde.
- Costo (ADR-0003): "Stasera" legge i primi 40 film della watchlist con 2 richieste ciascuno (dettaglio 7 giorni, piattaforme 6 ore), al massimo 80 la prima volta; "Stessa premessa" 4 richieste per film, 7 giorni.
- Fuori ambito, annotato: le parole chiave di TMDB sono in inglese e non sempre descrivono la premessa; l'elenco di quelle da scartare andrà rivisto con i dati veri.
- Rivisto il 2026-12-12 dopo la prova dell'utente: "Stessa premessa" dava film senza legame reale (bastava una parola chiave qualsiasi). Ora pesa le parole chiave per rarità, scarta quelle troppo comuni e chiede due legami o uno raro; la scheda mostra fino a due legami. La Ricerca mostra solo la barra; i filtri sono in un pannello che si apre. Stesso principio per "Stasera": generi in un pannello, pulsanti sempre in vista su telefono, l'invio e "Un altro" portano ai risultati.
- Altre richieste del 2026-12-12 sera: ricerca con i risultati mentre scrivi; film a caso da lista e TMDB insieme, su 5 pagine e senza ripetere il precedente; "Nuovi in streaming in Italia" al posto di "In uscita questa settimana" (le uscite della settimana passano a M5); "Ora al cinema" verificato sulle date italiane, con la data; link agli orari dei cinema sulla scheda.
- Sera del 2026-12-12: l'app si chiama "Ju saw it?" e diventa mobile first (header solo con nome e ricerca, lingua e accesso in Preferenze, riga "dove vederlo" sotto il titolo del film, introduzioni nascoste su telefono). Logo rimandato.
- 2026-12-13: "Stessa premessa" tolta su richiesta dell'utente (i legami delle parole chiave non tornavano sui dati veri).
- Decisione del 2026-12-12 (ADR-0004): il paese è sempre l'Italia, in tutte le lingue. Tolta la scelta del paese dalle preferenze; un vecchio cookie `region` viene ignorato.

## M5 — Uscite

- Uscite al cinema e in digitale, settimana per settimana, fino a 12 settimane avanti.

Esito del 2026-12-13:

- Pagina `/[lang]/releases`: tutta la settimana in una vista, un giorno sotto l'altro con i suoi film in una riga che scorre di lato ("Oggi" segnato, i giorni vuoti in una riga breve), frecce per le settimane (dalla corrente a 12 avanti; una data fuori intervallo torna a questa settimana), settimana nell'indirizzo, etichetta "Al cinema" o "In digitale" su ogni film, filtro "Solo la mia watchlist" con il login.
- Logica delle settimane e delle uscite in `src/lib/releases.ts`, con i test.
- Richieste a TMDB: 2 pagine di discover per settimana (tipi 2, 3 e 4, date in Italia) più le date di uscita di ogni film (fino a 40), tutte nella cache condivisa per 6 ore e uguali a quelle della scheda del film. Con il login, 1 o 2 pagine della watchlist (non condivise).
- Navigazione: "Uscite" nell'header da schermi larghi (`lg`); su telefono e tablet la barra in basso resta con 4 voci e la Home ha il link "Calendario delle uscite".
- Tolta "Stessa premessa" (richiesta del 2026-12-13).

## M6 — Statistiche

- Con la misura delle richieste per i dettagli dei film visti.

Esito del 2026-12-13:

- Pagina `/[lang]/stats`, solo con il login: film visti, tempo totale, voto medio, da vedere, preferiti; voti da 1 a 10 (ogni riga apre "Visti" filtrata su quel voto e ha il numero in testo, per cui la tabella alternativa non serve); 10 generi (link alla Ricerca); decenni; 5 registi e 5 attori (i primi 10 del cast di ogni film); la watchlist per piattaforma in abbonamento in Italia. Logica pura in `src/lib/stats.ts`, con i test.
- **Richieste:** le pagine dei Visti e della watchlist (fino a 25 ciascuna, come il filtro per voto), la prima dei preferiti; poi una richiesta per film visto (dettagli e cast insieme, `append_to_response=credits`, cache condivisa 7 giorni) e una per film della watchlist (piattaforme, 6 ore, la stessa della scheda), 10 alla volta. Con 300 visti e 100 da vedere: circa 400 richieste la prima volta, a 10 in parallelo pochi secondi; dopo, quasi tutto dalla cache. Non misurato sui dati veri (nessun token qui).
- Avanzamento: la pagina compare subito con "Sto contando i tuoi film" e i numeri arrivano in streaming (Suspense). Una barra con la percentuale vera richiederebbe una API in più: annotata per M8 se servisse.
- Navigazione: "Statistiche" nell'header da schermi larghi; su telefono il pulsante "Le tue statistiche" in La mia lista.

## M7 — Passata di stile

Esito del 2026-12-13:

- Screenshot di tutte le pagine a 390 e 1280 px, confrontati con `docs/DESIGN.md`.
- Pulsanti e pillole comuni (`btn`, `btn-primary`, `btn-accent`, `btn-outline`, `chip`) al posto delle classi ripetute; regole nella sezione "Componenti" di DESIGN.
- Stato "scelto" uguale ovunque (fondo prugna): schede della lista e della persona (prima bianche), tempo, generi e fonte di Stasera, filtri della Ricerca, Uscite. Le piattaforme in Preferenze restano pistacchio, perché sono "tue".
- Date d'uscita della scheda come righe con l'icona, non pillole; azioni della Home una sotto l'altra su telefono; barre delle Statistiche in fucsia e pistacchio solo per le tue piattaforme; badge "Oggi" con `on-accent`.

## M8 — Rifinitura

- Accessibilità, telefono, stati vuoti e di errore, documentazione, prova in produzione, README con gli screenshot.

Esito del 2026-12-14:

- **Meno scritte** (richiesta dell'utente: l'app è un suo promemoria): tolto il footer; avviso TMDB e credito JustWatch solo nella sezione "Crediti" delle Preferenze; tolte la riga JustWatch e "aggiornati ogni qualche ora" dal riquadro Dove vederlo, quella delle Statistiche e la nota sul cookie delle Preferenze.

- **Errori e attese:** la pagina d'errore offre "Riprova" e "Torna alla Home"; la pagina non trovata porta alla Ricerca o alla Home; niente `loading.tsx` generale: farebbe partire la pagina prima di sapere se il film esiste, e un film inesistente risponderebbe 200 invece di 404 (le Statistiche hanno la loro attesa); `global-error.tsx` per quando non si carica neanche il layout.
- **README** con cosa fa l'app e gli screenshot (telefono e desktop, dati dei test) in `docs/screenshots/`.
- **Aperti:** il logo TMDB nei Crediti, se lo si vuole (serve il file ufficiale da themoviedb.org, non raggiungibile da qui); la prova in produzione con il token vero, sull'anteprima di Vercel.

## M9 — Liste condivise

- Una lista "Da vedere" da riempire in due, ognuno con il suo account TMDB, con un link d'invito (richiesta del 2026-12-15). Database che non va in pausa: Neon, scelto dall'utente ([ADR-0005](adr/0005-liste-condivise.md)).

Esito del 2026-12-15:

- In La mia lista la scheda **Condivise** (`/[lang]/lists/shared`): le liste condivise con quanti film e con chi, e il modulo per crearne una. La pagina della lista mostra i film (20 per pagina) con "Aggiunto da", chi c'è, il riquadro **Invita** (link da copiare o inviare, "Nuovo link" che spegne il vecchio) ed "Esci dalla lista".
- L'invito (`/[lang]/join/{codice}`) mostra nome e persone della lista, poi "Accedi con TMDB per entrare" o "Entra nella lista"; chi c'è già va dritto alla lista.
- Sulla scheda del film, sotto "Le tue liste", la sezione **Liste condivise** con un pulsante per lista, come le liste TMDB.
- Test: le query su PGlite (unitari) e, end-to-end, due account (Julia e Marco) che riempiono la stessa lista, il link rinnovato, chi non è nella lista (404), axe a 1280 e 390 px in italiano e polacco.
- **Aperto (utente):** collegare Neon al progetto Vercel (Storage → Neon), che imposta `DATABASE_URL`. Senza, la sezione non compare.

## M10 — Scade e Nuovo sulle tue piattaforme

- In Home, solo quando ce ne sono, i film delle tue liste che stanno per lasciare una delle tue piattaforme e quelli appena arrivati (richiesta del 2026-12-15). Date da Streaming Availability ([ADR-0006](adr/0006-date-piattaforme.md)).

Esito del 2026-12-15:

- Film che **scadono** ("Scade il 20 dic", o "a breve" senza data) e **nuovi** ("Nuovo dal 12 dic") sulle tue piattaforme dopo il film in evidenza, con login e piattaforme scelte. Watchlist (prima pagina) e liste condivise, al massimo 30 film, una richiesta per film al giorno.
- Test: logica in `src/lib/platform-dates.test.ts`; end-to-end sul finto Streaming Availability, con axe a 390, 1280 e 320 px in italiano e polacco.
- **Home riorganizzata** (richiesta del 2026-12-15: "molte cose tutte simili"): da otto sezioni a sei. Le tre righe personali diventano un elenco compatto **Sulle tue piattaforme** (locandina piccola, etichetta "Scade il…" o "Nuovo dal…", piattaforma); le sezioni pubbliche hanno ognuna una forma: **Ora al cinema** con il film in evidenza e gli altri come locandine, **Di tendenza** come classifica numerata, **Nuovi in streaming** come locandine. Una prima prova con le schede a capsule ("Da scoprire") è stata scartata dall'utente: poco intuitiva. Ritocchi dell'utente: in cima **Scadenze e novità** (solo se ci sono), poi cinema, tendenza e streaming, poi **Sulle tue piattaforme** con gli altri film disponibili; al cinema locandine con il titolo, non le immagini larghe senza titolo.
- **Aperto (utente):** creare la chiave gratuita e metterla su Vercel come `STREAMING_AVAILABILITY_API_KEY`. Senza, le righe non compaiono.

## Benvenuto

- Richiesta del 2026-12-16: una splash all'apertura e, solo la prima volta, un giglio in 3D per Julia.
- **Splash:** il logo su fondo scuro per circa un secondo solo all'avvio dell'app; non torna cambiando pagina, ricaricando o aprendo un'altra scheda (cookie di sessione `splashed`, che dura finché il browser o l'app restano aperti).
- **Giglio:** dopo la splash, alla prima apertura su un dispositivo, un giglio stargazer fatto in codice con three.js (nessun file di modelli o immagini: venature, macchie e rilievo disegnati in una texture, luce d'ambiente morbida e ombre, per non sembrare di plastica) che sboccia e ruota piano, con la sola scritta "gnam gnam" (scelta dell'utente). Si chiude con la X, con Esc o toccando lo schermo. Il cookie `welcomed` evita che torni. Con il movimento ridotto è fermo e già aperto; senza WebGL resta la scritta.

## Novità nelle liste condivise

- Richiesta del 2026-12-16: sapere quando l'altra persona aggiunge un film alla lista condivisa.
- **Pallino** sull'icona di La mia lista (barra in basso e intestazione), sulla scheda Condivise e, con "2 nuovi", sulla lista: i film che gli altri hanno aggiunto dopo l'ultima volta che l'hai aperta (colonna `seen_at` di `shared_list_members`). Chiesto all'apertura dell'app e, al massimo ogni 5 minuti, quando torna in primo piano: niente polling. Aprire la lista lo spegne (`POST /api/shared/{id}/seen` dalla pagina, così un prefetch non conta come visita).
- **Targhetta "Aggiunto di recente"** sulla locandina dei film aggiunti dagli altri dopo la visita precedente o negli ultimi 7 giorni (`isRecentlyAdded` in `src/lib/shared-lists.ts`): ricaricando la pagina resta. I film che aggiungi tu non la hanno mai.
- Test: le query su PGlite, la regola dei 7 giorni, e end-to-end Julia che vede il pallino dopo i film di Marco e lo perde aprendo la lista.

## Tieni premuto per aggiungere

- Richiesta del 2026-12-16: dalle locandine segnare un film visto (con il voto) o da vedere senza aprirne la pagina.
- **Tocco prolungato** (circa mezzo secondo) su una locandina o una riga di film, ovunque nell'app: si apre dal basso un riquadro con locandina, titolo e anno, gli stessi controlli della scheda del film ("Da vedere", "Preferito", il menu ★ che salva subito il voto) e "Apri la scheda del film". Senza login, l'invito ad accedere. Chiudendo, la pagina dietro si aggiorna se qualcosa è cambiato (in La mia lista il film votato sparisce da Da vedere).
- Solo al tocco: con il mouse il tasto destro resta quello del browser (apri in una nuova scheda); da tastiera tutte le azioni sono nella scheda del film. Su Android il riquadro prende il posto del menu del collegamento; su iPhone quello dell'anteprima.
- Test: `e2e/quick-actions.spec.ts` (tocco prolungato vero con gli eventi touch di Chromium, axe sul riquadro aperto).

## Riprendi da dove eri

- Richiesta del 2026-12-16: riaprendo l'app tornare alla pagina e al punto della lista dove si era.
- La pagina aperta (indirizzo con lingua, pagina e filtri) e quanto è scorsa stanno nel cookie `resume` (30 giorni), scritto dal browser a ogni cambio pagina, quando lo scorrimento si ferma e quando l'app va in secondo piano (`resume-position.tsx`). Solo indirizzo e posizione, nessun dato dei film (ADR-0002).
- All'avvio (nessun cookie di sessione `splashed`, come la splash) il proxy porta l'indirizzo iniziale ("/" o "/it") alla pagina salvata; poi la pagina torna al punto, appena è abbastanza lunga (al massimo 5 secondi; un tocco o la rotella hanno la precedenza). Un link a un film apre quel film; durante la sessione Home resta Home. Il cookie si accetta solo se è una pagina dell'app (`src/lib/resume.ts`): mai un altro sito.
- Test: `src/lib/resume.test.ts` e `e2e/resume.spec.ts`.
- **Ancora meno scritte** (stessa richiesta: "noiose, l'app la usiamo in due"): tolte le frasi introduttive delle pagine (Home, Stasera, Uscite, Statistiche, Liste, Condivise, Preferenze) e le note di spiegazione: limite di TMDB nelle Uscite, orari dei cinema, trama o biografia in inglese, generi di Stasera, piattaforme e film senza durata nelle Statistiche, filtri limitati ai primi film, aiuto dell'invito. Restano errori, stati vuoti, inviti ad accedere e i Crediti.

## Data del visto

- Richiesta del 2026-12-16: preparare il Wrapped del 2027, che ha bisogno di sapere quando è stato visto ogni film (TMDB tiene il voto, non il giorno).
- Al primo voto di un film l'app salva in Neon l'account, il film e il momento ([ADR-0007](adr/0007-date-dei-visti.md)); cambiare il voto non sposta la data, toglierlo la cancella. Nessun cambiamento visibile: il voto funziona come prima anche senza database.
- Test: la regola in `src/lib/watch-dates.test.ts`, le query su PGlite in `src/lib/db/watch-dates.test.ts`.

## Stasera insieme

- Richiesta del 2026-12-16: un "Cosa guardo stasera?" per la serata in due.
- **"Stasera insieme"** tra le scelte di Stasera, solo per chi è in una lista condivisa: le proposte e "Un film a caso" pescano solo dalla lista condivisa (con più liste, un menu sceglie quale), mai da TMDB. Tempo massimo e generi valgono come sempre.
- **Piattaforme in comune:** "Solo sulle piattaforme in comune: Disney Plus" tiene quelle che hanno tutti. Per saperlo, le piattaforme di ognuno (solo gli id) stanno anche nel database ([ADR-0008](adr/0008-piattaforme-in-comune.md)), copiate dal cookie quando si salvano le Preferenze o si apre Stasera. Chi non ne ha ancora scelte non conta e la pagina lo dice; se non ce ne sono in comune, lo dice e il filtro sparisce.
- Test: `commonPlatforms` in `src/lib/tonight.test.ts`, le query su PGlite in `src/lib/db/platforms.test.ts`, e end-to-end Julia e Marco in `e2e/tonight-together.spec.ts`.

## Notifiche

- Richiesta del 2026-12-23: una notifica vera per Julia a Natale, con il pallino sull'icona ([ADR-0009](adr/0009-notifiche.md)).
- **"Vuoi le notifiche?"** nella Home dell'app installata, a chi è collegato, finché non si risponde; poi in Preferenze → Notifiche. Accettando arriva subito una notifica di conferma.
- **Natale:** il 24 dicembre tra le 9:00 e le 9:59 "C'è una sorpresa per te 🌸", con il numero 1 sull'icona. Toccandola si apre l'app con il giglio di Natale, anche se era già stato visto. Aprendo l'app il numero sparisce.
- Test: indirizzi e orari in `src/lib/push.test.ts`, invio e database su PGlite in `src/lib/db/push.test.ts`, domanda, Preferenze e service worker in `e2e/push.spec.ts`. La consegna di Apple si prova solo su un iPhone vero.

## Dopo la v1

- Serie TV.
- Wrapped annuale.
