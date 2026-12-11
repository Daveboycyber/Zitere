import type { Tx, User } from '@zitere/shared';

/** A signed-in session. Stored under the SHA-256 of its token, never the token itself. */
export interface Session {
  phone: string;
  expiresAt: number;
}

/** A Fiber invoice Zitere's node issued for a user's ztr_ identity. */
export interface StoredInvoice {
  phone: string;
  fiberId: string;
  amountUSD: number;
  invoice: string;
  createdAt: string;
  expiresAt: string;
  status: 'open' | 'paid' | 'expired';
  /** History entry created when it is paid. */
  txId?: string;
  /** Who paid, shown in history when it is paid (default "Fiber Network"). */
  label?: string;
}

/** In-memory snapshot of the SQLite store (users, sessions, invoices, history). */
export interface Data {
  users: Record<string, User>;
  sessions: Record<string, Session>;
  /** Keyed by Fiber payment hash. */
  invoices: Record<string, StoredInvoice>;
  /** Keyed by phone, newest first. */
  history: Record<string, Tx[]>;
}
