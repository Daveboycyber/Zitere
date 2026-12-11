import type { FiberAsset, FiberInvoice } from '@zitere/shared';
import { FIBER } from '../config.js';
import { addTx, readData, writeData } from '../store.js';
import type {
  FiberCkbInvoice,
  FiberGetInvoiceResult,
  FiberNewInvoiceResult,
  FiberPaymentResult,
  FiberScript,
} from '../types/index.js';
import { fiberRpc, nodeInfo } from './rpc.js';

/** Testnet assets use 8 decimals. In this demo 1 whole unit of the asset counts as $1. */
const UNIT = 100_000_000n;
const INVOICE_EXPIRY_SECONDS = 3600;

export const usdToUnits = (usd: number) => BigInt(Math.round(usd * 100)) * (UNIT / 100n);
export const unitsToUsd = (units: bigint) => Number(units / (UNIT / 100n)) / 100;
const hex = (n: bigint) => '0x' + n.toString(16);

export const asset = (): FiberAsset => ({ name: FIBER.stablecoin, network: 'testnet' });

let cachedNode: { pubkey: string; udt: FiberScript | null } | null = null;

/** Our node's pubkey and the type script of the asset we use as dollars (null = plain CKB). */
async function node() {
  if (!cachedNode) {
    const info = await nodeInfo();
    const cfg = info.udt_cfg_infos.find((u) => u.name === FIBER.stablecoin);
    if (!cfg && FIBER.stablecoin !== 'CKB') throw new Error(`${FIBER.stablecoin} is not whitelisted on the Fiber node`);
    // Whitelist args can be a regex like "^0x...$"; invoices need the plain value.
    const udt = cfg ? { ...cfg.script, args: cfg.script.args.replace(/^\^|\$$/g, '') } : null;
    cachedNode = { pubkey: info.pubkey, udt };
  }
  return cachedNode;
}

const attr = (inv: FiberCkbInvoice, key: string) =>
  inv.data.attrs.find((a) => key in a)?.[key] as unknown;

/**
 * Issues a Fiber invoice on Zitere's node for a user's ztr_ identity and remembers it, so the
 * watcher can credit that user when it is paid.
 */
export async function createUserInvoice(
  phone: string,
  fiberId: string,
  amountUSD: number,
  label?: string,
): Promise<FiberInvoice> {
  const { udt } = await node();
  const result = await fiberRpc<FiberNewInvoiceResult>('new_invoice', [
    {
      amount: hex(usdToUnits(amountUSD)),
      currency: 'Fibt',
      description: `Zitere ${fiberId}`,
      expiry: hex(BigInt(INVOICE_EXPIRY_SECONDS)),
      ...(udt ? { udt_type_script: udt } : {}),
    },
  ]);
  const paymentHash = result.invoice.data.payment_hash;
  const expiresAt = new Date(Date.now() + INVOICE_EXPIRY_SECONDS * 1000).toISOString();

  const data = readData();
  data.invoices[paymentHash] = {
    phone,
    fiberId,
    amountUSD,
    invoice: result.invoice_address,
    createdAt: new Date().toISOString(),
    expiresAt,
    status: 'open',
    ...(label ? { label } : {}),
  };
  writeData(data);

  return { invoice: result.invoice_address, paymentHash, amountUSD, fiberId, expiresAt };
}

export interface ParsedInvoice {
  paymentHash: string;
  amountUSD: number;
  /** True when Zitere's own node issued it (pay it inside Zitere, not over Fiber). */
  ours: boolean;
  /** Whether the invoice is in the asset Zitere uses as dollars. */
  rightAsset: boolean;
  expired: boolean;
}

