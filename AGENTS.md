# AGENTS.md

Guidance for AI coding agents (Claude Code, Codex, Cursor, …) working in this repository.
Humans: start with [README.md](README.md).

## What Zitere is

A simple Nigerian bridge from naira (via OPay) into a dollar-pegged stablecoin held on
[Fiber Network](https://www.fiber.world/). Users sign in with an email address (one-time code), get a **Fiber identity**
(`ztr_…`) that anyone on Fiber can pay, and send/receive dollars over Fiber. Entry for the Fiber Network
Product Hackathon (deadline **18 Dec 2026, 23:59 UTC**).

## Layout

| Path | What |
|---|---|
| `frontend/` | React 19 + Vite + Tailwind 4 + TypeScript. One component per screen in `src/components/`; `src/api.ts` is the only place that calls the backend |
| `backend/` | Express 5 + TypeScript. `src/routes.ts` (all `/api` endpoints), `src/auth.ts` (sessions), `src/store.ts` (SQLite), `src/otp/` (email codes), `src/fiber/` (Fiber RPC client, invoices, payments) |
| `shared/` | `@zitere/shared`: request/response types for every endpoint. Change the contract here first; both sides type-check against it |
| `fiber-node/` | Docker + Fly.io config for Zitere's Fiber nodes (`fly.toml` main node, `fly.merchant.toml` demo payer). See its README |
| `docs/` | Status report PDF, brand assets (`docs/brand/`) |

## Commands

```bash
npm install
npm run dev          # backend :3000 + frontend :5173 (Vite proxies /api)
npm run typecheck    # tsc for frontend + backend: must pass
npm run lint -w frontend
npm run build        # frontend + backend: must pass
```

Run all three checks before you say a change is done.

## Configuration

`backend/.env.local` (git-ignored; template in `backend/.env.example`). It is read **only at start-up**,
so restart the backend after editing it.

| Variable | Purpose |
|---|---|
| `MESSAGE_CENTRAL_CUSTOMER_ID`, `MESSAGE_CENTRAL_PASSWORD` | Emailed sign-in codes (VerifyNow email flow). Empty = codes print in the backend log (use this for tests) |
| `FIBER_RPC_URL`, `FIBER_RPC_TOKEN` | Zitere's Fiber node RPC (`https://zitere-fiber-testnet.fly.dev`) and its Biscuit token |
| `FIBER_STABLECOIN` | Whitelisted asset treated as dollars (`RUSD`, or `cWBTC` on testnet while RUSD is unavailable) |
| `FAUCET_RPC_URL`, `FAUCET_CONNECT_ADDRESS` | Test-dollar faucet: the merchant node's RPC, and Zitere's node multiaddr so the faucet can reconnect. Unset = faucet off |
| `CORS_ORIGINS` | Origins allowed to call the API from a browser (`https://mztacee.github.io` in production) |
| `DATA_FILE` | Storage path (default `backend/data.json`, saved as `backend/data.sqlite`). A `.json` path uses the sibling `.sqlite` file and imports a leftover JSON file once. Point tests at a scratch path |

## Rules

- **Never commit secrets.** No tokens, keys, passwords or `.env.local` values in code, docs, tests or
  commit messages. Fiber node keys live in Fly secrets and a private backup outside the repo.
- **Identity comes from the session.** Signed-in endpoints use `requireAuth` and `res.locals.email`.
  Never trust an email or user ID from the request body.
- **Storage writes:** `readData()` → change → `writeData()` must happen with **no `await` in between**.
  `writeData()` replaces the whole snapshot in one SQLite transaction, so a write from a stale read
  drops updates committed in between. When a Fiber call is needed, write before the call, then re-read
  after it (see `/api/send`). Balances are stored as integer cents.
- **Money:** amounts are dollars rounded to cents (`usd()` in routes). Fiber amounts are integers in
  base units (8 decimals, see `fiber/payments.ts`). Never use floats for Fiber amounts.
- **Be honest about mocks.** OPay and cash-out are simulated; the testnet asset is not a real dollar.
  Keep the real-vs-mocked tables in `README.md` and `TECHNICAL.md` accurate when you change features.
  The hackathon requires it.
- **Fiber RPC:** check parameters against the v0.10.1 RPC docs
  (`nervosnetwork/fiber`, `crates/fiber-lib/src/rpc/README.md` at tag `v0.10.1`) before adding calls.
  Numbers are `0x` hex strings. Whitelisted UDT `args` may be a regex (`^0x…$`); strip it before use.
- **Don't touch production nodes casually.** Opening/closing channels or deploying `fiber-node/` moves
  real testnet funds and affects the live demo. Ask first.
- **Style:** TypeScript strict, small modules, short comments that explain *why*. Frontend uses Tailwind
  classes and the `Button`/`Input` components in `components/ui.tsx`.
- **Commits:** one-line [Conventional Commits](https://www.conventionalcommits.org/) (`feat: …`, `fix: …`,
  `docs: …`). Work on a branch and open a PR; don't push to `main`.

## Testing the API without email

```bash
cd backend
PORT=3005 DATA_FILE=/tmp/zitere-test.json MESSAGE_CENTRAL_CUSTOMER_ID= npx tsx src/server.ts
# POST /api/send-otp {"email":"test@example.com"} → code appears in the log
# POST /api/verify-otp → {token}; then send "Authorization: Bearer <token>"
```

Fiber paths (`/api/receive`, `/api/send` with a `fibt1…` invoice, `/api/pay/:fiberId/invoice`) hit the
live testnet node: they create real invoices and can move real testnet funds.
