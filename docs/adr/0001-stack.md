# ADR-0001 — Stack tecnico

**Stato:** accettato
**Data:** 2026-12-11

## Contesto

Ju saw it? (fino al 2026-12-12 "Ju see it?") è la versione per i film di [Anime Tracker](https://github.com/yvr1x02/anime-tracker) (vedi [SPEC](../SPEC.md)). Anime Tracker ha già uno stack provato, con accessibilità, test e animazioni curate: conviene ripartire dallo stesso, in un repository nuovo (decisione del 2026-12-11), riprendendo i pezzi comuni invece di copiare tutto il codice. Le differenze vengono dalla fonte dati (TMDB, un'API REST invece di GraphQL) e dalle quattro lingue dell'interfaccia.

Le versioni esatte delle librerie si verificano in M0, al momento dell'installazione.

## Decisione

| Area | Scelta | Rispetto ad Anime Tracker |
|---|---|---|
| Framework | Next.js 16 (App Router) | Uguale |
| Linguaggio | TypeScript | Uguale |
| Stile | Tailwind CSS v4 | Uguale |
| Tipi dell'API | `openapi-typescript` sullo schema OpenAPI ufficiale di TMDB, con `openapi-fetch` per le chiamate | Al posto di GraphQL Codegen |
| Dati lato client | TanStack Query | Uguale |
| Lingue | Libreria di i18n per l'App Router (candidata: `next-intl`, da verificare in M0 sulla versione di Next.js installata) | Nuovo ([ADR-0004](0004-lingue-e-paesi.md)) |
| Grafici | HTML e CSS, senza librerie | Uguale (decisione di Anime Tracker in M6) |
| Animazioni | View Transitions, Web Animations, CSS | Uguale |
| Test | Vitest per la logica, Playwright con axe per i percorsi, su un finto TMDB locale | Uguale, con un finto TMDB |
| Pubblicazione | Vercel | Uguale |
| Package manager | npm, Node 22 | Uguale |

## Pezzi da riprendere da Anime Tracker

Si riscrivono nel nuovo repository, adattati, non si copiano in blocco: layout e header, card con tilt e View Transition, ricerca rapida ⌘K, giorno per giorno del Calendario, grafici delle Statistiche, componente di freschezza dei dati, gestione dei 429 con un solo nuovo tentativo, cookie di sessione `__Host-`, controllo dell'`Origin` nei Route Handler, struttura dei test end-to-end con il server finto e axe.

## Alternative considerate

- **Copia di Anime Tracker.** Più veloce all'inizio, ma episodi, stagioni, palinsesto e GraphQL andrebbero quasi tutti tolti. Scartata il 2026-12-11.
- **Client TMDB già pronto** (librerie della comunità). Comodi, ma con tipi scritti a mano e aggiornati da terzi. Scartati a favore dei tipi generati dallo schema ufficiale.
- **Fetch senza tipi generati.** Scartato, come in Anime Tracker: i campi sbagliati emergerebbero solo a runtime.

## Conseguenze

- Lo schema OpenAPI di TMDB va salvato nel repository e i tipi rigenerati quando cambia.
- La libreria di i18n condiziona la struttura delle route (`/[lang]/...`): va scelta e provata in M0, prima delle pagine.

## Nota successiva

**2026-12-11, M0:** versioni installate e scelte fatte sulla versione vera.

- Next.js 16.5.1, React 19.3.1, Tailwind CSS 4.3.5, next-intl 4.17.2, openapi-fetch 0.17.0, openapi-typescript 7.13.0, Vitest 5.1.2, Playwright 1.66.0, axe 4.14.1.
- **TypeScript 5.9.3, non 6:** openapi-typescript 7.13.0 dichiara `typescript ^5.x` e la build lo rispetta. Si passa a 6 quando lo supporta.
- **next-intl** confermata per le lingue: plurali ICU (servono al polacco), `Link` e redirect che tengono la lingua, `proxy.ts` per la prima visita. Funziona con il `proxy.ts` di Next.js 16 (ex `middleware.ts`).
- **TanStack Query** entra in M1, con la prima parte che legge dati dal browser (la ricerca).
- Lo schema OpenAPI di TMDB (`schema/tmdb-api.json`) non contiene l'autenticazione v4: la si verifica in M2 sulla documentazione e sulle risposte vere (ADR-0002).
