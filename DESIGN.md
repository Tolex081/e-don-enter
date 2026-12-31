# Design

The look is a **market umbrella** over a street stall: bright panels above, clear daylight below. Shade also means cover, which suits private payments.

## Colours

| Name | Value | Use |
|---|---|---|
| Cobalt | `#2340e0` | Owner's screens, the logo |
| Pink | `#d3127a` | Attendant's screens |
| Orange | `#ff8a1f`, with dark text | Customer's screens |
| Turquoise | `#17c3ce` | Umbrella panels, attendant badges |
| Sun | `#ffc629` | The coin, "can see" icons |
| Ink | `#17123f` | Text, the strip at the top |

**Green, amber and red mean payment status and nothing else.** Green is only ever "paid".
While a sale is waiting, the umbrella's edge is many colours. When there is an answer, the whole screen takes that one colour.

## Type

- **Ojuju** 800 for big words only: screen titles, "E Don Enter", "E don enter!". Never for amounts or anything small.
- **Atkinson Hyperlegible Next** for everything else, including every amount.

## Logo

The letter E, open like a doorway, with a coin going in. It reads as "E" and as "it has entered".
The master is `public/icon.svg`, and `src/ui/Logo.tsx` must match it. After changing it, run `node brand/make-icons.mjs`
to redraw the favicon, phone icons and share picture. Don't recolour it, or put it on a cobalt background.

## Movement

- Home: the coin rolls into the E once.
- Paid: the shade slides away and the green answer is underneath.
- Both are switched off for people who ask their phone for less movement.
