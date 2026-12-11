import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import type {
  FiberStatusResponse,
  HealthResponse,
  InvoiceStatusResponse,
  MeResponse,
  PayInvoiceRequest,
  PayInvoiceResponse,
  PayProfileResponse,
  User,
} from '@zitere/shared';
import { bearer, createSession, deleteSession, requireAuth } from './auth.js';
import { NGN_PER_USD, OTP, fiberEnabled } from './config.js';
import { getFiberStatus } from './fiber/index.js';
import { asset, createUserInvoice, parseInvoice, payInvoice } from './fiber/payments.js';
import { claimTestDollars, faucetInfo } from './fiber/faucet.js';
import { fiberRpc } from './fiber/rpc.js';
import { otpProvider, toInternationalNG } from './otp/index.js';
import { addTx, findByFiberId, findTx, readData, writeData } from './store.js';
import type { ApiRequest, ApiResponse, AuthedResponse } from './types/index.js';

/** Largest single amount in this demo, in dollars. */
const MAX_USD = 1000;

/** A dollar amount rounded to cents, or null if it is not a positive number within limits. */
function usd(value: unknown): number | null {
  const n = Math.round(Number(value) * 100) / 100;
  return Number.isFinite(n) && n > 0 && n <= MAX_USD ? n : null;
}

/** Short, readable Fiber identity: ztr_ + 8 characters (no look-alike letters). */
function newFiberId(data: { users: Record<string, User> }): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  for (;;) {
    const id = 'ztr_' + Array.from(crypto.randomBytes(8), (b) => alphabet[b % alphabet.length]).join('');
    if (!Object.values(data.users).some((u) => u.fiberId === id)) return id;
  }
}

const FIBER_ID = /^ztr_[a-z0-9-]{4,40}$/i;

export const api = Router();

api.get('/health', (_req, res: Response<HealthResponse>) => {
  res.json({ status: 'ok', message: 'Zitere is alive' });
});

/** Live state of Zitere's Fiber node (testnet). */
api.get('/fiber/status', async (_req, res: Response<FiberStatusResponse>) => {
  if (!fiberEnabled) {
    res.json({ success: false, message: 'Fiber node not configured' });
    return;
  }
  try {
    res.json({ success: true, fiber: await getFiberStatus() });
  } catch (err) {
    console.error('[Fiber] status failed', err);
    res.json({ success: false, message: 'Fiber node unreachable' });
  }
});

/** phone → time of last send, for the resend cooldown. */
const lastSent = new Map<string, number>();

api.post('/send-otp', async (req: ApiRequest<'/api/send-otp'>, res: ApiResponse<'/api/send-otp'>) => {
  const phone = typeof req.body.phone === 'string' ? toInternationalNG(req.body.phone) : null;
  if (!phone) {
    res.json({ success: false, message: 'Enter a valid Nigerian number' });
    return;
  }

  const waitMs = (lastSent.get(phone) ?? 0) + OTP.resendCooldownSeconds * 1000 - Date.now();
  if (waitMs > 0) {
    res.json({ success: false, message: `Wait ${Math.ceil(waitMs / 1000)}s before requesting another code` });
    return;
  }

  const result = await otpProvider.send(phone);
  if (!result.ok) {
    res.json({ success: false, message: result.message });
    return;
  }

  lastSent.set(phone, Date.now());
  res.json({
    success: true,
    message: 'Code sent',
    phone,
    codeLength: OTP.length,
    resendAfterSeconds: OTP.resendCooldownSeconds,
  });
});

api.post('/verify-otp', async (req: ApiRequest<'/api/verify-otp'>, res: ApiResponse<'/api/verify-otp'>) => {
  const phone = typeof req.body.phone === 'string' ? toInternationalNG(req.body.phone) : null;
  const otp = typeof req.body.otp === 'string' ? req.body.otp.trim() : '';

  if (!phone || !/^\d+$/.test(otp) || otp.length !== OTP.length) {
    res.json({ success: false, message: `Enter the ${OTP.length}-digit code` });
    return;
  }

  const check = await otpProvider.verify(phone, otp);
  if (!check.ok) {
    res.json({ success: false, message: check.message });
    return;
  }

  const data = readData();
  let user: User | undefined = data.users[phone];

  if (!user) {
    user = { phone, balanceUSD: 0, createdAt: new Date().toISOString() };
    data.users[phone] = user;
    console.log('New user created:', phone);
  }

  // Create the user's Fiber identity if it doesn't exist
  if (!user.fiberId) {
    user.fiberId = newFiberId(data);
    console.log('Fiber identity created:', user.fiberId);
  }

  writeData(data);
  const token = createSession(phone);
  res.json({ success: true, message: 'Verified', user, token });
});

