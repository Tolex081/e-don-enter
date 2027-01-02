# E Don Enter

*Your staff can confirm the payment without seeing your money.*

A payment checker for shops that accept USDT or USDC through AnomaPay. An attendant
starts a sale, the customer pays privately, and the attendant's screen says "E don enter!"
The attendant never sees the owner's balance or other sales and cannot spend.

Deadline: 15 January 2027, 23:59 UTC. Track: AnomaPay - Onchain Privacy Made Easy.

## Phases

Each phase ends with something to try. The next one starts after you approve it.

### Phase 1: Prove it can work (1-2 Jan)
- [x] Create the project and install the AnomaPay SDK
- [x] Offline: one private address per sale
- [x] Offline: watch keys read the exact amount and token for one sale only
- [x] Offline: watch keys do not include the spending keys
- [x] Find AnomaPay's live contracts and services on BNB Chain (not confirmed by the AnomaPay team)
- [x] Live: read real AnomaPay notes straight from BNB Chain, without registering any key
- [ ] Live: one tiny real payment on BNB Chain; note the time and the fee
- [ ] Search for direct competitors

### Phase 2: Attendant and owner screens (3-5 Jan)
- [x] Owner: create a shop, prepare sale addresses, get an attendant link
- [x] Attendant: type an amount, show a QR code, "Has it entered?" then "E don enter!"
- [x] Payment check follows the rules below, with a test for every row
- [x] Owner: list of sales, with short and extra payments marked
- [x] Owner: "addresses left" count per attendant, a low warning, and a top-up button
- [x] Payments sit behind one small module, so a clearly labelled demo mode can stand in

### Phase 3: Customer payment page (6-8 Jan)
- [x] "Who can see what" screen before paying
- [x] Customer page works with pretend payments
- [x] Customer page opens AnomaPay's own app with the shop, token and amount filled in
- [ ] One real payment made that way (needs a person with an AnomaPay account)
- [x] Short, extra, late and failed payment messages
- [x] Owner: show the fee (pretend for now) and ask before gathering sale money into one balance

### Phase 4: Real test and fixes (9-11 Jan)
- [x] Real mode at `/`, demo at `/demo/`, with separate data
- [x] 12 words bring back a lost shop
- [x] Owner collects each sale's money through AnomaPay's claim page (built, not yet tried with money)
- [x] Owner, attendant and customer on separate phones (tested as separate phones in Chrome)
- [ ] Try it on real phones
- [ ] Full sale on BNB Chain with small real money
- [ ] Try it with one real shop or P2P desk
- [x] Rework the server to run on Vercel with a Turso database
- [x] Put the site online: https://e-don-enter.vercel.app (Vercel and Turso, both free plans, Ireland)
- [x] Fix: the online copy of the chain could get stuck after a quiet spell (found and fixed 1 January)
- [ ] Security check

