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

## Cloth

Each person's coloured top is printed like market cloth, in a slightly darker shade of its own colour, so words stay easy to read:
rings for the owner, diamonds for the attendant, leaves for the customer (`src/ui/cloth-*.svg`, drawn for this app).

## Home page

The umbrella opens over three phones, and the visitor plays the customer: press Pay, and the attendant's phone turns green while
the owner's total stays out of the attendant's sight. Then the problem, how a sale goes (three umbrella panels), the wallet
comparison, what AnomaPay does, and a way in. Amounts are examples and it says so.

## Parts

- **Keypad:** three umbrella panels (orange, sun, turquoise) with dark numbers. A real keyboard works too.
- **Owner's tabs:** Sales, Attendants, Prices, at the bottom. A small count marks a tab that needs a look.
- **Close of day:** one strip of awning for each attendant, in their badge colour, with the total in ink.
- **Receipt:** paper torn from a till roll.

## Type

- **Ojuju** 800 for big words only: screen titles, the home page's section headings, "E Don Enter", "E don enter!". Never for amounts or anything small.
- **Atkinson Hyperlegible Next** for everything else, including every amount.

## Logo

The letter E, open like a doorway, with a coin going in. It reads as "E" and as "it has entered".
The master is `public/icon.svg`, and `src/ui/Logo.tsx` must match it. After changing it, run `node brand/make-icons.mjs`
to redraw the favicon, phone icons and share picture. Don't recolour it, or put it on a cobalt background.

## Movement

- Home: the coin rolls into the E once.
- Paid: the shade slides away, the logo's coin drops in with a tick on it, and scraps of the umbrella fly up. Only once, and only
  if someone was watching when the money landed.
- Receipt: it prints from the top down.
- All are switched off for people who ask their phone for less movement.