/* ---------- signed-in endpoints: the user comes from the session, never the body ---------- */

api.get('/me', requireAuth, (_req, res: Response<MeResponse, { phone: string }>) => {
  const data = readData();
  const user = data.users[res.locals.phone];
  if (!user) {
    res.status(401).json({ success: false, message: 'Please sign in again' });
    return;
  }
  res.json({
    success: true,
    user,
    history: (data.history[user.phone] ?? []).slice(0, 50),
    asset: asset(),
    ngnPerUsd: NGN_PER_USD,
    rateIsDemo: true,
    faucet: faucetInfo(user.phone),
  });
});

api.post('/logout', (req: Request, res: ApiResponse<'/api/logout'>) => {
  const token = bearer(req);
  if (token) deleteSession(token);
  res.json({ success: true });
});

api.post('/add-money', requireAuth, (req: ApiRequest<'/api/add-money'>, res: AuthedResponse<'/api/add-money'>) => {
  const phone = res.locals.phone;
  const { amountNGN } = req.body;
  console.log('Add money:', phone, amountNGN);

  const amount = Math.round(Number(amountNGN));
  if (!Number.isFinite(amount) || amount < 100) {
    res.json({ success: false, message: 'Enter at least NGN 100' });
    return;
  }

  const addedUSD = Math.round((amount / NGN_PER_USD) * 100) / 100;
  if (addedUSD <= 0 || addedUSD > MAX_USD) {
    res.json({ success: false, message: `Amount must convert to at most $${MAX_USD}` });
    return;
  }

  const data = readData();
  const user = data.users[phone];
  if (!user) {
    res.json({ success: false, message: 'User not found' });
    return;
  }

  user.balanceUSD = Math.round((user.balanceUSD + addedUSD) * 100) / 100;
  addTx(data, phone, {
    type: 'add-money',
    amountUSD: addedUSD,
    status: 'success',
    counterparty: 'OPay',
    note: `NGN ${amount.toLocaleString('en-NG')} at NGN ${NGN_PER_USD.toLocaleString('en-NG')}/$ (demo rate, simulated OPay)`,
  });
  writeData(data);

  res.json({
    success: true,
    balanceUSD: user.balanceUSD,
    addedUSD,
    amountNGN: amount,
    ngnPerUsd: NGN_PER_USD,
    rateIsDemo: true,
  });
});

