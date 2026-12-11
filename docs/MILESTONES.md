# MILESTONES — Ju see it? v1

Si lavora su **una milestone alla volta**: quella segnata come attiva. Ogni milestone termina con qualcosa che funziona e si può provare online.

**Regola per ogni milestone:** ogni nuova pagina entra nel controllo di accessibilità (axe, WCAG 2.2 AA) nello stesso commit che la aggiunge, in italiano e in polacco.

**Milestone attiva:** M0

## M0 — Fondamenta

- Progetto Next.js 16 con TypeScript, Tailwind CSS v4 e lint ([ADR-0001](adr/0001-stack.md)).
- Vitest e Playwright con axe, con un test di esempio ciascuno.
- Schema OpenAPI di TMDB nel repository e tipi generati; client TMDB minimo sul server.
- Lingue: struttura `/[lang]/`, selettore, file di traduzione nelle quattro lingue ([ADR-0004](adr/0004-lingue-e-paesi.md)).
- **Direzione visiva** in `docs/DESIGN.md`: palette, font, aspetto di una card. Approvata prima di scrivere i componenti.
- Layout di base con le attribuzioni TMDB e JustWatch.
- Scelta del meccanismo di cache sulla versione di Next.js installata ([ADR-0003](adr/0003-dati-cache-limiti.md)).
- Finto TMDB locale per i test end-to-end.
- Pubblicazione su Vercel; comandi nel `CLAUDE.md`.

## M1 — Ricerca, Dettaglio, Dove vederlo, Persone

- Ricerca di film e persone, pagina e ricerca rapida ⌘K.
- Dettaglio del film con **Dove vederlo** e le attribuzioni.
- Pagina della persona con la filmografia come regista e come attore.
- Filtri della Ricerca: regista, attore, genere, decennio, piattaforma (con regista + attore insieme).
- Le mie piattaforme e il paese, nelle preferenze.

## M2 — Login e La mia lista

- Login TMDB e verifiche di [ADR-0002](adr/0002-lista-su-tmdb.md).
- La mia lista: Da vedere, Visti, Preferiti; voto, filtri per voto e per piattaforma.
- Modalità demo.

## M3 — Home

- Ora al cinema, di tendenza, in uscita questa settimana, "Dalla tua watchlist, ora sulle tue piattaforme".

## M4 — Cosa guardo stasera?

## M5 — Uscite

- Uscite al cinema e in digitale, un giorno alla volta, fino a 12 settimane avanti.

## M6 — Statistiche

- Con la misura delle richieste per i dettagli dei film visti.

## M7 — Passata di stile

## M8 — Rifinitura

- Accessibilità, telefono, stati vuoti e di errore, documentazione, prova in produzione, README con gli screenshot.

## Dopo la v1

- Serie TV.
- Wrapped annuale.
