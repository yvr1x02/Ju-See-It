# SPEC — Ju saw it? v1

**Stato:** approvata il 2026-12-11; il 2026-12-12 deciso il paese fisso (solo Italia)

## Obiettivo

Un client non ufficiale e complementare di TMDB per seguire i propri film e sapere **dove vederli** in Italia. È la versione per i film di [Anime Tracker](https://github.com/yvr1x02/anime-tracker), con lo stesso approccio: progetto-esercizio per il portfolio, dove conta la qualità dell'esecuzione (codice, interfaccia, accessibilità, documentazione), non il numero di funzioni. Interfaccia in italiano, inglese, polacco e spagnolo.

## Ambito della v1

- **Solo film.** Le serie TV sono rimandate a una versione successiva.
- **Quattro lingue** (decisione del 2026-12-11): italiano (lingua di partenza), inglese, polacco, spagnolo. Un selettore nell'header; la lingua sta nell'indirizzo (`/it/...`, `/en/...`, `/pl/...`, `/es/...`) e la prima volta si propone quella del browser. Titoli e trame arrivano da TMDB nella lingua scelta (`language=it-IT`, `en-US`, `pl-PL`, `es-ES`), con l'inglese come ripiego quando manca la traduzione.
- **Paese** (deciso il 2026-12-12): uscite, classificazioni e piattaforme sono sempre quelle dell'**Italia** (`region=IT`, `watch_region=IT`), in tutte e quattro le lingue. Il paese non si sceglie: le preferenze hanno solo "Le mie piattaforme". Il nome del paese si mostra nella lingua dell'interfaccia (Italia, Italy, Włochy, Italia).
- **Mobile first** (richiesta del 2026-12-12): ogni pagina si progetta prima per il telefono. Su telefono l'header ha solo il nome e la ricerca; lingua e accesso a TMDB stanno in Preferenze ("Account e lingua"), la navigazione nella barra in basso. Le introduzioni lunghe si vedono solo da schermi più grandi. Nella scheda del film, sotto il titolo, una riga dice subito dove si vede ("In abbonamento su Netflix, Disney Plus") e porta a "Dove vederlo".
- **Chi interpreta sé stesso** (documentari, show): TMDB scrive "Self", "Himself", "Herself"; l'app mostra "nel ruolo di sé stesso" o "sé stessa" (dal genere della persona su TMDB) nella lingua dell'interfaccia (richiesta del 2026-12-12).
- **Nome** (2026-12-12): "Ju saw it?", prima "Ju see it?". Il logo con richiami a Saw e It è rimandato: l'utente lo riproporrà.
- **Niente film per adulti:** tutte le richieste usano `include_adult=false`; il Dettaglio di un film per adulti risponde con la pagina 404.
- **Login con TMDB, facoltativo.** La lista personale è quella dell'account TMDB dell'utente: l'app la mostra e la modifica, senza database e senza copie ([ADR-0002](adr/0002-lista-su-tmdb.md)).

## La lista personale

### Stati

TMDB non ha stati come AniList: la lista si compone di tre elenchi dell'account.

| Elenco TMDB | Etichetta nell'interfaccia | Note |
|---|---|---|
| Watchlist | Da vedere | |
| Voti (`rated`) | Visto | Un film votato conta come visto |
| Preferiti (`favorite`) | Preferito | Si combina con gli altri due |

- **Segna come visto:** chiede il voto. TMDB non permette "visto senza voto"; se l'utente non vuole votare, il film resta fuori da "Visti" (da verificare in M2 se conviene un voto "senza voto" o una lista TMDB dedicata ai visti).
- **Voto:** da 0,5 a 10 con passi di 0,5, come TMDB.
- Quando un film in watchlist riceve un voto, l'app lo toglie dalla watchlist (con annuncio per i lettori di schermo).
- Niente note e niente data di visione: TMDB non le conserva. Verificato in M2: con la sessione v3 le liste non danno date, solo l'ordine di aggiunta ([ADR-0002](adr/0002-lista-su-tmdb.md)).

### Preferenze locali

- **Le mie piattaforme:** l'utente sceglie le piattaforme che ha (Netflix, Prime Video, Disney+, NOW, Apple TV+, Paramount+, RaiPlay, ...), dall'elenco italiano di TMDB.
- Sono preferenze dell'app, non dati di TMDB: si salvano in un cookie, anche senza login.

## Con e senza login

- **Senza login** Home, Ricerca, Dettaglio, Persone e Uscite funzionano per intero. "Le mie piattaforme" funziona. Il pulsante "+" delle card spiega che serve l'accesso.
- La mia lista, Statistiche e "Cosa guardo stasera?" sono in **modalità demo**: una lista pubblica TMDB dimostrativa, in sola lettura, con l'avviso. È una lista pubblica TMDB scelta con `TMDB_DEMO_LIST_ID` (verificato in M2).
- **Con login** si aggiunge e toglie dalla watchlist e dai preferiti, si vota e si toglie il voto.
- **Login:** autenticazione utente di TMDB gestita dal server Next.js; il token resta in un cookie `__Host-` `HttpOnly`, come in Anime Tracker.

## Schermate

### 1. Home

- **Saluto** (decisione del 2026-12-11, al posto del titolo): "Buongiorno" dalle 5 alle 12, "Buon pomeriggio" dalle 12 alle 18, "Buonasera" dalle 18 alle 5, all'ora del browser, nelle quattro lingue. Con il login, il nome dell'account TMDB: "Buonasera, Julia" (M2).
- **In evidenza:** il film più popolare tra quelli ora al cinema in Italia.
- Le sezioni pubbliche hanno ognuna una forma diversa (richiesta del 2026-12-15: le righe si somigliavano tutte; le schede a capsule non erano intuitive):
  - **Ora al cinema** in Italia, con il film in evidenza in una scheda (immagine larga, locandina e titolo) e gli altri come locandine con il titolo (`/movie/now_playing`, `region=IT`), con ogni film **verificato** sulle sue date di uscita italiane (`/movie/{id}/release_dates`): resta solo se è uscito in sala in Italia (tipo 2 o 3) nelle ultime 8 settimane, e la scheda dice "Al cinema dal …" (richiesta del 2026-12-12).
  - **Di tendenza** questa settimana (`/trending/movie/week`), come classifica: i primi 10 con il numero grande accanto alla locandina.
  - **Nuovi in streaming in Italia** (richiesta del 2026-12-12), come riga di locandine: uscite digitali in Italia (tipo 4) degli ultimi 45 giorni che sono in abbonamento o gratis su una piattaforma italiana. TMDB non sa quando un film entra in un catalogo, quindi la data di uscita digitale è il segnale migliore; se sono meno di 6, si aggiungono i film usciti negli ultimi 4 mesi che sono già su una piattaforma.
- **Le tue piattaforme** (richiesta del 2026-12-15, con login e piattaforme scelte; prende il posto di "Dalla tua watchlist, ora sulle tue piattaforme"): i film della watchlist e delle liste condivise, in elenchi compatti di al massimo 8, ognuno una volta sola. Date da Streaming Availability ([ADR-0006](adr/0006-date-piattaforme.md)).
  - **Scadenze e novità**, in cima, in una riga che scorre di lato, solo quando ce ne sono: prima i film che lasciano una delle tue piattaforme entro 30 giorni (etichetta ambra "Scade il 20 dic"), poi quelli arrivati negli ultimi 14 giorni (etichetta pistacchio "Nuovo dal 12 dic").
  - **Sulle tue piattaforme**, subito dopo, come riga di locandine (2026-12-23): gli altri film della watchlist in abbonamento su una tua piattaforma. Senza la chiave di Streaming Availability resta solo questa.
- **Cosa guardo stasera?** subito sotto l'intestazione.
- Le righe sono dell'Italia; la Home si costruisce a ogni visita (saluto, watchlist, piattaforme dell'utente), con le risposte di TMDB dalla cache del server.

