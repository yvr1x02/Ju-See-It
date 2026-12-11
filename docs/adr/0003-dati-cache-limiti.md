# ADR-0003 — Richieste a TMDB, cache e limiti

**Stato:** proposto (si completa in M0 con il meccanismo di cache della versione di Next.js installata)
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

## Conseguenze

- Le disponibilità possono essere vecchie di qualche ora: la pagina lo dice.
- Il finto TMDB dei test deve simulare anche i 429.
