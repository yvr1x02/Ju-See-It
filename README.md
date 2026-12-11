# Ju see it?

Client non ufficiale e complementare di [TMDB](https://www.themoviedb.org) per seguire i propri film e sapere **dove vederli**: in ogni scheda, le piattaforme di streaming del proprio paese (abbonamento, noleggio, acquisto), con in evidenza quelle che si hanno. La lista personale (watchlist, voti, preferiti) è quella dell'account TMDB.

È la versione per i film di [Anime Tracker](https://github.com/yvr1x02/anime-tracker): un progetto-esercizio per il portfolio, dove conta la qualità dell'esecuzione più del numero di funzioni. Interfaccia in italiano, inglese, polacco e spagnolo.

**Stato:** M0 (fondamenta). Milestone attiva: M0.

## Come avviarlo

Serve Node 22.

```bash
npm ci
cp .env.example .env.local   # poi il token di lettura di TMDB in TMDB_API_READ_TOKEN
npm run dev                  # http://localhost:3000
```

I comandi di lint, tipi e test sono in [CLAUDE.md](CLAUDE.md#comandi).

## Documentazione

- [Specifica](docs/SPEC.md): cosa fa l'app, schermata per schermata.
- [Milestone](docs/MILESTONES.md): il piano di lavoro, da M0 a M8.
- Decisioni: [ADR-0001](docs/adr/0001-stack.md) stack, [ADR-0002](docs/adr/0002-lista-su-tmdb.md) lista su TMDB, [ADR-0003](docs/adr/0003-dati-cache-limiti.md) richieste, cache e limiti, [ADR-0004](docs/adr/0004-lingue-e-paesi.md) lingue e paesi.

---

This product uses the TMDB API but is not endorsed or certified by TMDB. Dati sulle piattaforme forniti da [JustWatch](https://www.justwatch.com). Nessun uso commerciale.
