# DESIGN — Orchidea, oliva e ruggine

**Stato:** proposta del 2026-12-11, dalle due moodboard scelte dall'utente ("Green and purple" e un collage con Pantone Avocado Oil, Plummed Depths, Green Envy, Red Riding Hood, Rust e Tyrian Purple). Anteprima: [canvas delle palette](https://claude.ai/artifact/LoNgj8tYrssQ8rUqkU8T87) (artboard "Scelta: Orchidea, oliva e ruggine").

## Principi

- **Botanico e scuro:** fondo prugna quasi nero, come le orchidee della moodboard; verde oliva e pistacchio come contrappunto; il fucsia vino per le azioni; ruggine e ambra come accento caldo.
- **Il pistacchio vuol dire "è tuo":** le piattaforme che l'utente ha, le proposte che può vedere subito, il focus da tastiera.
- **Locandine protagoniste:** le immagini di TMDB portano il colore; l'interfaccia intorno resta calma.
- Si distingue da Anime Tracker ("Notte di Tokyo", viola e rosa neon) pur condividendo la struttura.

## Palette

Tema unico scuro (`color-scheme: dark`). Il tema chiaro è fuori dalla v1. Contrasti calcolati con la formula WCAG 2.2 sui valori esatti.

| Token | Hex | Uso |
|---|---|---|
| `bg` | `#140A12` | Fondo della pagina |
| `surface` | `#20111C` | Card, pannelli |
| `raised` | `#2E1828` | Menu, campi, chip neutri, skeleton, locandina mancante |
| `border` | `#4A2A40` | Separatori decorativi |
| `border-strong` | `#8A6A80` | Bordi che identificano un controllo |
| `ink` | `#F3ECEF` | Testo principale, filtro attivo |
| `ink-muted` | `#C3AFBC` | Metadati, testo secondario |
| `wine` | `#9B0047` | Fondo dei pulsanti principali (Pantone 221 C), sempre con testo `#FFFFFF` |
| `fuchsia` | `#EE5A92` | Link nel testo, accenti in testo, badge "al cinema" (con testo `bg`) |
| `olive` | `#5A5E27` | Chip delle piattaforme non possedute in abbonamento, superfici d'accento (con testo `ink`) |
| `pistachio` | `#B7C46A` | Le tue piattaforme, "puoi vederlo stasera", anello di focus |
| `sage` | `#A9B89A` | Testo secondario "verde" (noleggio, gratis) |
| `plum` | `#6B2A55` | Plummed Depths: voce attiva della navigazione, chip selezionati (con testo `ink`) |
| `crimson` | `#551C25` | Red Riding Hood: fondi d'evidenza (film in evidenza, gradienti delle locandine mancanti), con testo `ink` |
| `rust` | `#B5502A` | Rust: pulsanti secondari colorati (Trailer), sempre con testo `#FFFFFF` |
| `amber` | `#E8973A` | Voti (★), badge "al cinema", avvisi; in testo o come fondo con `on-accent` |
| `on-accent` | `#140A12` | Testo sopra pistacchio, fucsia, salvia, ambra e `ink` |

Stati (errori, avvisi, conferme) da definire in M0, verificandone il contrasto.

### Contrasti verificati

| Coppia | Rapporto |
|---|---|
| `ink` su `bg` / `surface` / `raised` | 16,7 / 15,6 / 14,1 |
| `ink-muted` su `bg` / `surface` / `raised` | 9,4 / 8,8 / 8,0 |
| `fuchsia` su `bg` / `surface` / `raised` | 6,0 / 5,6 / 5,1 |
| `pistachio` su `bg` / `surface` / `raised` | 10,3 / 9,6 / 8,7 |
| `sage` su `bg` / `surface` / `raised` | 9,3 / 8,6 / 7,8 |
| `#FFFFFF` su `wine` | 8,5 |
| `ink` su `olive` | 5,9 |
| `on-accent` su `pistachio` / `fuchsia` | 10,3 / 6,0 |
| `amber` su `bg` / `surface` / `raised` | 8,2 / 7,7 / 7,0 |
| `#FFFFFF` su `rust` | 5,1 |
| `ink` su `plum` / `crimson` | 8,7 / 11,4 |
| `on-accent` su `amber` | 8,2 |
| `border-strong` su `surface` (non testo, minimo 3:1) | 3,9 |

