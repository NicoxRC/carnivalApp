# Onde — brand guide

The reference for the app's name, logo, colours, type and voice. The tokens live in
`apps/web/src/app/globals.css`; this file says what they mean and how to use them. Where
this guide and the code disagree, fix one of them in the same PR.

The logo here is a **direction**, not a final drawing: a designer starts from it and
delivers the outlined vectors.

## Name

**Onde** is how people in the street ask *¿dónde?*: «¿Onde va el desfile?» is exactly
the question the app answers. It is written **without an accent**, always with a capital
O, and pronounced *ÓN-de*.

The app is **independent**. It is not Corpocarnaval's app, nor the Centenario edition's,
and nothing in it should suggest otherwise (see "Limits" below).

## Logo

- **The O is a ring with a dot in the middle**: the "you are here" pin, and the head of the
  parade seen from above. The rest of the name is a heavy geometric sans.
- **Wordmark:** `Wordmark` in `apps/web/src/components/Brand.tsx` (CSS `.wordmark`).
  Proportions, relative to the font size: ring 0.72 em wide, ring stroke 0.17 em, dot
  0.21 em.
- **Main version:** white wordmark with a yellow dot on electric blue (the welcome screen).
  Also valid: indigo on sand, indigo on yellow, sand on indigo. One-colour version: ring
  and dot in the same colour.
- **App icon:** indigo ring and magenta dot on yellow (`public/icon.svg`,
  `public/icon-maskable.svg`, PNGs from `npm run icons`; `AppIcon` in `Brand.tsx`).
- **Clear space:** the width of the ring on every side. **Minimum size:** 64 px wide for
  the wordmark, 20 px for the icon.
- **Don't:** stretch, tilt, outline, add shadows or gradients, recolour the dot outside the
  palette, or add an accent to the O.

## Colour

The palette follows the Carnival's own colours, measured from its 2026 imagery.

| Token | Hex | Role |
| --- | --- | --- |
| `ink` | `#161468` | Indigo. Text, logo, dark surfaces. The brand's "black". |
| `paper` / `paper-2` / `paper-3` | `#f4ebdd` / `#ece0cc` / `#f8f2e8` | Sand. Backgrounds. The brand's "white". |
| `brand` | `#2b35de` | Electric blue. Welcome screen, brand surfaces. |
| `middle` | `#fbb724` | Sun yellow. Icon, main call to action on blue, the parade's middle. |
| `head` | `#fd16ba` | Magenta. The parade's head and the logo's dot. One accent per screen. |
| `tail` | `#7e2364` | Plum. The parade's tail. |
| `user` | `#2b35de` | Electric blue. Always and only the person using the app. |
| `head-text` | `#b8008a` | Magenta dark enough for text on sand (5.2:1). |

Map layers that are not the parade: businesses teal `#2fa898`, stages coral `#e43c2f`,
services light indigo `#3b3a7a`. They are told apart from the parade by shape too (rounded
squares, not circles).

**Contrast** (WCAG):

| Pair | Ratio | Use |
| --- | --- | --- |
| Indigo on sand | 13.3 : 1 | Any text |
| Indigo on yellow | 8.9 : 1 | Any text |
| White on electric blue | 7.9 : 1 | Any text |
| Magenta on indigo | 4.5 : 1 | Text, at the limit: large or bold |
| White on magenta | 3.5 : 1 | Large text only |
| Magenta on sand | 3.0 : 1 | Shapes and dots only, **never text** (use `head-text`) |

Magenta and plum are neighbours: they are told apart by lightness and by the head's arrow.
Check any new use with a colour-blindness simulator.

## Type

**Montserrat** (SIL Open Font License), served from `public/fonts/montserrat-latin.woff2`
(variable, weights 400–900, `latin` subset only). Headlines and the wordmark in 900 with
tight tracking (`.display-font`); text and buttons in 400–800.

## Graphic elements

- **The course and its dots** draw the brand: solid line for what the parade has covered,
  dotted line for what is left. Head magenta with an arrow, middle yellow, tail plum,
  "you" blue. Dots carry a white border so they stand out on any background.
- For pieces outside the app (social, store): flat colour, round shapes, sun rays,
  four-point sparkles, and halves (a dark half and a light one: Negros y Blancos). No fine
  lines, no gradients except on the blue background.

## Voice

- **Voseo, always:** «Acercate», «Elegí», «Tocá». Never *tú*.
- **The fact first.** One idea per sentence. Ranges, not false precision: «35–70 min».
  If we don't know, we say so.
- **Pasto slang only in friendly moments**, never in the ETA's numbers, the privacy text
  or an error the person has to act on. Approved so far:
  - «¡aquisito nomás!» when the parade is very close (`today.almost`).
  - «¡Pay!» to thank (`photos.sent`).
- Not to use: words about alcohol, and words that can read as mocking people. Any new word
  is tried with people from Pasto before it goes in.
- **English** keeps the same friendly tone, without slang.

## Limits with the official Carnival brand

- Do not use Corpocarnaval's logo, the «Carnaval de Negros y Blancos» logo, the «100 años»
  mark or its star: they are theirs.
- Do not copy or trace the Carnival's character illustrations: they have an author and
  rights. Our pieces use our own abstract shapes.
- The app's texts already say the course and the schedule are samples, not official. In
  stores and social media, say the app is independent.
