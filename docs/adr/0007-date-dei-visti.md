# ADR-0007 — Il giorno in cui un film è stato visto, nel database Neon

**Stato:** accettato
**Data:** 2026-12-16

## Contesto

Per la fine del 2027 è previsto un **Wrapped** annuale: film visti nell'anno, ore passate davanti allo schermo, genere preferito, voto medio. "Visto" vuol dire votato su TMDB ([ADR-0002](0002-lista-su-tmdb.md)), ma TMDB conserva solo il voto, non il giorno in cui è stato dato: dalla lista dei Visti non si può sapere quali film sono del 2027. Il giorno va quindi salvato dall'app nel momento in cui si vota, e deve partire prima di gennaio 2027 (richiesta dell'utente del 2026-12-16).

## Decisione

- Una seconda eccezione ad ADR-0002, nello stesso database Neon delle liste condivise ([ADR-0005](0005-liste-condivise.md)): la tabella `watched_movies` con **id dell'account TMDB, id del film e momento** in cui è stato segnato visto. Niente titoli, durate o generi: per il Wrapped si leggeranno da TMDB con la cache condivisa ([ADR-0003](0003-dati-cache-limiti.md)), come per le liste condivise.
- **Quando:** al primo voto di un film (dal menu ★ della scheda o dal tocco prolungato su una locandina), da `POST /api/account/movie/{id}`. Cambiare il voto non sposta la data, così un film visto anni fa e rivotato non finisce nell'anno nuovo; togliere il voto (anche da "Rimuovi" nei Visti) cancella la data. La regola è `watchDateChange` in `src/lib/watch-dates.ts`.
- **Dopo la risposta** (`after()` di Next.js): il voto è già su TMDB, quindi un database addormentato o assente non rallenta né fa fallire il voto; un errore finisce solo nei log.
- **Chi è chi:** l'account si chiede a TMDB (`verifiedMember`), mai dall'id nel cookie.
- **Senza `DATABASE_URL`** non si salva nulla e il voto funziona come prima.
- Un film ha una sola data (TMDB ha un solo voto per film): le visioni ripetute non si contano.

## Conseguenze

- I film votati prima di questa modifica non hanno una data: il Wrapped 2027 conterà solo quelli votati dal rilascio in poi, che è ciò che serve.
- Se il database si perde, si perdono le date (non i voti, che restano su TMDB).
