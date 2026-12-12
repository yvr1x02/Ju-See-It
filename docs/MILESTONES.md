# MILESTONES — Ju see it? v1

Si lavora su **una milestone alla volta**: quella segnata come attiva. Ogni milestone termina con qualcosa che funziona e si può provare online.

**Regola per ogni milestone:** ogni nuova pagina entra nel controllo di accessibilità (axe, WCAG 2.2 AA) nello stesso commit che la aggiunge, in italiano e in polacco.

**Milestone attiva:** M0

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
- Le mie piattaforme e il paese, nelle preferenze.

## M2 — Login e La mia lista

- Il nome dell'account TMDB nel saluto della Home ("Buonasera, Julia").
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
