<p align="center">
  <img src="docs/brand/zitere-logo.svg" alt="Zitere" height="64">
</p>

<p align="center">
  <b>A simple Nigerian bridge from naira (via OPay) into a dollar-pegged stablecoin held on Fiber Network.</b><br>
  Built for the <i>Show Me the Use Case: Fiber Network Product Hackathon</i> (4-18 December 2026).
</p>

## The problem
Nigerian traders and freelancers earn in naira, but the naira keeps losing value. Holding dollars today
means domiciliary accounts with high minimums, informal P2P dealers, or crypto apps full of seed
phrases, gas fees and jargon. Paying or getting paid across borders is slow and expensive.

## The solution
Zitere feels like a normal fintech app. Under the hood, the dollars move on Fiber Network.

1. **Sign in with your email:** real emailed code, no wallet, no seed phrase. You get a
   **Fiber identity**, a short Zitere ID (`ztr_…`) that anyone on Fiber Network can pay.
2. **Add naira from OPay:** Zitere converts it to a dollar balance at a clear rate.
3. **Hold dollars:** a dollar-pegged stablecoin held in Fiber payment channels.
4. **Send and receive dollars instantly:** Fiber payments settle in seconds for near-zero fees, to other
   Zitere users, merchants and anyone on Fiber.
5. **Cash out to naira** when you need it.

```
OPay (naira) ──▶ Zitere ──▶ dollar stablecoin on Fiber ──▶ send / receive / pay merchants
                   ▲                                              │
                   └──────────── cash out to naira ◀──────────────┘
```

## What works today: real vs mocked

| Feature | Status | Notes |
|---|---|---|
| Email sign-in with one-time code | ✅ Real | Message Central VerifyNow (email flow); codes print in the log when it is not configured |
| Zitere Fiber node | ✅ Real (testnet) | `fnn` v0.10.1 on Fly.io, reached by the backend over authenticated JSON-RPC |
| Fiber channels and payments | ✅ Real (testnet) | CKB and token channels open with a public node; payments settle in ~2–3 s with 0 fee ([details](fiber-node/README.md#what-was-tested-8-dec-2026-testnet)) |
| Fiber identity per user | ✅ Real (testnet) | Each `ztr_` ID gets real Fiber invoices from Zitere's node; when Fiber reports one paid, that user is credited. Tested 9 Dec: another Fiber node paid a `ztr_` invoice and the balance went up. Next: the user's own Fiber node key via fiber-js |
| Send / receive in the app | ✅ Real (testnet) | Receive: invoice + pay link + QR for your `ztr_` ID. Send: pay any Fiber invoice from Zitere's node (refunded if it fails) or another `ztr_` ID instantly inside Zitere. Payments settle in ~1–2 s, fee 0 |
| Dollar stablecoin | ⚠️ Testnet | Public RUSD faucet is broken ([fiber#1826](https://github.com/nervosnetwork/fiber/issues/1826)); channels use testnet tokens until RUSD is sourced |
| Test dollars (faucet) | ✅ Real (testnet) | "Get test dollars" in the wallet: a second Fiber node (`zitere-merchant-testnet`) pays a real Fiber invoice to the user's `ztr_` ID, $1 per claim, $3 per user. Not real money |
| Add money via OPay | 🟡 Simulated | Fixed rate ₦1,600 = $1; OPay merchant integration planned |
| Cash out to naira | 🟡 Simulated | Balance updates; no real bank payout yet |
| Balances / users | ✅ SQLite | Local `backend/data.sqlite` (a leftover `data.json` is imported once). Not a hosted database |

## Tech stack
- **Frontend:** React 19 + Vite + Tailwind CSS 4 + TypeScript (`frontend/`)
- **Backend:** Node.js + Express 5 + TypeScript (`backend/`)
- **Shared API types:** `shared/` (`@zitere/shared`), so frontend and backend can't drift apart
- **Payments:** [Fiber Network](https://www.fiber.world/) node on CKB testnet, hosted on Fly.io (`fiber-node/`)
- **Email codes:** [Message Central VerifyNow](https://www.messagecentral.com/product/verify-now/api) (email flow)

## Project structure
```
frontend/          React app (Vite + Tailwind)
  src/components/  one component per screen + ui.tsx
  src/api.ts       typed API client
backend/           Express API
  src/routes.ts    /api endpoints
  src/otp/         email sign-in codes (Message Central, or console fallback)
  src/fiber/       Fiber node RPC client and status
  data.sqlite      local SQLite database (git-ignored)
shared/            API request/response types used by both sides
fiber-node/        Zitere's Fiber node (Docker + Fly.io config): see fiber-node/README.md
docs/              status report, brand assets
```

## Live demo (testnet)

- **App:** https://mztacee.github.io/Zitere/ (GitHub Pages, built from `main` by `.github/workflows/pages.yml`)
- **API:** https://zitere-api.fly.dev (Fly.io app `zitere-api`, `Dockerfile` + `fly.toml` at the repo root, SQLite on a Fly volume)

Sign in with your email, then tap **Get test dollars** to receive dollars over Fiber Network testnet.

Deploy the API: `fly deploy --ha=false` from the repo root (one machine: SQLite is a single file).

## Run locally
```bash
npm install                                  # installs all workspaces
cp backend/.env.example backend/.env.local   # then fill in the values below
npm run dev                                  # API on :3000 + app on http://localhost:5173
```

| Variable (`backend/.env.local`) | Needed for | Without it |
|---|---|---|
| `MESSAGE_CENTRAL_CUSTOMER_ID`, `MESSAGE_CENTRAL_PASSWORD` | Emailing sign-in codes | Codes print in the backend terminal |
| `FIBER_RPC_URL`, `FIBER_RPC_TOKEN` | Zitere's Fiber node | Fiber features are off (token: ask the team, never commit it) |

The backend reads `.env.local` only at start-up, so restart `npm run dev` after editing it. It prints
which email and Fiber mode it is in.

```bash
npm run typecheck              # frontend + backend
npm run build && npm start     # production-style: Express serves frontend/dist on :3000
```

## Fiber node
Zitere's node runs on Fly.io at **https://zitere-fiber-testnet.fly.dev** (testnet, token required).
Nobody needs to run a node locally. Setup, deploy, funding, channels and test results are in
[fiber-node/README.md](fiber-node/README.md).

## Roadmap
1. Real Fiber identity per user: `ztr_` ID → Fiber invoices and pay links credited to that user
2. Send and receive dollars in the app over Fiber, with payment history and explorer links
3. Dollar stablecoin on testnet (RUSD via Stable++, or a Zitere test dollar)
4. A hosted database (SQLite is local only) and a live NGN/USD rate
5. OPay merchant collection for real naira in, plus bank/OPay payout for cash out
6. Each user's own Fiber node identity (fiber-js in the browser, with Zitere as their channel provider); mainnet with a production stablecoin (e.g. USDI) and KYC limits

More detail: [TECHNICAL.md](TECHNICAL.md) and the status report in [docs/](docs/).