### 2. Ricerca

- Pagina `/it/search?q=` e **ricerca rapida** ⌘K / Ctrl+K come in Anime Tracker, al massimo 8 risultati. Nella pagina i risultati compaiono **mentre scrivi** (dopo una pausa di 350 ms e almeno 2 lettere), senza perdere il cursore; senza JavaScript resta un normale modulo (richiesta del 2026-12-12).
- Cerca **film e persone** insieme: i film con locandina, titolo e anno; le persone con foto e ruolo noto ("Regista", "Attore", "Attrice").
- **Filtri della pagina** (facoltativi, combinabili): regista, attore o attrice, genere (con "Psicologico", che non è un genere di TMDB: cerca i film con le parole chiave "psychological thriller", "psychological drama" e "psychological horror", richiesta del 2026-12-12), decennio, **disponibile su** (una o più piattaforme, solo in abbonamento). Con i filtri la pagina usa `/discover/movie` con `region=IT` e `watch_region=IT`. La pagina mostra solo la barra di ricerca; i filtri stanno in un pannello "Filtri" chiuso, che si apre a richiesta o da solo se l'indirizzo ne usa già (richiesta del 2026-12-12).
- **Regista e attore insieme:** "film di Sorrentino con Toni Servillo" = `with_crew` + `with_cast`. Poiché `with_crew` vale per ogni ruolo, il risultato si restringe ai film in cui la persona è regista, con i suoi crediti.
- I filtri stanno nell'indirizzo, così la ricerca si condivide.

