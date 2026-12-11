# ADR-0004 — Lingue e paesi

**Stato:** accettato per le lingue; per il paese proposto, implementato in M1 e in attesa di conferma
**Data:** 2026-12-11

## Contesto

Anime Tracker è solo in italiano. Per Ju see it? l'utente ha chiesto, il 2026-12-11, l'interfaccia in **italiano, inglese, polacco e spagnolo**, con l'italiano come lingua di partenza. TMDB fornisce titoli e trame tradotti e dati di uscita e disponibilità per paese.

## Decisione

- **Lingue:** `it` (default), `en`, `pl`, `es`. La lingua sta nell'indirizzo (`/it/movie/550`); la prima visita a `/` porta alla lingua del browser se è una delle quattro, altrimenti all'italiano. Un selettore nell'header cambia lingua restando sulla stessa pagina, e la scelta si ricorda in un cookie.
- **Route in inglese** sotto il prefisso della lingua (`/it/search`, `/pl/movie/[id]`): una sola struttura per quattro lingue. Cambia la regola di Anime Tracker, che aveva le route in italiano.
- **Testi** in file di traduzione per lingua; nessun testo scritto nei componenti. Plurali, date, orari e durate con `Intl` nella lingua scelta.
- **Dati di TMDB** nella lingua scelta (`it-IT`, `en-US`, `pl-PL`, `es-ES`); se la trama manca, quella inglese con `lang="en"` e l'indicazione.
- **`lang` della pagina** sempre uguale alla lingua scelta; `hreflang` tra le quattro versioni.
- **Paese (proposta, da confermare):** uscite, classificazioni e piattaforme seguono un paese scelto dall'utente, di default quello della lingua (it → Italia, en → Stati Uniti, pl → Polonia, es → Spagna), modificabile e ricordato in un cookie.

## Conseguenze

- I test end-to-end e axe girano almeno in italiano e in polacco, che ha parole lunghe e mette alla prova il layout a 320px.
- Ogni nuova stringa entra nelle quattro lingue nello stesso commit.
- La documentazione resta in italiano.
