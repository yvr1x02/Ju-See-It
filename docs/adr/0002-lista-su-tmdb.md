# ADR-0002 — La lista vive sull'account TMDB

**Stato:** accettato; per le sole liste condivise vale [ADR-0005](0005-liste-condivise.md)
**Data:** 2026-12-11

## Contesto

Anime Tracker non ha database: la lista vive sull'account AniList dell'utente (ADR-0004 di Anime Tracker). Per i film servono catalogo, disponibilità sulle piattaforme e una lista personale. Le strade valutate il 2026-12-11:

| Opzione | Pro | Contro |
|---|---|---|
| **Account TMDB** | Una sola fonte e un solo login; niente database; watchlist, voti e preferiti dall'API | Niente stati "Visto senza voto", note o date di visione |
| Trakt + TMDB | Cronologia con date di visione, rewatch | Due login e due API; dal 2025 gli utenti gratis hanno watchlist e collezione limitate a 100 elementi |
| Database proprio | Controllo totale | Account, privacy, backup: cambia la filosofia del progetto |

## Decisione

Scelta dell'utente del 2026-12-11: **account TMDB**.

- La lista dell'utente esiste solo sul suo account TMDB: **watchlist** ("Da vedere"), **voti** ("Visto", con il voto da 0,5 a 10) e **preferiti** ("Preferito"). L'app la mostra e la modifica, senza copie sul server o nel browser, oltre alla cache temporanea delle risposte.
- **Login** con l'autenticazione utente di TMDB, gestita dal server Next.js. Il token resta in un cookie `__Host-` `HttpOnly`, `Secure`, `SameSite=Lax`; non arriva mai al JavaScript della pagina, agli indirizzi o ai log. Le modifiche passano da Route Handler che controllano l'`Origin`, come in Anime Tracker.
- **Preferenze dell'app** (piattaforme possedute, paese, lingua) non sono dati di TMDB: stanno in cookie normali, anche senza login.
- **Attribuzione:** "This product uses the TMDB API but is not endorsed or certified by TMDB" e "Dati sulle piattaforme forniti da JustWatch". Dal 2026-12-14 (scelta dell'utente: app personale) stanno una volta sola nella sezione "Crediti" delle Preferenze, che la FAQ di TMDB ammette ("About" o "Credits"), invece che in un footer su ogni pagina.
- **Nessun uso commerciale**, condizione per l'uso gratuito dell'API.

## Da verificare in M2, sulle API vere

- Il flusso di login: autenticazione v4 (request token con `redirect_to`, approvazione su themoviedb.org, access token) o sessione v3, e quale delle due accettano gli endpoint di scrittura (watchlist, voto, preferiti).
- Durata del token e logout.
- Se le liste dei voti e della watchlist danno la data, utile per "visto di recente" e "nella tua watchlist da 5 mesi".
- Se esiste una lista pubblica TMDB adatta alla modalità demo.

## Esito delle verifiche (M2, 2026-12-11)

- **Login con la sessione v3**, sullo schema OpenAPI e sulla [guida di TMDB](https://developer.themoviedb.org/reference/authentication-how-do-i-generate-a-session-id): `/3/authentication/token/new` (token valido 60 minuti), approvazione su `https://www.themoviedb.org/authenticate/{token}?redirect_to=…`, poi `/3/authentication/session/new`. Gli endpoint di scrittura v3 (watchlist, preferiti, voto) accettano il `session_id`, quindi la v4 non serve.
- **Cookie:** `__Host-session` con `id-account.session-id`, `HttpOnly`, `Secure`, `SameSite=Lax`, 90 giorni (la sessione TMDB non scade da sola). Il logout la cancella anche su TMDB (`DELETE /3/authentication/session`). Se TMDB risponde 401 la pagina chiede di accedere di nuovo.
- **Origin:** logout e modifiche (`/api/auth/logout`, `/api/account/movie/[id]`) rifiutano con 403 le richieste senza `Origin` o da un altro sito. Il ritorno dopo il login accetta solo un percorso dell'app nella stessa lingua.
- **Date:** le liste v3 non danno la data di aggiunta né del voto. Restano solo l'ordine (`sort_by=created_at.desc`): "nella tua watchlist da 5 mesi" e "visto di recente" non sono possibili con la v3 (SPEC, Cosa guardo stasera?).
- **Demo:** `/3/list/{id}` dà una lista pubblica a chiunque abbia il token dell'app. L'id si sceglie con `TMDB_DEMO_LIST_ID`; senza, la pagina dice che la demo non è configurata.
- **Nessuna cache condivisa** per i dati dell'utente: `tmdbUserClient()` usa `cache: "no-store"`.

## Conseguenze

- "Segna come visto" chiede un voto: TMDB non ha "visto senza voto".
- Note e date di visione sono fuori dalla v1.
- Statistiche e "Cosa guardo stasera?" hanno bisogno di durata, regista e cast, che le liste TMDB non portano: vanno letti dal dettaglio di ogni film, con la cache del server ([ADR-0003](0003-dati-cache-limiti.md)).
