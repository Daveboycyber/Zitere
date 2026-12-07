# Zitere – Technical Overview

## Current status
Working local demo with the full user flow.

## Architecture
- **Frontend**: Single `public/index.html` (mobile-first card UI)
- **Backend**: `server.js` (Express)
- **Data**: `data.json` (stores users, balances, Fiber IDs)
- **No database** yet

## User flow (as implemented)
1. User enters phone number
2. Backend accepts any 4+ digit OTP (real SMS skipped for now)
3. User is created in `data.json` if new
4. Fiber identity (`ztr_xxxxx`) is generated and stored
5. Wallet screen shows balance + Fiber ID
6. Add money → mock OPay flow → balance increases
7. Cash out → mock flow → balance decreases

## What is real vs mocked
| Feature              | Status     | Notes |
|----------------------|------------|-------|
| Phone + OTP UI       | Real       | Any code works |
| Balance persistence  | Real       | Saved in data.json |
| Fiber identity       | Demo       | Generated locally |
| OPay payment         | Mocked     | Simulated delay + success |
| Fiber channels       | Not yet    | Identity only |
| Cash out             | Mocked     | Local balance only |

## How to run
```bash
npm install
node server.js