api.post('/cash-out', requireAuth, (req: ApiRequest<'/api/cash-out'>, res: AuthedResponse<'/api/cash-out'>) => {
  const phone = res.locals.phone;
  const { amountUSD } = req.body;
  console.log('Cash out:', phone, amountUSD);

  const amount = usd(amountUSD);
  if (!amount) {
    res.json({ success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
    return;
  }

  const data = readData();
  const user = data.users[phone];
  if (!user) {
    res.json({ success: false, message: 'User not found' });
    return;
  }
  if (amount > user.balanceUSD) {
    res.json({ success: false, message: 'Not enough balance' });
    return;
  }

  const amountNGN = Math.round(amount * NGN_PER_USD);
  user.balanceUSD = Math.round((user.balanceUSD - amount) * 100) / 100;
  addTx(data, phone, {
    type: 'cash-out',
    amountUSD: amount,
    status: 'success',
    counterparty: 'Bank / OPay',
    note: `NGN ${amountNGN.toLocaleString('en-NG')} at NGN ${NGN_PER_USD.toLocaleString('en-NG')}/$ (demo rate, simulated payout)`,
  });
  writeData(data);

  res.json({
    success: true,
    balanceUSD: user.balanceUSD,
    removedUSD: amount,
    amountNGN,
    ngnPerUsd: NGN_PER_USD,
    rateIsDemo: true,
  });
});

/* ---------- Fiber: receive to your ztr_ identity ---------- */

function fiberOff(res: Response): boolean {
  if (fiberEnabled) return false;
  res.json({ success: false, message: 'Fiber payments are not available right now' });
  return true;
}

/** Signed-in user asks for a Fiber invoice to their own ztr_ identity. */
api.post('/receive', requireAuth, async (req: ApiRequest<'/api/receive'>, res: AuthedResponse<'/api/receive'>) => {
  if (fiberOff(res)) return;
  const amountUSD = usd(req.body.amountUSD);
  const user = readData().users[res.locals.phone];
  if (!amountUSD) {
    res.json({ success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
    return;
  }
  if (!user?.fiberId) {
    res.json({ success: false, message: 'User not found' });
    return;
  }
  try {
    res.json({ success: true, invoice: await createUserInvoice(user.phone, user.fiberId, amountUSD) });
  } catch (err) {
    console.error('[Fiber] receive failed', err);
    res.json({ success: false, message: 'Could not create a Fiber invoice. Try again.' });
  }
});

/** Testnet: a second Fiber node pays test dollars to the signed-in user's ztr_ identity. */
api.post('/faucet', requireAuth, async (_req: ApiRequest<'/api/faucet'>, res: AuthedResponse<'/api/faucet'>) => {
  const phone = res.locals.phone;
  const user = readData().users[phone];
  if (!user?.fiberId) {
    res.json({ success: false, message: 'User not found' });
    return;
  }
  const result = await claimTestDollars(phone, user.fiberId);
  if (!result.ok) {
    res.json({ success: false, message: result.message });
    return;
  }
  res.json({
    success: true,
    balanceUSD: readData().users[phone]?.balanceUSD ?? 0,
    amountUSD: result.amountUSD,
    paymentHash: result.paymentHash,
    faucet: faucetInfo(phone),
  });
});

/** Status of a Zitere invoice. Public: the payment hash is unguessable and nothing private is returned. */
api.get('/invoice/:paymentHash', (req: Request<{ paymentHash: string }>, res: Response<InvoiceStatusResponse>) => {
  const inv = readData().invoices[req.params.paymentHash];
  if (!inv) {
    res.json({ success: false, message: 'Invoice not found' });
    return;
  }
  const expired = inv.status === 'open' && Date.parse(inv.expiresAt) < Date.now();
  res.json({ success: true, status: expired ? 'expired' : inv.status });
});

/* ---------- Fiber: public pay page for a ztr_ identity ---------- */

api.get('/pay/:fiberId', (req: Request<{ fiberId: string }>, res: Response<PayProfileResponse>) => {
  const user = FIBER_ID.test(req.params.fiberId) ? findByFiberId(readData(), req.params.fiberId) : undefined;
  if (!user?.fiberId) {
    res.json({ success: false, message: 'No Zitere user with that ID' });
    return;
  }
  res.json({ success: true, fiberId: user.fiberId, asset: asset() });
});

/** Anyone can request an invoice to pay a ztr_ identity; it is credited to that user when paid. */
api.post(
  '/pay/:fiberId/invoice',
  async (req: Request<{ fiberId: string }, PayInvoiceResponse, Partial<PayInvoiceRequest>>, res: Response<PayInvoiceResponse>) => {
    if (fiberOff(res)) return;
    const amountUSD = usd(req.body.amountUSD);
    const user = FIBER_ID.test(req.params.fiberId) ? findByFiberId(readData(), req.params.fiberId) : undefined;
    if (!user?.fiberId) {
      res.json({ success: false, message: 'No Zitere user with that ID' });
      return;
    }
    if (!amountUSD) {
      res.json({ success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
      return;
    }
    try {
      res.json({ success: true, invoice: await createUserInvoice(user.phone, user.fiberId, amountUSD) });
    } catch (err) {
      console.error('[Fiber] pay invoice failed', err);
      res.json({ success: false, message: 'Could not create a Fiber invoice. Try again.' });
    }
  },
);

/* ---------- Fiber: send ---------- */

/**
 * Send dollars to a ztr_ ID (inside Zitere, instant) or pay any Fiber invoice
 * (over Fiber Network from Zitere's node; invoices from another Zitere user settle inside Zitere).
 */
api.post('/send', requireAuth, async (req: ApiRequest<'/api/send'>, res: AuthedResponse<'/api/send'>) => {
  const phone = res.locals.phone;
  const to = typeof req.body.to === 'string' ? req.body.to.trim() : '';
  if (!to) {
    res.json({ success: false, message: 'Paste a Fiber invoice or a ztr_ ID' });
    return;
  }

  // 1. ztr_ ID: move dollars between two Zitere users.
  if (FIBER_ID.test(to)) {
    const amountUSD = usd(req.body.amountUSD);
    if (!amountUSD) {
      res.json({ success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
      return;
    }
    const data = readData();
    const from = data.users[phone];
    const recipient = findByFiberId(data, to);
    if (!from || !recipient) {
      res.json({ success: false, message: 'No Zitere user with that ID' });
      return;
    }
    if (recipient.phone === phone) {
      res.json({ success: false, message: 'That is your own ID' });
      return;
    }
    if (amountUSD > from.balanceUSD) {
      res.json({ success: false, message: 'Not enough balance' });
      return;
    }
    from.balanceUSD -= amountUSD;
    recipient.balanceUSD += amountUSD;
    const tx = addTx(data, phone, { type: 'send', amountUSD, status: 'success', counterparty: recipient.fiberId });
    addTx(data, recipient.phone, { type: 'receive', amountUSD, status: 'success', counterparty: from.fiberId });
    writeData(data);
    res.json({ success: true, balanceUSD: from.balanceUSD, tx });
    return;
  }

  // 2. Fiber invoice.
  if (fiberOff(res)) return;
  let parsed;
  try {
    parsed = await parseInvoice(to);
  } catch {
    res.json({ success: false, message: 'That is not a valid Fiber invoice or ztr_ ID' });
    return;
  }
  if (!parsed.rightAsset) {
    res.json({ success: false, message: `Zitere can only pay invoices in ${asset().name}` });
    return;
  }
  if (parsed.expired) {
    res.json({ success: false, message: 'That invoice has expired' });
    return;
  }
  if (!usd(parsed.amountUSD)) {
    res.json({ success: false, message: `Invoice amount must be between $0.01 and $${MAX_USD}` });
    return;
  }
  const amountUSD = parsed.amountUSD;

  // 2a. Issued by Zitere's own node: another Zitere user's invoice, settle inside Zitere.
  if (parsed.ours) {
    const data = readData();
    const from = data.users[phone];
    const inv = data.invoices[parsed.paymentHash];
    const recipient = inv ? data.users[inv.phone] : undefined;
    if (!from || !inv || !recipient || inv.status !== 'open') {
      res.json({ success: false, message: 'That invoice is already paid or no longer valid' });
      return;
    }
    if (recipient.phone === phone) {
      res.json({ success: false, message: 'That is your own invoice' });
      return;
    }
    if (amountUSD > from.balanceUSD) {
      res.json({ success: false, message: 'Not enough balance' });
      return;
    }
    from.balanceUSD -= amountUSD;
    recipient.balanceUSD += amountUSD;
    inv.status = 'paid';
    const tx = addTx(data, phone, { type: 'send', amountUSD, status: 'success', counterparty: recipient.fiberId });
    inv.txId = addTx(data, recipient.phone, {
      type: 'receive',
      amountUSD,
      status: 'success',
      counterparty: from.fiberId,
    }).id;
    writeData(data);
    // Stop the invoice being paid a second time from outside Zitere.
    fiberRpc('cancel_invoice', [{ payment_hash: parsed.paymentHash }]).catch(() => {});
    res.json({ success: true, balanceUSD: from.balanceUSD, tx });
    return;
  }

  // 2b. External invoice: hold the amount, pay over Fiber, refund if it fails.
  let txId: string;
  {
    const data = readData();
    const from = data.users[phone];
    if (!from || amountUSD > from.balanceUSD) {
      res.json({ success: false, message: 'Not enough balance' });
      return;
    }
    from.balanceUSD -= amountUSD;
    txId = addTx(data, phone, {
      type: 'send',
      amountUSD,
      status: 'pending',
      counterparty: 'Fiber Network',
      paymentHash: parsed.paymentHash,
      onFiber: true,
    }).id;
    writeData(data);
  }

  let ok = false;
  let failure = '';
  try {
    const result = await payInvoice(to);
    ok = result.status === 'Success';
    failure = result.failed_error ?? result.status;
  } catch (err) {
    failure = err instanceof Error ? err.message : String(err);
  }

  const data = readData();
  const from = data.users[phone];
  const tx = findTx(data, phone, txId);
  if (!from || !tx) {
    res.json({ success: false, message: 'User not found' });
    return;
  }
  if (ok) {
    tx.status = 'success';
    console.log(`[Fiber] paid $${amountUSD} for ${from.fiberId} (${parsed.paymentHash})`);
  } else {
    tx.status = 'failed';
    tx.note = 'Refunded';
    from.balanceUSD += amountUSD;
    console.warn('[Fiber] payment failed, refunded', parsed.paymentHash, failure);
  }
  writeData(data);
  if (ok) res.json({ success: true, balanceUSD: from.balanceUSD, tx });
  else res.json({ success: false, message: 'The Fiber payment did not go through. Your money was returned.' });
});
