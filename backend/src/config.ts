import path from 'node:path';

const here = import.meta.dirname; // backend/src (tsx) or backend/dist (built)

// Load backend/.env.local then backend/.env if present (Node's built-in loader).
// Values already set win, so .env.local overrides .env, and real env vars override both.
for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(path.resolve(here, '..', file));
  } catch {
    // file missing: skip
  }
}

export const PORT = Number(process.env.PORT) || 3000;
export const DATA_FILE = process.env.DATA_FILE || path.resolve(here, '../data.json');
export const FRONTEND_DIST = path.resolve(here, '../../frontend/dist');

// Fixed demo rate until a live NGN/USD feed is wired in.
export const NGN_PER_USD = 1600;

export const OTP = {
  length: 6,
  ttlMinutes: 5,
  maxAttempts: 5,
  resendCooldownSeconds: 60,
};

export const MESSAGE_CENTRAL = {
  /** Message Central dashboard → customer ID (looks like C-XXXXXXXXXXXXXXX). */
  customerId: process.env.MESSAGE_CENTRAL_CUSTOMER_ID ?? '',
  /** Account password; sent base64-encoded as the token request's `key`. */
  password: process.env.MESSAGE_CENTRAL_PASSWORD ?? '',
};

export const messageCentralEnabled = Boolean(MESSAGE_CENTRAL.customerId && MESSAGE_CENTRAL.password);

export const FIBER = {
  /** Zitere's Fiber node JSON-RPC (Fly.io), e.g. https://zitere-fiber-testnet.fly.dev */
  rpcUrl: (process.env.FIBER_RPC_URL ?? '').replace(/\/+$/, ''),
  /** Biscuit token allowing the backend's RPC calls. */
  rpcToken: process.env.FIBER_RPC_TOKEN ?? '',
  /** CKB chain RPC, for on-chain balances. */
  ckbRpcUrl: process.env.CKB_RPC_URL ?? 'https://testnet.ckbapp.dev/',
  /** Which whitelisted UDT is Zitere's dollar. */
  stablecoin: process.env.FIBER_STABLECOIN ?? 'RUSD',
};

export const fiberEnabled = Boolean(FIBER.rpcUrl && FIBER.rpcToken);

/**
 * Test-dollar faucet: a second Fiber node (the demo "merchant" node) pays a real Fiber invoice
 * to the user's ztr_ identity. Testnet only. Its liquidity toward Zitere's node is limited,
 * so each user can claim at most `perUserUSD` in total.
 */
export const FAUCET = {
  rpcUrl: (process.env.FAUCET_RPC_URL ?? '').replace(/\/+$/, ''),
  /** Defaults to the main node's token (the same Biscuit key signs both nodes' tokens). */
  rpcToken: process.env.FAUCET_RPC_TOKEN || FIBER.rpcToken,
  /**
   * Multiaddr of Zitere's node, so the faucet node can reconnect after a restart. On Fly.io raw
   * TCP needs the app's dedicated IPv6: /ip6/<addr>/tcp/8228/p2p/<peer id>.
   */
  zitereNodeAddress: process.env.FAUCET_CONNECT_ADDRESS ?? '',
  amountUSD: Number(process.env.FAUCET_AMOUNT_USD) || 1,
  perUserUSD: Number(process.env.FAUCET_PER_USER_USD) || 3,
};

export const faucetEnabled = Boolean(fiberEnabled && FAUCET.rpcUrl && FAUCET.rpcToken);

/** Browser origins allowed to call the API cross-origin (the GitHub Pages site), comma-separated. */
export const CORS_ORIGINS = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);
