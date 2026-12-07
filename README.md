# Zitere

A simple Nigerian bridge that lets users move from naira (via OPay) into a dollar-pegged stablecoin held on Fiber Network.

## The problem
Many Nigerian traders and freelancers receive payments in naira but need to hold value in a stable currency without learning crypto jargon.

## The solution
Zitere lets a user:
1. Verify their phone number
2. Add money from their OPay wallet
3. Hold a dollar-pegged balance linked to a Fiber identity
4. Cash out back to naira when needed

## Current demo features
- Phone number entry
- OTP verification
- Wallet with live balance
- Add money (OPay-style flow)
- Cash out
- Fiber identity generation and display

## Tech stack
- Frontend: HTML, CSS, JavaScript
- Backend: Node.js + Express
- Storage: JSON file (demo)
- Blockchain: Fiber Network identity (demo)

## Run locally
```bash
npm install
node server.js