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
const requestedDataFile = process.env.DATA_FILE || path.resolve(here, '../data.sqlite');
/** SQLite file. A `.json` DATA_FILE (old default) is stored beside it as `.sqlite`. */
export const DATA_FILE = requestedDataFile.endsWith('.json')
  ? requestedDataFile.slice(0, -'.json'.length) + '.sqlite'
  : requestedDataFile;
/** Previous JSON store, imported once into SQLite when the database is empty. */
export const LEGACY_JSON = requestedDataFile.endsWith('.json')
  ? requestedDataFile
  : requestedDataFile.replace(/\.sqlite$/, '.json');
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