### Added on 1 January
- [x] Compare an ordinary wallet with E Don Enter
- [x] Prices in naira and other currencies (paid in USDT or USDC)
- [x] Stop an attendant, or make a new link
- [x] Receipt
- [x] Spoken "E don enter!" (the phone's own voice; no recordings yet)
- [x] Close of day
- [x] Live progress while waiting

### Added on 2 January
- [x] Picture code: six market pictures instead of a QR code
- [x] Send the payment link to a customer who isn't in the shop (works for 24 hours)
- [x] Leave a sale waiting and serve the next customer
- [x] A paid or cancelled sale's link says so
- [ ] Ask someone outside to review the picture code's key exchange

### Phase 5: Submit (12-14 Jan)
- [x] README
- [x] Public code link: https://github.com/Tolex081/e-don-enter
- [x] Video pitch and a short ad (made, not yet posted)
- [ ] X post
- [ ] HackQuest submission, with 15 Jan left spare

## Payment check rules

Compare whole token units, never rounded decimals. Count only settled payments of the
right token contract on the right chain. Add up all payments to the sale's address.

| What arrived (sale is 25 USDT) | Attendant sees |
|---|---|
| Nothing yet | Grey: "Has it entered?" |
| 20 USDT | Amber: "Only 20 entered. 5 USDT remaining." Never green |
| 20, then 5 | Green once the total reaches 25 |
| 25 USDT | Green: "E don enter! 25 USDT" |
| 25.5 USDT | Green: "E don enter!" plus "0.5 USDT extra. Tell the owner." |
| A different token, even one named USDT | Red: "Wrong token. Do not release goods." |
| Paid after the sale was closed | Attendant not alerted; owner's list marks it late |
| Connection lost | Grey: "Can't check right now." Never green |

## Who holds the watch keys

- Main plan: the owner's phone makes the watch keys and sends each attendant their own batch through our
  relay, sealed. The key that opens them is only in the attendant's link. An attendant can see the sales
  in their own batch, but not another attendant's sales, the owner's balance or the spending keys.
- Our relay (`server/core.mjs`) cannot read names, amounts or keys. It can see internet addresses, times,
  and how many messages each mailbox gets. It also serves the app, so people trust us to serve honest code.
- Fallback: our server holds the watch keys. Then the owner must trust us with sales data,
  and the README, video and "who can see what" screen must say so.
- AnomaPay's own services process some payment data. Never call it trustless.

## How real money works

- **Paying.** The customer's page opens `anomapay.app/personal/pay/...` with the sale's address, token and amount.
  AnomaPay takes the payment. Our app never touches the customer's money.
- **Checking.** Our server (`server/chain.mjs`) copies every AnomaPay note from BNB Chain, for all shops alike.
  Each phone downloads the whole list and tries its own keys. So neither our server nor AnomaPay's indexer is told
  which payments a shop is watching.
- **Never missing one.** AnomaPay's contract counts every note it makes. If our copy has fewer, the phone says
  "Can't check right now" instead of "Has it entered?". Only blocks that BNB Chain calls final are used.
- **False notes.** A payment counts only if AnomaPay's payment program made it, its contents match the fingerprint on
  the blockchain, and the owner can spend it. Repeated notes count once.
- **Collecting.** A sale's secret works as an AnomaPay claim link, so the owner moves the money to their own account there.
- **What we trust.** Our server for honest code and an honest copy of the list; public BNB Chain services for true answers.
  The pay and claim link formats are undocumented and could change.

## Still to solve before real money

- **One real payment.** Everything up to the payment is checked against the real services, but no real payment has been
  made. Until one is, "the note's fingerprint matches the blockchain" is proven only with notes we made ourselves.
- **Collecting a sale paid in parts.** AnomaPay's claim page appears to take only one payment per link. The rest stays
  safe, but there is no button for it yet.
- **Collecting fee.** AnomaPay's page asks for no fee on claims, but this is not tried. Many sales means many claims.
- **Claim links.** Opening one gives that sale's secret to anomapay.app. It is AnomaPay's own design, and it must not be shared.
- **Owner's secret.** It is in the browser's storage, with 12 words as the backup. A passkey would be safer.
- **Secure address.** Real mode refuses to run without https (or this computer), so real phones need the site to be online.
- **Attendant link.** Whoever opens it can see that attendant's payments, but cannot spend. There is no way yet to
  cancel a link when an attendant leaves.
- **Many payments.** Each phone tries every new AnomaPay payment, at about 1 ms per note per address. That is fine at
  today's volume, but would need a better way if AnomaPay became very busy.
- **Never start a sale on an address that already has money.** The app checks this (`claimSale` in
  `src/shop.ts`). Without it, a new sale could go green before its customer pays.

## Run it

`npm install` once, then `npm start` for this computer only, or `npm run phones` to also open it to
phones on the same Wi-Fi. `npm test` checks the rules, keys and relay. `npm run build`, then
`node test/walkthrough.mjs` (shop) and `node test/walkthrough-pay.mjs` (customer) use separate phones in Chrome.
`node test/walkthrough-live.mjs` opens the real-money screens against the real BNB Chain and AnomaPay. It pays nothing.
Put `SITE=https://e-don-enter.vercel.app` in front of the last two to test the live site instead.

## Test results

Run the offline test: `cd spike && node watch-only.mjs`

- It uses made-up keys and a payment we encrypted ourselves. It does not prove a live payment works.
- On 1 January: 85 unit tests and 47 walkthrough steps pass, 22 of those steps on the published site too (pretend money).
- AnomaPay's counter went from 12012 to 12019 over blocks 142564210-142564419, and exactly 7 notes were in the events.
- AnomaPay's real app opened our request and showed 1.25 USDT on BNB Chain.
- The addresses in the SDK's example and the docs are out of date. The ones we use are in `server/chain.mjs` and
  `src/pay/live.ts`.

## Known limits

- Whoever holds a sale's watch keys can see that sale's payment, even after the sale is closed.
- One address per sale means the owner collects each sale separately. The demo's "gather" step and its fee are pretend.
- `npm audit` reports 3 high-severity warnings, all from `ws`, which `viem` uses. No fix is available yet.
