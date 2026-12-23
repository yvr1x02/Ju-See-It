# Ju saw it?

**Provalo online: [juseeit.vercel.app](https://juseeit.vercel.app)**

Client non ufficiale e complementare di [TMDB](https://www.themoviedb.org) per seguire i propri film e sapere **dove vederli**: in ogni scheda, le piattaforme di streaming in Italia (abbonamento, noleggio, acquisto), con in evidenza quelle che si hanno. La lista personale (watchlist, voti, preferiti) è quella dell'account TMDB.

È la versione per i film di [YuSeen](https://github.com/yvr1x02/anime-tracker), prima chiamato Anime Tracker: un progetto-esercizio per il portfolio, dove conta la qualità dell'esecuzione più del numero di funzioni. Interfaccia in italiano, inglese, polacco e spagnolo.

Gli screenshot qui sotto usano i dati inventati dei test, per questo le locandine sono segnaposto.

| Home | Scheda del film | Cosa guardo stasera? | Uscite in Italia | Statistiche |
|---|---|---|---|---|
| ![Home su telefono](docs/screenshots/home-telefono.png) | ![Scheda del film su telefono](docs/screenshots/movie-telefono.png) | ![Cosa guardo stasera su telefono](docs/screenshots/tonight-telefono.png) | ![Uscite su telefono](docs/screenshots/releases-telefono.png) | ![Statistiche su telefono](docs/screenshots/stats-telefono.png) |

![Scheda del film su desktop](docs/screenshots/movie-desktop.png)

## Cosa fa

- **Dove vederlo in Italia:** in ogni scheda le piattaforme in abbonamento, gratis, a noleggio e in acquisto, con le tue in evidenza; link agli orari dei cinema quando il film è in sala.
- **La mia lista** sull'account TMDB: da vedere, visti con il voto, preferiti. La lista resta su TMDB.
- **Scadenze e novità:** in Home, i film delle tue liste che stanno per lasciare una delle tue piattaforme e quelli appena arrivati ([ADR-0006](docs/adr/0006-date-piattaforme.md)).
- **Liste condivise:** una lista da riempire in due, ognuno con il suo account TMDB, con un link d'invito e un pallino quando l'altra persona aggiunge un film. Sta in un database (Neon), solo con gli id dei film ([ADR-0005](docs/adr/0005-liste-condivise.md)), insieme al giorno in cui ogni film è stato votato, per il Wrapped ([ADR-0007](docs/adr/0007-date-dei-visti.md)), e alle piattaforme di ognuno per "Stasera insieme" ([ADR-0008](docs/adr/0008-piattaforme-in-comune.md)).
- **Ricerca** mentre scrivi, per titolo, regista o attore, con i filtri (genere, decennio, voto, piattaforme) in un pannello che si apre.
- **Cosa guardo stasera?** Tre proposte dalla watchlist per il tempo che hai, e un film a caso con gli stessi filtri. Con **Stasera insieme** le proposte vengono dalla lista condivisa, anche solo sulle piattaforme che avete in comune.
- **Tieni premuto** su una locandina, dal telefono, per segnare un film visto o da vedere senza aprirne la pagina.
- **Riprendi da dove eri:** riaprendo l'app torni alla pagina e al punto in cui l'avevi lasciata.
- **Uscite in Italia:** al cinema e in digitale, tutta la settimana, fino a 12 settimane avanti.
- **Statistiche** dai film visti: ore, voti, generi, decenni, registi e attori, e quale abbonamento conviene per la watchlist.
- Pensata prima per il telefono; accessibile (WCAG 2.2 AA, controllata con axe in ogni pagina); quattro lingue.

## Sul telefono, come un'app

Il sito si installa sulla schermata Home e si apre a tutto schermo, senza la barra del browser:

- **iPhone (Safari):** tasto Condividi → *Aggiungi alla schermata Home*.
- **Android (Chrome):** menu ⋮ → *Installa app* (o *Aggiungi a schermata Home*).

Nome, icona e colori stanno in `src/app/manifest.ts` e `public/icons/`.

## Com'è fatto

Next.js (App Router), React 19, TypeScript, Tailwind CSS v4, TanStack Query e next-intl. Il client di TMDB ha i tipi generati dallo schema OpenAPI ufficiale. Vitest per la logica e per le query (su un Postgres in memoria), Playwright con axe per le pagine.

## Come avviarlo

Serve Node 22.

```bash
npm ci
cp .env.example .env.local   # poi il token di lettura di TMDB in TMDB_API_READ_TOKEN
npm run dev                  # http://localhost:3000
```

Basta il token di TMDB. Le altre variabili accendono una funzione ciascuna, e senza il resto funziona: `DATABASE_URL` (Postgres, per le liste condivise) e `STREAMING_AVAILABILITY_API_KEY` (per scadenze e novità).

I comandi di lint, tipi e test sono in [CLAUDE.md](CLAUDE.md#comandi). I test end-to-end girano su un finto TMDB locale, senza token.

## Documentazione

- [Specifica](docs/SPEC.md): cosa fa l'app, schermata per schermata.
- [Milestone](docs/MILESTONES.md): il piano di lavoro, con l'esito di ognuna.
- [Direzione visiva](docs/DESIGN.md): palette, font e componenti.
- Decisioni: [ADR-0001](docs/adr/0001-stack.md) stack, [ADR-0002](docs/adr/0002-lista-su-tmdb.md) lista su TMDB, [ADR-0003](docs/adr/0003-dati-cache-limiti.md) richieste, cache e limiti, [ADR-0004](docs/adr/0004-lingue-e-paesi.md) lingue e paesi, [ADR-0005](docs/adr/0005-liste-condivise.md) liste condivise, [ADR-0006](docs/adr/0006-date-piattaforme.md) scadenze e novità, [ADR-0007](docs/adr/0007-date-dei-visti.md) data dei film visti, [ADR-0008](docs/adr/0008-piattaforme-in-comune.md) piattaforme in comune, [ADR-0009](docs/adr/0009-notifiche.md) notifiche.

---

This product uses the TMDB API but is not endorsed or certified by TMDB. Dati sulle piattaforme forniti da [JustWatch](https://www.justwatch.com); date di arrivo e scadenza da [Streaming Availability](https://www.movieofthenight.com/about/api).
