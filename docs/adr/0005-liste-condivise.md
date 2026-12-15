# ADR-0005 — Liste condivise in un database Neon

**Stato:** accettato
**Data:** 2026-12-15

## Contesto

Richiesta dell'utente del 2026-12-15: una lista "Da vedere" da riempire in due, ognuno con il proprio account TMDB, a cui si entra con un link d'invito. Le liste di TMDB hanno un solo proprietario e l'API non permette a un altro account di modificarle, quindi con la sola TMDB ([ADR-0002](0002-lista-su-tmdb.md)) non si può fare. Serve un posto dell'app dove tenere chi sta in quale lista e quali film ci sono.

L'utente chiede un database che **non vada in pausa né scada** se non lo si usa per un po'. Piani gratuiti confrontati il 2026-12-15:

| Servizio | Cosa succede senza uso | Nota |
|---|---|---|
| **Neon** (Postgres) | Il calcolo si ferma dopo 5 minuti e riparte da solo alla prima richiesta; i dati restano | [Free plan](https://neon.com/docs/introduction/free-plan): 0,5 GB, 100 ore di calcolo al mese per progetto |
| Supabase (Postgres) | Il progetto va in pausa dopo 7 giorni; si riavvia a mano | |
| Turso (SQLite) | Il database viene archiviato dopo 10 giorni | [CLI](https://docs.turso.tech/cli/group/unarchive) |
| Upstash (Redis) | Il database viene cancellato dopo circa 30 giorni senza richieste | [FAQ](https://upstash.com/docs/redis/help/faq) |

## Decisione

Scelta dell'utente del 2026-12-15: **Neon**, collegato al progetto Vercel da Storage (che imposta `DATABASE_URL`).

- **Solo le liste condivise** stanno nel database. La lista personale (Da vedere, Visti, Preferiti, Le tue liste) resta su TMDB come in ADR-0002.
- **Dati salvati:** per ogni lista il nome e il codice d'invito; per ogni persona l'id dell'account TMDB e il nome che mostra su TMDB (per "Aggiunto da Julia"); per ogni film solo l'id TMDB, chi l'ha aggiunto e quando. Titoli, locandine e il resto si leggono da TMDB con la cache condivisa ([ADR-0003](0003-dati-cache-limiti.md)), con la stessa richiesta di "Stasera". Nessun token o sessione nel database.
- **Chi è chi:** l'id dell'account nel cookie di sessione potrebbe essere modificato da chi possiede il cookie, quindi non basta. Il server chiede a TMDB di chi è la sessione (`/3/account`) e lo ricorda in memoria per 5 minuti (`src/lib/db/member.ts`), mai su disco.
- **Invito:** un link con un codice casuale di 16 byte (`/[lang]/join/{codice}`). Chi lo apre vede il nome della lista e chi c'è; dopo il login con TMDB entra con un clic. "Nuovo link" cambia il codice e il vecchio smette di funzionare. Chi non è nella lista riceve 404, mai il contenuto.
- **Uscire:** chi esce sparisce dalla lista e dai film che aveva aggiunto (restano agli altri senza il suo nome); l'ultima persona che esce elimina la lista.
- **Limiti** (`src/lib/shared-lists.ts`): 10 persone per lista, 20 liste condivise per account, 500 film per lista, 20 film per pagina.
- **Tabelle** create dall'app al primo uso (`create table if not exists`, `src/lib/db/schema.ts`): niente migrazioni da lanciare a mano.
- **Driver:** `postgres` (postgres.js) via TCP con l'indirizzo "pooled" di Neon e `prepare: false` (PgBouncer in modalità transaction). Lo stesso codice gira nei test su PGlite, un Postgres in memoria raggiunto via socket.
- **Senza `DATABASE_URL`** l'app funziona come prima: la scheda del film non mostra le liste condivise e la loro pagina dice che non sono attive.

## Conseguenze

- Dopo una pausa di Neon la prima richiesta aspetta il risveglio (di solito meno di un secondo).
- L'app ora ha dati suoi da custodire: se il database si perde, si perdono le liste condivise (non la lista TMDB di nessuno). Neon tiene un giorno di ripristino sul piano gratuito.
- I test end-to-end avviano anche `e2e/fake-db.mjs` (PGlite, porta 3997). PGlite accetta una connessione alla volta: i test impostano `DATABASE_POOL_MAX=1`.
