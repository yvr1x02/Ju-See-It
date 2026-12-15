# ADR-0006 — Date di arrivo e di scadenza sulle piattaforme da Streaming Availability

**Stato:** accettato
**Data:** 2026-12-15

## Contesto

Richiesta dell'utente del 2026-12-15: in Home, solo quando ce ne sono, i film delle sue liste che stanno per **lasciare** una delle sue piattaforme in Italia ("Scade dalla piattaforma") e quelli **appena arrivati** su una di esse ("Nuovo sulle tue piattaforme").

TMDB dice su quali piattaforme è un film oggi (dati JustWatch, [ADR-0003](0003-dati-cache-limiti.md)), ma non da quando né fino a quando. Senza un archivio locale delle disponibilità, che [ADR-0002](0002-lista-su-tmdb.md) esclude, servono le date da un'altra fonte. Fonti confrontate il 2026-12-15:

| Fonte | Date di scadenza | Gratis | Nota |
|---|---|---|---|
| TMDB | No | Sì | Solo la disponibilità di oggi |
| JustWatch | Sì | No | API solo per i partner; prendere i dati dal sito non è permesso |
| Watchmode | Sì | Solo un'anteprima di 10 titoli | Calendario completo dai piani a pagamento ([prezzi](https://api.watchmode.com/)) |
| **Streaming Availability** (Movie of the Night) | Sì (`expiresOn`) e data di arrivo (`availableSince`) | Piano gratuito (circa 100 richieste al giorno) | 60 e più paesi, Italia compresa; chiede il credito se i dati sono mostrati ([schema OpenAPI](https://github.com/movieofthenight/streaming-availability-api)) |

## Decisione

Scelta dell'utente del 2026-12-15: **Streaming Availability**, con una chiave gratuita creata dall'utente.

- **Una richiesta per film**: `GET /shows/movie/{id TMDB}?country=it`, che dà per ogni piattaforma il tipo (abbonamento, gratis, noleggio…), `expiresOn` (ultimo giorno, se la piattaforma l'ha annunciato), `expiresSoon` (entro un mese) e `availableSince` (quando è stato visto la prima volta sulla piattaforma).
- **Quali film**: la prima pagina della watchlist (20) e i film delle liste condivise ([ADR-0005](0005-liste-condivise.md)) che non ci sono già, al massimo 30.
- **Cache condivisa di 24 ore** (cache di `fetch`, come TMDB): i dati sono uguali per tutti. Al massimo 30 richieste al giorno per gli stessi film, dentro il piano gratuito.
- **Logica pura** in `src/lib/platform-dates.ts`: contano solo abbonamento e gratis, solo le piattaforme scelte nelle Preferenze. "Scade" entro 30 giorni (prima le date più vicine, poi quelli "a breve" senza data), e solo se nessun'altra piattaforma dell'utente tiene il film; "Nuovo" negli ultimi 14 giorni, e solo se il film non c'era già su un'altra piattaforma dell'utente. Le piattaforme di Streaming Availability (`netflix`, `prime`, `disney`…) sono legate agli id di TMDB con una tabella; le altre per nome.
- **Dove**: in cima alla Home, nella sezione "Scadenze e novità" (solo se ci sono), prima i film in scadenza e poi i nuovi, con un'etichetta; gli altri film della watchlist disponibili (TMDB) stanno più in basso in "Sulle tue piattaforme". Senza login o senza piattaforme scelte nessuna delle due c'è; senza chiave, o se Streaming Availability non risponde, resta solo la seconda. Arriva in streaming (`Suspense`) e non rallenta la Home.
- **Chiave e indirizzo** solo lato server: `STREAMING_AVAILABILITY_API_KEY` e, per una chiave presa su RapidAPI, `STREAMING_AVAILABILITY_API_URL=https://streaming-availability.p.rapidapi.com`. Su Vercel sono ammessi solo i due indirizzi veri (`next.config.ts`).
- **Credito** nella sezione "Crediti" delle Preferenze, accanto a TMDB e JustWatch.

## Conseguenze

- La data di scadenza c'è solo quando la piattaforma la annuncia: Netflix quasi sempre, altre meno. Senza data il film compare come "a breve" solo se la piattaforma lo segnala.
- `availableSince` è il giorno in cui Streaming Availability ha visto il film per la prima volta: di solito è l'arrivo, ma non è garantito.
- Il finto Streaming Availability dei test (`e2e/fake-streaming.mjs`) risponde per due film, con date relative al giorno della prova.
