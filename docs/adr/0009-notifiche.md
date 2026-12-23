# ADR-0009 — Notifiche sul telefono

**Stato:** accettato
**Data:** 2026-12-23

## Contesto

Richiesta dell'utente del 2026-12-23: a Natale Julia, che ha un iPhone, riceve una notifica vera, con il pallino sull'icona dell'app, che la porta al giglio di Natale. Su iPhone le notifiche web esistono da iOS 16.4, solo per l'app aggiunta alla schermata Home e solo dopo un sì dato toccando un pulsante; il pallino segue lo stesso permesso, e ogni messaggio deve mostrare una notifica visibile.

## Decisione

- **Web Push standard**, con la libreria `web-push` e un service worker (`public/sw.js`) che fa solo questo: nessuna cache e nessun `fetch`, quindi pagine e dati non ci passano.
- **La domanda** ("Vuoi le notifiche?") compare nella Home dell'app installata, a chi è collegato, finché non si risponde. Poi si cambia idea in Preferenze → Notifiche. Non parla di sorprese. Appena si accetta arriva una prima notifica di conferma.
- **Una quarta eccezione ad ADR-0002**, nello stesso database Neon: `push_subscriptions` con indirizzo e chiavi del dispositivo dati dal browser, id dell'account TMDB, lingua e anno dell'ultima notifica di Natale. L'account si chiede a TMDB (`verifiedMember`).
- **Le chiavi VAPID** le crea l'app la prima volta e restano in `push_keys`: niente da impostare su Vercel. Chi può leggere il database potrebbe firmare notifiche al posto dell'app; è lo stesso livello di fiducia di `DATABASE_URL`, accettabile per un'app personale.
- **Il server scrive solo ai servizi push dei browser** (Apple, Google, Mozilla, Microsoft): un indirizzo diverso viene rifiutato.
- **L'invio di Natale** parte dal cron di Vercel (`vercel.json`) il 24 dicembre tra le 9:00 e le 9:59, ora italiana (il piano gratuito garantisce solo l'ora). Altri due passaggi, alle 11 e alle 13, recuperano chi non l'ha ricevuta. Ogni dispositivo la riceve una volta all'anno, e mai dopo il 25.
- **`CRON_SECRET` è facoltativo:** chiamare l'indirizzo da fuori non può fare niente che il cron non farebbe comunque. Se è impostato, viene controllato.
- **Toccando la notifica** si passa da `/api/push/open`, che toglie il cookie `christmas`: il giglio si apre anche a chi l'aveva già visto quel giorno.
- **Aprendo l'app** il pallino e le notifiche ancora visibili spariscono.

## Conseguenze

- La notifica arriva a tutti i dispositivi che hanno accettato, non solo a Julia.
- Il cron funziona solo sulla versione in produzione, non nelle anteprime.
- Uscire dall'account non spegne le notifiche del dispositivo: si spengono dalle Preferenze o dalle impostazioni del telefono.
- Le novità delle liste condivise potrebbero usare la stessa strada, ma non sono in questa decisione.
