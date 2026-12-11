import type { FaucetInfo } from '@zitere/shared';
import { FAUCET, faucetEnabled } from '../config.js';
import { readData, writeData } from '../store.js';
import { checkInvoices, createUserInvoice, payInvoice } from './payments.js';
import { faucetRpc, nodeInfo } from './rpc.js';

/** Shown in history for faucet payments, and used to count what a user has claimed. */
export const FAUCET_LABEL = 'Zitere test faucet';

/** Users with a claim in progress, so double clicks cannot claim twice. */
const claiming = new Set<string>();

/** Marks an unpaid faucet invoice expired so it does not count against the user's limit. */
function dropInvoice(paymentHash: string): void {
  const data = readData();
  const inv = data.invoices[paymentHash];
  if (inv?.status === 'open') {
    inv.status = 'expired';
    writeData(data);
  }
}

/**
 * The faucet node pays over its direct channel to Zitere's node, which only works while the two
 * are connected. Neither node announces an address, so reconnect after either one restarts.
 */
async function ensureConnected(): Promise<void> {
  const [{ pubkey }, { peers }] = await Promise.all([
    nodeInfo(),
    faucetRpc<{ peers: { pubkey: string }[] }>('list_peers'),
  ]);
  if (peers.some((p) => p.pubkey === pubkey) || !FAUCET.zitereNodeAddress) return;

  console.log('[Faucet] reconnecting to Zitere node');
  await faucetRpc('connect_peer', [{ address: FAUCET.zitereNodeAddress }]);
  for (let i = 0; i < 10; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const { peers: now } = await faucetRpc<{ peers: { pubkey: string }[] }>('list_peers');
    if (now.some((p) => p.pubkey === pubkey)) return;
  }
}

/** Dollars this user has claimed (paid or still open) from the faucet. */
function claimedUSD(email: string): number {
  return Object.values(readData().invoices)
    .filter((i) => i.email === email && i.label === FAUCET_LABEL && i.status !== 'expired')
    .reduce((sum, i) => sum + i.amountUSD, 0);
}

export function faucetInfo(email: string): FaucetInfo | null {
  if (!faucetEnabled) return null;
  const remainingUSD = Math.max(0, Math.round((FAUCET.perUserUSD - claimedUSD(email)) * 100) / 100);
  return { amountUSD: Math.min(FAUCET.amountUSD, remainingUSD), remainingUSD };
}

export type ClaimResult =
  | { ok: true; amountUSD: number; paymentHash: string }
  | { ok: false; message: string };

/**
 * Sends test dollars to a user over Fiber Network: Zitere's node issues an invoice for the
 * user's ztr_ identity, the faucet node pays it, and the user is credited once Zitere's node
 * reports it paid (the same path as any outside payment).
 */
export async function claimTestDollars(email: string, fiberId: string): Promise<ClaimResult> {
  const info = faucetInfo(email);
  if (!info) return { ok: false, message: 'Test dollars are not available right now' };
  if (info.amountUSD <= 0) {
    return { ok: false, message: `You have already claimed your $${FAUCET.perUserUSD} of test dollars` };
  }
  if (claiming.has(email)) return { ok: false, message: 'Already sending your test dollars…' };

  claiming.add(email);
  let paymentHash: string | null = null;
  let sent = false;
  try {
    await ensureConnected();
    const invoice = await createUserInvoice(email, fiberId, info.amountUSD, FAUCET_LABEL);
    paymentHash = invoice.paymentHash;
    const payment = await payInvoice(invoice.invoice, faucetRpc);
    sent = true;
    if (payment.status !== 'Success') {
      console.error('[Faucet] payment did not succeed', payment.status, payment.failed_error);
      // Failed: nothing was paid. Still in flight: leave it for the watcher to credit.
      if (payment.status === 'Failed') dropInvoice(paymentHash);
      return { ok: false, message: 'The test faucet could not pay right now. Try again later.' };
    }
    // Credit now instead of waiting for the watcher's next pass. Credits at most once either way.
    await checkInvoices([paymentHash]);
    console.log(`[Faucet] +$${info.amountUSD} to ${fiberId} (${paymentHash})`);
    return { ok: true, amountUSD: info.amountUSD, paymentHash };
  } catch (err) {
    // send_payment refused (e.g. no route): nothing was paid. After a send, the watcher settles it.
    if (paymentHash && !sent) dropInvoice(paymentHash);
    console.error('[Faucet] claim failed', err instanceof Error ? err.message : err);
    return { ok: false, message: 'The test faucet could not pay right now. Try again later.' };
  } finally {
    claiming.delete(email);
  }
}
