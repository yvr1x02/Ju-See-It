# ADR-0008 — Le piattaforme di ognuno nel database, per "Stasera insieme"

**Stato:** accettato
**Data:** 2026-12-16

## Contesto

Richiesta dell'utente del 2026-12-16: "Stasera insieme", un "Cosa guardo stasera?" che pesca solo dalla lista condivisa ([ADR-0005](0005-liste-condivise.md)) e dalle piattaforme che hanno tutti quelli della lista. Le piattaforme sono una preferenza in un cookie ([ADR-0002](0002-lista-su-tmdb.md)): il server vede solo quelle di chi apre la pagina, mai quelle dell'altra persona.

## Decisione

- Una terza eccezione ad ADR-0002, nello stesso database Neon: la tabella `account_platforms` con **id dell'account TMDB e id delle piattaforme** (gli id dei provider di TMDB), niente altro.
- **Il cookie resta la fonte.** Il database ne tiene una copia, scritta quando si salvano le piattaforme nelle Preferenze (se si è collegati) e ogni volta che si apre Stasera da collegati, così vale anche per chi le aveva scelte prima di questa modifica. Una copia uguale non riscrive la riga.
- **Piattaforme in comune** (`commonPlatforms` in `src/lib/tonight.ts`): quelle che hanno tutti quelli della lista. Chi non ne ha ancora scelte non conta (la pagina lo dice), così le piattaforme di uno valgono finché l'altro non sceglie le sue.
- **Chi è chi:** l'account si chiede a TMDB (`verifiedMember`), mai dall'id nel cookie.
- **Senza `DATABASE_URL`** o senza liste condivise la scelta "Stasera insieme" non compare e Stasera funziona come prima.

## Conseguenze

- Chi è in una lista condivisa vede quali piattaforme hanno in comune con gli altri (non l'elenco completo delle loro).
- Cambiare le piattaforme senza essere collegati aggiorna solo il cookie; la copia si allinea alla prossima apertura di Stasera da collegati.
