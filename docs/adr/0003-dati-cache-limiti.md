# ADR-0003 — Richieste a TMDB, cache e limiti

**Stato:** accettato
**Data:** 2026-12-11

## Contesto

TMDB, secondo la [documentazione](https://developer.themoviedb.org/docs/rate-limiting) letta il 2026-12-11, non ha più il vecchio limite di 40 richieste ogni 10 secondi, ma tiene un tetto di circa 40 richieste al secondo per indirizzo IP, che può cambiare, e chiede di rispettare le risposte 429. È molto più largo di AniList, ma tutte le visite partono dallo stesso server e condividono lo stesso tetto.

I dati sulle piattaforme vengono da JustWatch: cambiano nel tempo e TMDB non dice quando.

## Decisione

Stessa filosofia di Anime Tracker, con durate adatte ai film.

- **Dati uguali per tutti, letti dal server con la cache di `fetch` di Next.js:**

| Dato | Durata della cache |
|---|---|
| Dettaglio del film, crediti, persone | 7 giorni |
| Ora al cinema, di tendenza, uscite della settimana | 6 ore |
| Disponibilità sulle piattaforme | 6 ore, con l'orario dell'ultimo aggiornamento in pagina |
| Elenco delle piattaforme per paese, generi, configurazione delle immagini | 7 giorni |

- **Dal browser** partono solo la ricerca (almeno 2 caratteri, 300 ms dopo l'ultimo tasto) e le parti personali, attraverso i Route Handler. Al massimo un nuovo tentativo, niente polling.
- **429:** si legge `Retry-After`, si mostra quanto aspettare e si lasciano in pagina i dati che ci sono.
- **Statistiche:** il dettaglio dei film visti si chiede in gruppi limitati (per esempio 8 alla volta), con la cache di 7 giorni per film; da misurare in M6.
- La chiave dell'API TMDB è solo lato server, mai con il prefisso `NEXT_PUBLIC_`.

## Meccanismo di cache (M0, Next.js 16.5.1)

Verificato in M0 sulla versione installata: come in Anime Tracker, la **cache di `fetch` con `next: { revalidate }`**, senza `cacheComponents`. Sopravvive ai deploy su Vercel, quindi molte visite costano una richiesta a TMDB per finestra di aggiornamento.

- `openapi-fetch` costruisce una `Request`, che perderebbe l'opzione `next`: il client (`src/lib/tmdb/client.ts`) la passa a `fetch` accanto alla `Request`. Ogni dato sceglie la sua durata con `tmdbClient(cacheFor.…)`.
- Le pagine generate in anticipo (una per lingua) hanno anche `revalidate` di pagina: la Home al massimo ogni 6 ore, così un guasto di TMDB al momento della build non resta per 7 giorni.
- I test end-to-end svuotano `.next/cache/fetch-cache` prima della build, per leggere sempre i dati del finto TMDB.

## Conseguenze

- Le disponibilità possono essere vecchie di qualche ora: la pagina lo dice.
- Il finto TMDB dei test deve simulare anche i 429.
