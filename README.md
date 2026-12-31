<img src="public/icon.svg" width="88" alt="">

# E Don Enter

*Your staff can confirm the payment without seeing your money.*

**Try it:** [with pretend money](https://e-don-enter.vercel.app/demo/) or [for real](https://e-don-enter.vercel.app).

"E don enter" is Nigerian Pidgin for "it has entered". It is what a shop wants to hear before it releases the goods.

In many shops the owner's phone gets the payment alert, but an attendant serves the customer. So the attendant calls
the owner, trusts a screenshot that may be fake, or is given the owner's account and sees everything in it.

With E Don Enter:

1. The **attendant** types an amount and shows a QR code. Their screen asks "Has it entered?"
2. The **customer** scans it, sees who can see what, and pays privately in USDT or USDC with
   [AnomaPay](https://anomapay.app) on BNB Chain.
3. The attendant's screen turns green: **"E don enter!"**

The attendant sees only the sales they make. They can't see the owner's balance and can't spend anything.

## How it uses AnomaPay

- Every sale gets its own private AnomaPay address. The owner's phone gives attendants only the keys for *looking*.
- The customer's page opens AnomaPay's own app with the address, token and amount filled in.
- Phones download the whole public list of sealed AnomaPay payments and try their own keys on it, so neither our server
  nor AnomaPay's indexer is told which payments a shop is watching.
- A payment counts only if AnomaPay's payment program made it, it matches what BNB Chain recorded, and the owner can
  spend it. AnomaPay's contract counts its payments, so if our list is missing one, the app says "Can't check right now".
- The owner collects each sale's money into their own AnomaPay account.

## What to know before using it

- It is new and has not had a security audit. **Use small amounts.** `/demo/` works with pretend money.
- AnomaPay's services see some payment details while processing them. Moving money from a public wallet into AnomaPay is public.
- You trust this site to serve honest code and an honest copy of the public payment list.
- The owner's 12 words are the only backup. The attendant's link can't be cancelled yet.
- AnomaPay's payment and claim links are undocumented and could change.

More detail, including what is tested and what is not, is in [PLAN.md](PLAN.md).

## Run it

Needs Node 22 or newer.

    npm install
    npm start          # this computer only: http://localhost:5180
    npm run phones     # also phones on the same Wi-Fi (demo only, because real money needs https)
    npm test

`node test/walkthrough.mjs`, `walkthrough-pay.mjs` and `walkthrough-live.mjs` drive the app in Chrome (run `npm run build` first).

## Put it online

It runs on Vercel with a [Turso](https://turso.tech) database, which holds the sealed messages and the public payment list.
Import the repository, connect a Turso database so that `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are set, and deploy.