### Regole per gli accenti

- `wine`, `rust`, `plum` e `crimson` non si usano mai come colore di testo su fondo scuro: solo come fondi, con testo chiaro.
- Un solo pulsante `wine` per schermata (l'azione principale); `rust` per l'azione secondaria colorata.
- `olive` non si usa come colore di testo: solo come fondo, con `ink`.
- Il pistacchio non porta da solo un'informazione: "è tra le tue" è anche scritto, con il segno ✓.

## Tipografia

- **Titoli:** Fraunces (600, 700), serif con tagli morbidi, in tono con la moodboard.
- **Testo:** Inter (400, 600, 700).
- Entrambi supportano i caratteri polacchi e spagnoli (da verificare in M0 sui sottoinsiemi `latin-ext`).
- Scala fluida, componenti, movimento e budget di prestazioni: si riprendono da Anime Tracker in M0 e si adattano.

## Risposta al tocco

- Ogni tocco su un link o un invio di ricerca accende subito una barra fucsia in alto (`navigation-feedback.tsx`), finché arriva la pagina; la voce toccata della barra in basso mostra una linea pistacchio.
- Tasti, chip, card e voci della barra hanno uno stato premuto (`:active`); niente lampo grigio di iOS.
- "Da vedere" e "Preferito" cambiano subito e tornano indietro se TMDB rifiuta.
- Le ricerche e Stasera usano `next/form`: navigazione nell'app, non ricarica della pagina.
- Scheletri (`loading.tsx`) solo dove la pagina non chiama `notFound()`: La mia lista e Uscite. Statistiche ha il suo.
- Ritorno in alto: tasto "Torna su" dopo uno schermo e mezzo; toccare la voce della sezione in cui si è riporta in cima.
- Con la tastiera aperta (puntatore touch) la barra in basso si nasconde.

## Componenti (passata di stile, M7)

Classi comuni in `src/app/globals.css` (`@utility`), da usare invece di ripetere le classi di Tailwind:

| Classe | Aspetto | Quando |
|---|---|---|
| `btn btn-primary` | Fondo `wine`, testo bianco | L'azione principale della schermata (una sola) |
| `btn btn-accent` | Fondo `rust`, testo bianco | L'azione secondaria colorata (Stasera, Trailer, Un film a caso) |
| `btn btn-outline` | Bordo `border-strong`, fondo `raised` al passaggio | Le altre azioni |
| `chip` | Pillola con bordo; scelta = fondo `plum` | Schede, filtri e opzioni: diventa scelta da sola con `aria-current` o con un `input` spuntato dentro |

- I pulsanti si schiacciano appena (`scale(0.97)`) quando li premi, solo se il sistema non chiede meno movimento.
- Le informazioni non hanno l'aspetto di un controllo: le date d'uscita sulla scheda sono righe con l'icona del calendario, non pillole.
- Barre delle Statistiche: `fuchsia`; `pistachio` solo per le tue piattaforme, scritte anche con "(tua)".
- La Home ha una sola azione, "Cosa guardo stasera?", larga quanto lo schermo su telefono.

## Impaginazione su telefono (2026-12-23)

- **Titolo nella barra in alto** (`site-header.tsx`) al posto del logo in La mia lista, Stasera e Statistiche: i film iniziano più in alto. L'`h1` resta nella pagina per i lettori di schermo (`max-sm:sr-only`). La Ricerca su telefono non ha la barra: comincia dal suo campo.
- **Tre locandine per riga** (`compact` in `MovieGrid`, `MovieRow` e `MovieCard`) nelle pagine riviste. Uscite, Persona e le singole liste restano a due, per scelta dell'utente.
- **Azioni del film** come quattro riquadri uguali: Da vedere, Preferito, Visto (il menu ★ del voto) e Liste, che apre le liste sotto.
- **Niente comandi sopra le locandine**: in La mia lista la ✕ compare solo dopo "Modifica".