- **Senza una ricerca** la pagina propone (2026-12-23): i film aperti di recente (solo in memoria, spariscono chiudendo l'app), quelli di tendenza e **Sfoglia per genere**, che prima era in Home.

### 3. Dettaglio del film (`/[lang]/movie/[id]`)

- Locandina e sfondo, titolo italiano e originale, anno, durata, generi, classificazione italiana (T, VM14, VM18), voto medio TMDB.
- Trama in italiano (o in inglese con `lang="en"` e l'indicazione, se manca la traduzione).
- **Regista** e **cast principale** (8 nomi), ognuno con link alla sua pagina.
- **Trailer**: si guarda nella pagina (player di `youtube-nocookie.com`, caricato solo al tocco: prima nulla va a YouTube), con il link "Apri su YouTube". Prima il trailer nella lingua della pagina, altrimenti quello inglese, indicato sul tasto.
- **Dove vederlo in Italia:** vedi sezione dedicata.
- **Uscita in Italia:** al cinema e in digitale, con le date.
- Saga (`belongs_to_collection`) e film consigliati.
- La voce dell'utente: watchlist, voto, preferito.
- La locandina passa dalla card al Dettaglio con una View Transition, come in Anime Tracker.

### 4. Dove vederlo in Italia

Il cuore del progetto.

- Dati da `/movie/{id}/watch/providers`, risultati `IT`.
- Quattro gruppi, in quest'ordine, ognuno solo se non vuoto: **Incluso nell'abbonamento** (`flatrate`), **Gratis** (`free` e `ads`, "con pubblicità"), **Noleggio** (`rent`), **Acquisto** (`buy`). Ogni piattaforma con logo e nome.
- **Le tue piattaforme vengono prima** e sono evidenziate: "Incluso nel tuo abbonamento a Netflix".
- **Niente in streaming:** "In Italia non è disponibile in streaming." Se il film è al cinema o esce a breve, lo dice con la data.
- **Link:** TMDB non dà i link diretti alle piattaforme. Il pulsante "Vedi dove guardarlo" porta alla pagina di TMDB con i link veri, in una nuova scheda annunciata.
- **Attribuzione:** "Dati sulle piattaforme forniti da JustWatch", con link, nei Crediti delle Preferenze (dal 2026-12-14).
- **Freschezza:** cache lato server di 6 ore, con "Aggiornato alle 18:00" come il componente di freschezza di Anime Tracker. Le disponibilità cambiano: la pagina lo dice.

### 5. Persona (`/[lang]/person/[id]`)

- Foto, nome, ruolo noto, biografia in italiano se c'è (altrimenti in inglese con `lang="en"`), date di nascita e morte.
- Filmografia da `/person/{id}/movie_credits`, in due schede: **Come regista** (crew con `job = Director`) e **Come attore** (cast, con il personaggio). Si apre sulla scheda del ruolo noto.
- Ordine per anno (default, dal più recente) o per voto medio; i film non ancora usciti in fondo con "In uscita".
- Sulle card, il segno se il film è già visto o in watchlist (con login).
- Filtro "Solo sulle mie piattaforme". Costa una richiesta di disponibilità per film: si applica solo ai primi 20 film della scheda e la pagina lo dice (da rivedere in M1 con i numeri reali).

### 6. La mia lista

- Tre filtri: **Da vedere**, **Visti**, **Preferiti**.
- Filtro per voto (`/it/list?rating=8`, da 8,0 a 8,5), come in Anime Tracker, raggiungibile dalle Statistiche.
- **Filtro per piattaforma:** "Da vedere su Netflix", per scegliere dalla watchlist cosa si può vedere subito.
- Ordine: aggiunti di recente o dal più vecchio, i soli due che TMDB offre per questi elenchi (`sort_by=created_at`). Le schede dicono quanti film contengono.
- Azioni sulla card: voto, preferito, togli (la ✕ compare con "Modifica", 2026-12-23); card che escono dalla lista con focus e annuncio come in Anime Tracker.
- **Le tue liste** (richiesta del 2026-12-14): liste con un nome scelto dall'utente ("Halloween", "Da vedere con Julia"), salvate come liste v3 sul suo account TMDB, mai copiate qui. `/[lang]/lists` le elenca e ne crea di nuove; `/[lang]/lists/[id]` mostra i film, li toglie ed elimina la lista dopo una conferma nella pagina. Nella pagina del film ogni lista è un tasto premuto se il film c'è; le liste si creano solo da "Le tue liste" (scelta dell'utente, 2026-12-14). Solo film: le serie di una lista fatta su TMDB non compaiono.
- **Liste condivise** (richiesta del 2026-12-15, M9): una lista "Da vedere" di due o più account TMDB, a cui si entra con un link d'invito. Le liste di TMDB non si possono modificare da un altro account, quindi queste stanno in un database Neon, con solo gli id dei film e degli account ([ADR-0005](adr/0005-liste-condivise.md)). Scheda "Condivise" in La mia lista, pagina della lista con "Aggiunto da", riquadro Invita e "Esci dalla lista"; sulla pagina del film un tasto per lista.

### 7. Uscite in Italia (`/[lang]/releases`) — fatta in M5

Sostituisce il Calendario degli episodi, con la stessa interfaccia.

- Tutta la settimana in una volta, un giorno sotto l'altro: per ogni giorno una riga di film che scorre di lato, una riga breve se non esce nulla (richiesta del 2026-12-13, al posto della vista un giorno alla volta). La settimana sta nell'indirizzo (`/it/releases?week=2026-12-14`).
- Uscite in Italia **al cinema** (tipi 2 e 3 di TMDB) e **in digitale** (tipo 4), con un'etichetta per tipo; filtro "Solo la mia watchlist".
- Dalla settimana corrente fino a 12 settimane avanti.
- **Limite noto:** TMDB non dice quando un film arriva su una piattaforma specifica, solo che è uscito in digitale. "Arriva su Netflix il 20" non è possibile con questi dati.

### 8. Statistiche (`/[lang]/stats`) — fatta in M6

Calcolate dalla lista dei Visti.

- **Numeri chiave:** film visti, ore guardate (somma delle durate), voto medio, film in watchlist, preferiti.
- **Distribuzione dei voti:** barre da 1 a 10, con link alla lista filtrata e tabella alternativa.
- **Generi più visti:** i primi 10.
- **Registi più visti** e **attori più visti:** i primi 5, con link alla pagina della persona.
- **Decenni:** quanti film per decennio.
- **La tua watchlist, per piattaforma:** quanti film della watchlist sono in abbonamento su ogni piattaforma, per capire quale abbonamento conviene.
- **Richieste:** la lista TMDB non porta durata, regista e cast. Serve il dettaglio di ogni film visto (`append_to_response=credits`), con la cache lato server di 7 giorni per film (dati uguali per tutti). Con centinaia di film la prima visita è lenta: la pagina mostra l'avanzamento (da misurare in M6, ADR sulle richieste).

### Orari al cinema (richiesta del 2026-12-12)

- Sulla scheda di un film uscito in sala in Italia nelle ultime 8 settimane, o in uscita entro 2 settimane: link a UCI Cinemas, The Space Cinema e una ricerca "titolo orari cinema" che mostra i cinema vicini. Nessun circuito offre un'API pubblica degli orari, e copiarli dai loro siti violerebbe le loro condizioni: per questo sono link e non orari dentro l'app.

### 9. Cosa guardo stasera?

- Su telefono niente su e giù (richiesta del 2026-12-12): i generi stanno in un pannello chiuso che dice quanti ne hai scelti, tempo, generi, provenienza e il pulsante "Un film a caso" stanno nella prima schermata (2026-12-23), l'invio porta dritto ai risultati e "Un altro" estrae di nuovo restando lì; un link riporta alle scelte.
- L'utente indica il tempo: 1 ora e mezza, 2 ore, 2 ore e mezza, serata intera (oltre 2 ore e mezza).
- Propone **fino a sei film dalla watchlist** (due per motivo, ognuno una volta sola) che stanno nel tempo, ognuno con il motivo:
  1. **Sulle tue piattaforme, sta nel tempo:** "Incluso in Netflix, 1 ora e 52 minuti: sta nelle tue 2 ore".
  2. **Gratis o a noleggio, sta nel tempo:** "A noleggio su Apple TV, 1 ora e 40 minuti".
  3. **Nella lista da tanto:** la seconda riga dice "È nella tua watchlist da 5 mesi": TMDB v3 non dà la data (verificato in M2), quindi vale l'ordine di aggiunta: "tra i primi che hai messo in watchlist".
- Filtri rapidi: genere, "solo sulle mie piattaforme" (attivo di default se l'utente ne ha scelte).
- "Altre proposte" e "Ricomincia dalle prime" come in Anime Tracker.
- "Psicologico" è anche tra i generi di Stasera: per la lista vale la parola chiave del film (arriva con la stessa richiesta del dettaglio, `append_to_response=keywords`), per TMDB la ricerca per parole chiave.
- **A caso** (richiesta del 2026-12-12): l'utente sceglie uno o più generi e l'app estrae un film a caso tra quelli adatti con "Un altro" per estrarre di nuovo. Rivisto il 2026-12-12 perché proponeva sempre gli stessi film: di default estrae tra i film adatti della lista **e** quelli noti di TMDB (una delle prime 5 pagine, scelta dall'estrazione), con la scelta "Solo la mia lista"; "Un altro" non ripropone il film appena uscito. Rivisto il 2026-12-14 perché dopo due estrazioni tornavano film già usciti: l'indirizzo ricorda gli ultimi 40 film estratti (`seen`) e né "Un altro" né "Un film a caso" li ripropongono finché ce ne sono altri; esauriti i film adatti, tornano prima quelli usciti da più tempo. Sempre il 2026-12-14, perché uscivano film legati solo di striscio ai generi scelti: conta il genere principale del film (il primo che TMDB elenca), che deve essere uno di quelli scelti; "Psicologico" resta sulle parole chiave.
- **Stasera insieme** (richiesta del 2026-12-16): per chi è in una lista condivisa, una terza scelta accanto a "Tutti i film" e "Solo la mia lista". Proposte ed estrazione vengono solo dalla lista condivisa (con più liste, si sceglie quale), mai da TMDB; "Solo sulle piattaforme in comune" tiene le piattaforme che hanno tutti quelli della lista ([ADR-0008](adr/0008-piattaforme-in-comune.md)). Tempo e generi valgono come sempre.
- **Niente di adatto:** "Niente nella tua watchlist sta in 1 ora e mezza." con il pulsante per la durata successiva e un invito a "Di tendenza sulle tue piattaforme" (`/discover/movie` con le piattaforme dell'utente e la durata massima).

### 10. Stessa premessa (tolta)

- Proposta il 2026-12-12 e fatta in M4: film legati dalla stessa premessa, dalle parole chiave di TMDB. Tolta il 2026-12-13 su richiesta dell'utente: sui dati veri i legami non tornavano.

## Fuori dalla v1

- Serie TV
- Note e date di visione (TMDB non le conserva)
- Notifiche ("è arrivato su Netflix")
- Funzioni social
- Wrapped annuale (dal 2026-12-16 l'app salva il giorno del primo voto di ogni film, [ADR-0007](adr/0007-date-dei-visti.md))

## Requisiti trasversali

- **Selettore della lingua:** un menu a tendina nell'header (pulsante con la lingua attuale, elenco di link), che si chiude con Esc o uscendo con il focus (decisione del 2026-12-11).
- Interfaccia in italiano, inglese, polacco e spagnolo, con i testi in file di traduzione per lingua (nessun testo scritto nei componenti); date, orari, numeri e durate formattati con `Intl` nella lingua scelta. Codice, file e identificatori in inglese; documentazione in italiano. Le route restano in inglese sotto il prefisso della lingua (`/it/movie/[id]`), perché sono condivise da quattro lingue (cambia la regola di Anime Tracker).
- I test e2e e axe girano almeno in italiano e in polacco (le parole più lunghe mettono alla prova il layout a 320px).
- **Attribuzioni** (dal 2026-12-14, scelta dell'utente): niente footer; l'avviso TMDB, il credito a JustWatch e quello a Streaming Availability (dal 2026-12-15) stanno nella sezione "Crediti" delle Preferenze.
- Immagini (locandine, foto, loghi) dagli URL di TMDB, mai nel repository.
- Rispetto dei limiti di TMDB (circa 40 richieste al secondo per IP): cache lato server per i dati uguali per tutti, niente polling, 429 gestiti, ricerca con attesa tra un tasto e l'altro.
- Accessibilità WCAG 2.2 AA, controlli axe su ogni pagina, come in Anime Tracker.
- **Telefono** (richiesta del 2026-12-12): header su una riga (logo, ricerca, lingua, accesso), i collegamenti principali in una barra in basso (Home, Cerca, La mia lista, Preferenze), righe di film che scorrono di lato, locandina piccola accanto al titolo nella scheda del film. Test e axe anche a 390 px.
- Nessun uso commerciale: niente pubblicità, pagamenti o raccolta di dati degli utenti.
