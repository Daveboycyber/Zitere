# Zitere Fiber node (testnet)

Zitere's own [Fiber Network](https://www.fiber.world/) node. It holds Zitere's funds in Fiber payment
channels and makes the real payments. It runs on Fly.io; the Zitere backend only talks to it over
JSON-RPC. Nobody on the team needs to run a node locally.

| | |
|---|---|
| RPC endpoint | **https://zitere-fiber-testnet.fly.dev** (JSON-RPC 2.0, `POST /`, Biscuit token required) |
| Fly app | `zitere-fiber-testnet` (region `lhr`, volume `fiber_data` mounted at `/fiber`) |
| Network | CKB **testnet** |
| Node software | Fiber `fnn` **v0.10.1** (official image `nervos/fiber:0.10.1`) |
| Node name / pubkey | `zitere-testnet` / `022c69ae1fd2e35aaecafdf7d1abb64b5535e0bafbb19422529a5f99e543157d25` |
| CKB address (fund here) | `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqv68nannjwkjfja9mazaknwrgav9qklkacqtqrna` |
| Explorer | [address on CKB testnet explorer](https://explorer.nervos.org/aggron/address/ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqv68nannjwkjfja9mazaknwrgav9qklkacqtqrna) · [Fiber dashboard](https://dashboard.fiber.channel/nodes) |

## How Zitere connects to it

```
React app ──HTTP──▶ Zitere backend (Express) ──JSON-RPC + Bearer token──▶ Fiber node (Fly.io)
                       backend/src/fiber/                                   │ Fiber P2P
                                                                            ▼
                                                              public testnet nodes (bottle, bracer)
                                                              ──▶ the rest of the Fiber network
```

- The backend never holds keys. It calls the node's RPC with a **Biscuit token** that only allows node,
  peer, channel, invoice and payment calls (`read`/`write` on those; no admin/dev), and expires
  2027-03-31.
- Backend settings, in `backend/.env.local` (see `backend/.env.example`):

  ```bash
  FIBER_RPC_URL=https://zitere-fiber-testnet.fly.dev
  FIBER_RPC_TOKEN=<backend token, shared privately by the team, never committed>
  # FIBER_STABLECOIN=RUSD   # which whitelisted token is "the dollar" (default RUSD)
  ```

- Code: `backend/src/fiber/rpc.ts` (RPC client, on-chain balances via `https://testnet.ckbapp.dev/`),
  `backend/src/fiber/index.ts` (status + start-up check). Endpoint: `GET /api/fiber/status`.
- On start-up the backend logs `[Fiber] connected to zitere-testnet ...` or why it could not connect.

Quick check from a terminal:

```bash
curl -s -X POST https://zitere-fiber-testnet.fly.dev \
  -H 'content-type: application/json' -H "Authorization: Bearer $FIBER_RPC_TOKEN" \
  -d '{"jsonrpc":"2.0","id":1,"method":"node_info","params":[]}'
```

Without the token the node answers `{"error":{"code":-32999,"message":"Unauthorized"}}`.

## Files in this folder

| File | Purpose |
|---|---|
| `Dockerfile` | Official `nervos/fiber:0.10.1` image plus our config and start script |
| `start.sh` | Copies `config.yml` into the volume, writes the CKB key on first boot only, refuses to start without RPC auth |
| `config.yml` | Official v0.10.1 testnet config with three changes, each marked `Zitere:` (node name, public RPC bind, cWBTC whitelisted next to RUSD) |
| `fly.toml` | Fly app: RPC on HTTPS 443, P2P on 8228, always-on machine, 1 GB RAM, `/fiber` volume |

No secrets are in this folder. They live in Fly secrets and in a private local backup.

## Secrets

| Fly secret | What it is |
|---|---|
| `FIBER_CKB_PRIVATE_KEY` | Node's CKB private key. Only read on first boot; `fnn` then stores it encrypted in `/fiber/ckb/key` |
| `FIBER_SECRET_KEY_PASSWORD` | Password `fnn` uses to encrypt/decrypt that key |
| `RPC_BISCUIT_PUBLIC_KEY` | Public key that RPC tokens must be signed with |

The matching private material (CKB key, password, Biscuit private key, backend token) is backed up
outside the repo by the person who deployed the node. **Losing the volume and that backup loses the
node's funds.** The Fly volume has daily snapshots (5 kept).

## Deploy / update

Requires [flyctl](https://fly.io/docs/flyctl/install/) and access to the Fly app.

```bash
cd fiber-node
fly deploy -a zitere-fiber-testnet          # build + roll out (config changes ship this way)
fly logs -a zitere-fiber-testnet            # node logs
fly ssh console -a zitere-fiber-testnet -C "fnn-cli info"   # admin CLI inside the machine
```

First-time setup (already done, for reference):

```bash
fly apps create zitere-fiber-testnet
fly volumes create fiber_data --region lhr --size 3
fly secrets import --stage < secrets.env     # the three secrets above
fly deploy --ha=false
fly ips allocate-v6 && fly ips allocate-v4 --shared
```

Make a new backend token (needs the Biscuit private key and `biscuit-cli` 0.6.0-beta.2):

```bash
cat > token.datalog <<'EOF'
read("node"); read("graph"); read("peers"); write("peers");
read("channels"); write("channels"); read("invoices"); write("invoices");
read("payments"); write("payments");
check if time($time), $time <= 2027-03-31T00:00:00Z;
EOF
biscuit generate --private-key-file biscuit-private.key token.datalog
```

## Funding

| Asset | Faucet | Notes |
|---|---|---|
| CKB | https://faucet.nervos.org | Paste the node address. Channels lock CKB (≈100 per side for CKB channels, ≈185 for token channels) |
| cWBTC (test token, 8 decimals) | https://faucet-cwbtc.ckb.dev | Pays the node address directly, 100 per claim. Public nodes accept channels ≥ 10 cWBTC |
| RUSD (test dollar, 8 decimals) | https://testnet0815.stablepp.xyz/faucet | **Broken** (script error 26, [fiber#1826](https://github.com/nervosnetwork/fiber/issues/1826)). Alternative: borrow RUSD against CKB in the Stable++ testnet app with a JoyID wallet, then send it to the node address. Public nodes accept RUSD channels ≥ 20 RUSD |

## Channels

| Peer | Asset | Funding (ours) | Channel ID | Funding tx |
|---|---|---|---|---|
| `fiber-testnet-public-bottle` | CKB | 500 CKB (400 spendable; bottle added 250, 150 spendable) | `0x16bf478a…c857175a` | [`0xf37cde7a…a9403ba7`](https://explorer.nervos.org/aggron/transaction/0xf37cde7a6c3831c2353b001baab593150e30bfdca1817ba1bd64bbfda9403ba7) |
| `fiber-testnet-public-bottle` | cWBTC | 20 cWBTC | `0x3d76e774…24003a6a` | [`0xb65ead71…5fe2bdc503`](https://explorer.nervos.org/aggron/transaction/0xb65ead714a47ecde0810514a04cfa4fd4ee2a6c7ce8bdd3de874055fe2bdc503) |

| `zitere-merchant-testnet` (our demo payer) | cWBTC | opened by merchant: 20 cWBTC | `0x48a48876…b94c157f` | outpoint `0x1e732ead…54f1608c` |
| `zitere-merchant-testnet` (test-dollar faucet, 11 Dec) | cWBTC | opened by merchant: 70 cWBTC | — | [`0xe9fdb7b0…7834dd81`](https://explorer.nervos.org/aggron/transaction/0xe9fdb7b0a265ff4293744b48785d925afceb6fdea66b1933518a97a97834dd81) |

Bottle: pubkey `02b6d4e3ab86a2ca2fad6fae0ecb2e1e559e0b911939872a90abdda6d20302be71`,
address `/dns4/bottle.fiber.channel/tcp/8119/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo`.

## What was tested (8 Dec 2026, testnet)

| # | Test | Result |
|---|---|---|
| 0 | Image runs locally; RPC rejects calls without a token, accepts the backend token | Pass |
| 1 | Deploy to Fly; `node_info` over HTTPS; node finds testnet peers | Pass: v0.10.1, 2–4 peers |
| 2 | Funding: 10,000 CKB (faucet) and 100 cWBTC (faucet) arrive at the node address | Pass |
| 3 | `connect_peer` + `open_channel` 500 CKB to bottle | Pass: `ChannelReady` in ~40 s |
| 4 | `send_payment` (keysend) 1 CKB to bottle | Pass: `Success` in < 2 s, fee 0, balances 400/150 → 399/151 |
| 5 | `open_channel` 20 cWBTC to bottle | Pass: `ChannelReady` in ~60 s |
| 6 | `send_payment` (keysend) 1 cWBTC to bottle | Pass: `Success` in ~3 s, fee 0, balances 20/0 → 19/1 |
| 7 | Backend `GET /api/fiber/status` against the live node | Pass |
| — | RUSD channel | Blocked: no testnet RUSD yet (faucet broken) |
| 9 | Merchant node (`fly.merchant.toml`) funded (10,200 CKB, 100 cWBTC), `connect_peer` to Zitere's node, `open_channel` 20 cWBTC | Pass: `ChannelReady` in ~40 s (9 Dec) |
| 10 | Receive: backend `/api/receive` issues a $1.50 invoice for `ztr_c78mykaj`; merchant node pays it | Pass: `Success` in ~1 s, fee 0; watcher marks it paid and credits the user $1.50 |
| 11 | Send: user pays a 1 cWBTC merchant invoice through `/api/send` | Pass: `Success` in ~2 s; balance 1.50 → 0.50; channel 20/0 → 19.5/0.5 |