export async function parseInvoice(invoice: string): Promise<ParsedInvoice> {
  const { pubkey, udt } = await node();
  const { invoice: inv } = await fiberRpc<{ invoice: FiberCkbInvoice }>('parse_invoice', [{ invoice }]);
  const invUdt = attr(inv, 'udt_script') as string | undefined;
  const expiry = Number(BigInt((attr(inv, 'expiry_time') as string | undefined) ?? '0x0'));
  const issuedMs = Number(BigInt(inv.data.timestamp));
  return {
    paymentHash: inv.data.payment_hash,
    amountUSD: inv.amount ? unitsToUsd(BigInt(inv.amount)) : 0,
    ours: attr(inv, 'payee_public_key') === pubkey,
    // udt_script is the molecule-encoded type script; it contains the code hash and args verbatim.
    rightAsset: udt
      ? Boolean(invUdt && invUdt.includes(udt.code_hash.slice(2)) && invUdt.includes(udt.args.slice(2)))
      : !invUdt,
    expired: expiry > 0 && issuedMs + expiry * 1000 < Date.now(),
  };
}

/**
 * Pays a Fiber invoice and waits up to ~60 s for the result. Pays from Zitere's node unless
 * another node's RPC is given (the test-dollar faucet pays from the merchant node).
 */
export async function payInvoice(invoice: string, rpc: typeof fiberRpc = fiberRpc): Promise<FiberPaymentResult> {
  const poll = (payment: FiberPaymentResult, attempts: number): Promise<FiberPaymentResult> => {
    if (attempts === 0 || (payment.status !== 'Created' && payment.status !== 'Inflight')) {
      return Promise.resolve(payment);
    }
    return new Promise<void>((resolve) => setTimeout(resolve, 1000))
      .then(() => rpc<FiberPaymentResult>('get_payment', [{ payment_hash: payment.payment_hash }]))
      .then((next) => poll(next, attempts - 1));
  };

  return rpc<FiberPaymentResult>('send_payment', [{ invoice, timeout: '0x3c' }]).then((payment) => poll(payment, 60));
}

/** Checks every open invoice once; credits users whose invoices were paid on Fiber. */
export function checkOpenInvoices(): Promise<void> {
  const open = Object.entries(readData().invoices).filter(([, i]) => i.status === 'open');
  return checkInvoices(open.map(([paymentHash]) => paymentHash));
}

/** Asks Zitere's node about these invoices and credits each paid one exactly once. */
export async function checkInvoices(paymentHashes: string[]): Promise<void> {
  const results = await Promise.all(paymentHashes.map(async (paymentHash) => {
    try {
      const { status } = await fiberRpc<FiberGetInvoiceResult>('get_invoice', [{ payment_hash: paymentHash }]);
      return { paymentHash, status };
    } catch (err) {
      console.error('[Fiber] get_invoice failed', paymentHash, err instanceof Error ? err.message : err);
      return { paymentHash, status: undefined };
    }
  }));

  for (const { paymentHash, status } of results) {
    if (status !== 'Paid' && status !== 'Expired' && status !== 'Cancelled') continue;

    // Re-read: the invoice may have been settled inside Zitere meanwhile.
    const data = readData();
    const inv = data.invoices[paymentHash];
    const user = data.users[inv?.phone ?? ''];
    if (inv?.status !== 'open' || !user) continue;

    if (status === 'Paid') {
      inv.status = 'paid';
      user.balanceUSD += inv.amountUSD;
      const tx = addTx(data, inv.phone, {
        type: 'receive',
        amountUSD: inv.amountUSD,
        status: 'success',
        counterparty: inv.label ?? 'Fiber Network',
        paymentHash,
        onFiber: true,
      });
      inv.txId = tx.id;
      console.log(`[Fiber] invoice paid: +$${inv.amountUSD} to ${inv.fiberId} (${paymentHash})`);
    } else {
      inv.status = 'expired';
    }
    writeData(data);
  }
}

/** Polls open invoices every few seconds. */
export function startInvoiceWatcher(intervalMs = 4000): void {
  let running = false;
  setInterval(() => {
    if (running) return;
    running = true;
    checkOpenInvoices()
      .finally(() => (running = false))
      .catch((err) => console.error('[Fiber] invoice watcher failed', err));
  }, intervalMs);
}

export { findTx } from '../store.js';
