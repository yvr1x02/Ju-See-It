# CLAUDE.md — Ju saw it?

Istruzioni specifiche di questo progetto.

## Cos'è il progetto

Client non ufficiale e complementare di TMDB per seguire i propri film e sapere dove vederli, nato come versione per i film di [YuSeen](https://github.com/yvr1x02/anime-tracker) (prima Anime Tracker: nei documenti e nei commenti è ancora chiamato così). È un **progetto-esercizio per il portfolio**: conta la qualità dell'esecuzione (codice, UX, accessibilità, documentazione), non il numero di funzioni.

Specifica: [docs/SPEC.md](docs/SPEC.md). Piano a milestone: [docs/MILESTONES.md](docs/MILESTONES.md). Decisioni: [docs/adr/](docs/adr/).

## Regole del progetto

- **Una milestone alla volta.** Lavora solo sulla milestone attiva in `docs/MILESTONES.md`; ciò che emerge fuori ambito va annotato nel report, non implementato.
- **La lista vive su TMDB** (ADR-0002): nessuna copia locale della lista o dei dati dei film (niente `localStorage`, niente persistenza della cache di TanStack Query). Le preferenze dell'app (piattaforme, lingua) stanno in cookie. Il paese è sempre l'Italia (ADR-0004), non una preferenza.
- **Eccezioni: le liste condivise** (ADR-0005) **il giorno dei film visti** (ADR-0007) **e le piattaforme di ognuno per "Stasera insieme"** (ADR-0008) **e i dispositivi che ricevono le notifiche** (ADR-0009) in un Postgres su Neon (`DATABASE_URL`), solo id dei film, delle piattaforme e degli account TMDB, nomi mostrati e date; titoli e locandine sempre da TMDB. L'account si verifica con TMDB (`verifiedMember`), mai dall'id nel cookie.
- **Token e segreti.** Il token TMDB dell'utente sta solo nel cookie di sessione `__Host-` `HttpOnly`; la chiave dell'API e `DATABASE_URL` sono solo lato server. Mai il prefisso `NEXT_PUBLIC_`. `.env.example` elenca le variabili in uso.
- **Date delle piattaforme** (ADR-0006): arrivo e scadenza da Streaming Availability (`STREAMING_AVAILABILITY_API_KEY`, solo lato server), una richiesta per film con la cache condivisa di 24 ore; il piano gratuito ha circa 100 richieste al giorno.
- **Rispetto dell'API TMDB.** Segui [ADR-0003](docs/adr/0003-dati-cache-limiti.md): cache sul server per i dati uguali per tutti, niente polling, 429 gestiti. Prima di scrivere una chiamata, verifica i campi nello schema OpenAPI invece di indovinarli.
- **Attribuzioni.** Niente footer (scelta dell'utente, 2026-12-14: l'app è un promemoria personale): l'avviso TMDB il credito a JustWatch e quello a Streaming Availability stanno una volta sola nella sezione "Crediti" delle Preferenze, come la FAQ di TMDB permette ("About" o "Credits"). Non aggiungere avvisi legali altrove. Immagini dagli URL di TMDB, mai nel repository.
- **Niente uso commerciale.** Nessuna pubblicità, pagamento o raccolta di dati degli utenti.
- **Lingue** (ADR-0004). Interfaccia in italiano, inglese, polacco e spagnolo: ogni nuova stringa entra nei quattro file di traduzione nello stesso commit. Codice, file, identificatori e route in inglese. Documentazione in italiano.
- **Fuso orario.** Date e orari nel fuso del browser; i test usano fusi espliciti.
- **Commit.** Nessuna riga `Co-Authored-By` di Claude nei messaggi di commit.

## Comandi

Node 22 (`engines` in `package.json`).

| Comando | Cosa fa |
|---|---|
| `npm ci` | Installa le dipendenze dal lockfile |
| `npx playwright install --only-shell chromium` | Scarica il Chromium senza finestra per i test end-to-end (una volta per macchina). Dove non si può scaricare, `PLAYWRIGHT_CHROME_PATH=/percorso/di/chrome` usa un Chrome installato |
| `npm run dev` | Server di sviluppo su `http://localhost:3000`; prima rigenera i tipi di TMDB |
| `npm run lint` | ESLint |
| `npm run typecheck` | Rigenera i tipi di route e di TMDB, poi `tsc --noEmit` |
| `npm test` | Test di Vitest (`src/**/*.test.ts`), compreso il controllo che le quattro lingue abbiano le stesse chiavi |
| `npm run test:e2e` | Test di Playwright (`e2e/`) con axe, su un finto TMDB locale (porta 3998), un finto Streaming Availability (porta 3996) e un Postgres in memoria (PGlite, porta 3997): svuota la cache di `fetch`, fa la build e la avvia sulla porta 3100, che deve essere libera |
| `npm run build` | Build di produzione; prima rigenera i tipi di TMDB |
| `npm run start` | Avvia la build di produzione su `http://localhost:3000` |
| `npm run codegen` | Rigenera `src/lib/tmdb/schema.d.ts` dallo schema salvato in `schema/tmdb-api.json` |
| `npm run codegen:schema` | Riscarica lo schema OpenAPI da TMDB: solo quando serve aggiornarlo |

## Struttura

- `src/app/[locale]/`: le pagine, sotto il prefisso della lingua. `src/proxy.ts` porta gli indirizzi senza lingua a quella salvata, del browser o all'italiano; all'avvio dell'app riporta alla pagina dell'ultima volta (cookie `resume`, `src/lib/resume.ts`, salvato da `resume-position.tsx`).
- `src/i18n/`: configurazione di next-intl (`routing.ts`, `request.ts`, `navigation.ts`). Usa `Link` e gli hook di `@/i18n/navigation`, non quelli di `next/link`, così la lingua resta nell'indirizzo.
- `messages/{it,en,pl,es}.json`: i testi dell'interfaccia.
- `src/lib/tmdb/`: client TMDB solo lato server (`client.ts`, con `import "server-only"`), una funzione per ogni dato.
  Gli errori passano da `unwrap()`: `TmdbNotFoundError` (→ `notFound()`), `TmdbRateLimitError` (con `retryAfter`), `TmdbError`.
- `src/lib/*.ts` (fuori da `tmdb/`): logica pura e testata (piattaforme, uscite, statistiche, filmografia, filtri, preferenze). Le pagine la usano, così i test non hanno bisogno di TMDB.
- `src/app/api/`: le API dell'app, per il browser. `search` (ricerca rapida), `auth/login`, `auth/callback`, `auth/logout` (login TMDB), `account` (chi è collegato: solo il nome), `account/movie/[id]` (modifiche alla lista) e `account/lists`, `account/lists/[id]` (le liste dell'utente). Token e sessione restano sul server; le scritture controllano l'`Origin` (`isSameOrigin` in `src/lib/session.ts`).
- Dati dell'utente: solo con `tmdbUserClient()` (mai nella cache condivisa) e con la sessione di `getSession()` (`src/lib/session-server.ts`).
- `src/lib/db/`: il database delle liste condivise (ADR-0005), solo lato server: `client.ts` (connessione unica per processo e tabelle al primo uso), `shared-lists.ts` (le query, testate su PGlite), `watch-dates.ts` (il giorno in cui un film è stato votato, per il Wrapped), `member.ts` (chi è l'utente, chiesto a TMDB), `platforms.ts` e `together.ts` (le piattaforme di ognuno e "Stasera insieme", ADR-0008), `push.ts` (dispositivi e chiavi delle notifiche, ADR-0009). Pagine in `src/app/[locale]/lists/shared/` e `join/[code]`, API in `src/app/api/shared/`.
- `src/components/`: componenti condivisi. Sono client solo quelli che servono (`quick-search`, `search-input`, `language-switcher`, `greeting`, `query-provider`, `account-menu`, `site-nav`, `movie-actions`, `movie-link`, `list-*`, `shared-list-controls`, `first-visit-lily`, `resume-position`). `splash.tsx` mostra il logo solo all'avvio dell'app (cookie di sessione `splashed`: non a ogni cambio pagina, ricaricamento o nuova scheda); `first-visit-lily.tsx` mostra il giglio 3D (three.js, scaricato solo quella volta, `lily-scene.ts`) alla prima apertura su un dispositivo, poi il cookie `welcomed`. Nei test e2e il cookie è già impostato (`playwright.config.ts`); `welcome.spec.ts` lo toglie. `movie-link.tsx` è il collegamento a un film di locandine e righe: tenuto premuto (solo al tocco) apre le azioni rapide, con `MovieActions` e lo stato letto da `GET /api/account/movie/[id]`. Sotto `lg` la navigazione è in `BottomNav` (`site-nav.tsx`, solo le voci con `phone: true`): il `body` lascia lo spazio in basso.
- Notifiche (ADR-0009): `public/sw.js` le mostra, `src/lib/push-server.ts` le manda, `use-push.ts` e `push-settings.tsx` chiedono il permesso, `app-badge.tsx` toglie il pallino all'apertura. `src/app/api/push/christmas` è chiamata dal cron in `vercel.json` il 24 dicembre.
- `e2e/fake-streaming.mjs`: il finto Streaming Availability (porta 3996). "La stella del mattino" lascia Disney+ fra 5 giorni, "Il giardino di sale" è su Netflix da 3 giorni.
- `e2e/fake-tmdb.mjs`: il finto TMDB con film, persone e piattaforme inventati. Ogni nuova chiamata a TMDB va aggiunta qui, con dati inventati. La query `troppe richieste` risponde 429. Parole chiave: "psychological thriller" rende psicologico "Notte d'ottobre" (filtro Psicologico). `append_to_response=credits` aggiunge il cast ai dettagli (Statistiche). Con `with_release_type` e `region`, discover guarda le date di uscita nel paese (per le Uscite). Il login passa dalla sua pagina `/authenticate/{token}` (link Approve e Deny) e ogni login riceve una copia nuova della lista di "Julia", con la sua lista "Halloween". Come TMDB, eliminare una lista risponde 500 anche se la lista è stata eliminata. La pagina di approvazione ha anche "Log in as Marco", un secondo account per le liste condivise; ogni login ha un id di account nuovo. "La stella del mattino" e "Notte d'ottobre" formano la saga 901 ("La saga della notte"), che TMDB restituisce non in ordine di uscita.
