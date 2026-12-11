# CLAUDE.md — Ju see it?

Istruzioni specifiche di questo progetto.

## Cos'è il progetto

Client non ufficiale e complementare di TMDB per seguire i propri film e sapere dove vederli, nato come versione per i film di [Anime Tracker](https://github.com/yvr1x02/anime-tracker). È un **progetto-esercizio per il portfolio**: conta la qualità dell'esecuzione (codice, UX, accessibilità, documentazione), non il numero di funzioni.

Specifica: [docs/SPEC.md](docs/SPEC.md). Piano a milestone: [docs/MILESTONES.md](docs/MILESTONES.md). Decisioni: [docs/adr/](docs/adr/).

## Regole del progetto

- **Una milestone alla volta.** Lavora solo sulla milestone attiva in `docs/MILESTONES.md`; ciò che emerge fuori ambito va annotato nel report, non implementato.
- **La lista vive su TMDB** (ADR-0002): nessun database, nessuna copia locale della lista o dei dati dei film (niente `localStorage`, niente persistenza della cache di TanStack Query). Le preferenze dell'app (piattaforme, paese, lingua) stanno in cookie.
- **Token e segreti.** Il token TMDB dell'utente sta solo nel cookie di sessione `__Host-` `HttpOnly`; la chiave dell'API è solo lato server. Mai il prefisso `NEXT_PUBLIC_`. `.env.example` elenca le variabili in uso.
- **Rispetto dell'API TMDB.** Segui [ADR-0003](docs/adr/0003-dati-cache-limiti.md): cache sul server per i dati uguali per tutti, niente polling, 429 gestiti. Prima di scrivere una chiamata, verifica i campi nello schema OpenAPI invece di indovinarli.
- **Attribuzioni.** Ogni pagina mostra l'avviso TMDB con il logo approvato; dove compaiono le piattaforme, "Dati sulle piattaforme forniti da JustWatch". Immagini dagli URL di TMDB, mai nel repository.
- **Niente uso commerciale.** Nessuna pubblicità, pagamento o raccolta di dati degli utenti.
- **Lingue** (ADR-0004). Interfaccia in italiano, inglese, polacco e spagnolo: ogni nuova stringa entra nei quattro file di traduzione nello stesso commit. Codice, file, identificatori e route in inglese. Documentazione in italiano.
- **Fuso orario.** Date e orari nel fuso del browser; i test usano fusi espliciti.
- **Commit.** Nessuna riga `Co-Authored-By` di Claude nei messaggi di commit.

## Comandi

Da compilare in M0.
