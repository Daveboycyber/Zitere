import type { Tx, User } from './user.js';

/* ---------- common ---------- */

/** Every failed POST endpoint returns this shape. */
export interface ApiError {
  success: false;
  message: string;
}

/** A successful payload `T` or an `ApiError`. Narrow on `success`. */
export type ApiResult<T> = ({ success: true } & T) | ApiError;

/* ---------- GET /api/health ---------- */

export interface HealthResponse {
  status: 'ok';
  message: string;
}

/* ---------- POST /api/send-otp ---------- */

export interface SendOtpRequest {
  phone: string;
}

export type SendOtpResponse = ApiResult<{
  message: string;
  /** Normalised international number, e.g. 2348031234567. */
  phone: string;
  codeLength: number;
  resendAfterSeconds: number;
}>;

/* ---------- POST /api/verify-otp ---------- */

export interface VerifyOtpRequest {
  phone: string;
  otp: string;
}

export type VerifyOtpResponse = ApiResult<{
  message: string;
  user: User;
  /** Session token: send as `Authorization: Bearer <token>` on every signed-in call. */
  token: string;
}>;

/* ---------- GET /api/me (signed in) ---------- */

export type MeResponse = ApiResult<{
  user: User;
  history: Tx[];
  asset: FiberAsset;
  /** Naira per 1 USD used for add-money / cash-out conversion. */
  ngnPerUsd: number;
  /** True while the rate is fixed for the demo (not a live market feed). */
  rateIsDemo: boolean;
  /** Test-dollar faucet for this user; null when the faucet is off. */
  faucet: FaucetInfo | null;
}>;

/** The testnet asset Zitere uses as "dollars" on Fiber. 1 unit = $1 in this demo. */
export interface FiberAsset {
  name: string;
  network: 'testnet' | 'mainnet';
}

/* ---------- POST /api/add-money ---------- */

export interface AddMoneyRequest {
  amountNGN: number;
}

export type AddMoneyResponse = ApiResult<{
  balanceUSD: number;
  addedUSD: number;
  amountNGN: number;
  ngnPerUsd: number;
  rateIsDemo: boolean;
}>;

/* ---------- POST /api/cash-out ---------- */

export interface CashOutRequest {
  amountUSD: number;
}

export type CashOutResponse = ApiResult<{
  balanceUSD: number;
  removedUSD: number;
  amountNGN: number;
  ngnPerUsd: number;
  rateIsDemo: boolean;
}>;

/* ---------- POST /api/receive (signed in) ---------- */

export interface ReceiveRequest {
  amountUSD: number;
}

/** A Fiber invoice for the signed-in user's ztr_ identity. */
export interface FiberInvoice {
  /** Encoded invoice ("fibt1..."): any Fiber wallet can pay it. */
  invoice: string;
  paymentHash: string;
  amountUSD: number;
  fiberId: string;
  expiresAt: string;
}

export type ReceiveResponse = ApiResult<{ invoice: FiberInvoice }>;

/* ---------- POST /api/send (signed in) ---------- */

export interface SendRequest {
  /** A Fiber invoice ("fibt1...") or another user's ztr_ ID. */
  to: string;
  /** Needed when `to` is a ztr_ ID; ignored for invoices (the invoice has the amount). */
  amountUSD?: number;
}

export type SendResponse = ApiResult<{ balanceUSD: number; tx: Tx }>;

/* ---------- POST /api/faucet (signed in, testnet) ---------- */

/** Testnet test dollars, paid to the user's ztr_ identity over Fiber by a second Fiber node. */
export interface FaucetInfo {
  /** What the next claim pays (0 once the user's limit is used up). */
  amountUSD: number;
  /** What this user can still claim in total. */
  remainingUSD: number;
}

export type FaucetResponse = ApiResult<{
  balanceUSD: number;
  amountUSD: number;
  /** Fiber payment hash of the faucet payment. */
  paymentHash: string;
  faucet: FaucetInfo | null;
}>;

/* ---------- GET /api/invoice/:paymentHash ---------- */

export type InvoiceStatusResponse = ApiResult<{ status: 'open' | 'paid' | 'expired' }>;

/* ---------- public pay page: GET /api/pay/:fiberId, POST /api/pay/:fiberId/invoice ---------- */

export type PayProfileResponse = ApiResult<{ fiberId: string; asset: FiberAsset }>;

export interface PayInvoiceRequest {
  amountUSD: number;
}

export type PayInvoiceResponse = ApiResult<{ invoice: FiberInvoice }>;

/* ---------- route map ---------- */

/** Request/response pair for each POST endpoint, keyed by path. */
export interface ApiRoutes {
  '/api/send-otp': { req: SendOtpRequest; res: SendOtpResponse };
  '/api/verify-otp': { req: VerifyOtpRequest; res: VerifyOtpResponse };
  '/api/add-money': { req: AddMoneyRequest; res: AddMoneyResponse };
  '/api/cash-out': { req: CashOutRequest; res: CashOutResponse };
  '/api/receive': { req: ReceiveRequest; res: ReceiveResponse };
  '/api/send': { req: SendRequest; res: SendResponse };
  '/api/faucet': { req: Record<string, never>; res: FaucetResponse };
  '/api/logout': { req: Record<string, never>; res: ApiResult<object> };
}

export type ApiPath = keyof ApiRoutes;

/* ---------- GET /api/fiber/status ---------- */

export interface FiberStatus {
  network: 'testnet' | 'mainnet';
  nodeName: string;
  pubkey: string;
  version: string;
  peers: number;
  channels: number;
  pendingChannels: number;
  /** Funds on the CKB chain, not yet inside channels. Whole units (CKB, RUSD). */
  onChain: { ckb: number; stablecoin: number; stablecoinName: string };
}

export type FiberStatusResponse = ApiResult<{ fiber: FiberStatus }>;
