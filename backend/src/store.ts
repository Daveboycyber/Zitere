import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { Tx, TxStatus, TxType, User } from '@zitere/shared';
import { DATA_FILE, LEGACY_JSON } from './config.js';
import type { Data, Session, StoredInvoice } from './types/index.js';

/**
 * SQLite store with the same snapshot API as the old JSON file.
 * Callers still do readData() → mutate → writeData() with no `await` in between.
 * One writeData() is a single transaction, so a crash cannot leave a half-written file.
 */

const toCents = (usd: number) => Math.round(usd * 100);
const fromCents = (cents: number) => cents / 100;

let db: DatabaseSync | null = null;

function database(): DatabaseSync {
  if (db) return db;
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const next = new DatabaseSync(DATA_FILE);
  next.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      phone TEXT PRIMARY KEY,
      balance_cents INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      fiber_id TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS users_fiber_id ON users(fiber_id) WHERE fiber_id IS NOT NULL;
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      phone TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS invoices (
      payment_hash TEXT PRIMARY KEY,
      phone TEXT NOT NULL,
      fiber_id TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      invoice TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      status TEXT NOT NULL,
      tx_id TEXT
    );
    CREATE TABLE IF NOT EXISTS history (
      id TEXT PRIMARY KEY,
      phone TEXT NOT NULL,
      type TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      position INTEGER NOT NULL,
      counterparty TEXT,
      payment_hash TEXT,
      on_fiber INTEGER,
      note TEXT
    );
    CREATE INDEX IF NOT EXISTS history_phone ON history(phone, position);
  `);
  db = next;
  importLegacyJson();
  return next;
}

function importLegacyJson(): void {
  const count = database().prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number };
  if (count.n > 0 || !fs.existsSync(LEGACY_JSON)) return;
  let raw: Partial<Data>;
  try {
    raw = JSON.parse(fs.readFileSync(LEGACY_JSON, 'utf8')) as Partial<Data>;
  } catch {
    return;
  }
  writeData({
    users: raw.users ?? {},
    sessions: raw.sessions ?? {},
    invoices: raw.invoices ?? {},
    history: raw.history ?? {},
  });
  console.log(`[store] imported ${LEGACY_JSON} into ${DATA_FILE}`);
}

export function readData(): Data {
  const conn = database();
  const users: Record<string, User> = {};
  for (const row of conn.prepare('SELECT phone, balance_cents, created_at, fiber_id FROM users').all() as unknown as UserRow[]) {
    users[row.phone] = {
      phone: row.phone,
      balanceUSD: fromCents(row.balance_cents),
      createdAt: row.created_at,
      ...(row.fiber_id ? { fiberId: row.fiber_id } : {}),
    };
  }

  const sessions: Record<string, Session> = {};
  for (const row of conn.prepare('SELECT token_hash, phone, expires_at FROM sessions').all() as unknown as SessionRow[]) {
    sessions[row.token_hash] = { phone: row.phone, expiresAt: row.expires_at };
  }

  const invoices: Record<string, StoredInvoice> = {};
  for (const row of conn.prepare(
    'SELECT payment_hash, phone, fiber_id, amount_cents, invoice, created_at, expires_at, status, tx_id FROM invoices',
  ).all() as unknown as InvoiceRow[]) {
    invoices[row.payment_hash] = {
      phone: row.phone,
      fiberId: row.fiber_id,
      amountUSD: fromCents(row.amount_cents),
      invoice: row.invoice,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      status: row.status,
      ...(row.tx_id ? { txId: row.tx_id } : {}),
    };
  }

  const history: Record<string, Tx[]> = {};
  for (const row of conn.prepare(
    `SELECT id, phone, type, amount_cents, status, created_at, counterparty, payment_hash, on_fiber, note
     FROM history ORDER BY phone, position`,
  ).all() as unknown as HistoryRow[]) {
    const tx: Tx = {
      id: row.id,
      type: row.type,
      amountUSD: fromCents(row.amount_cents),
      status: row.status,
      createdAt: row.created_at,
      ...(row.counterparty ? { counterparty: row.counterparty } : {}),
      ...(row.payment_hash ? { paymentHash: row.payment_hash } : {}),
      ...(row.on_fiber ? { onFiber: true } : {}),
      ...(row.note ? { note: row.note } : {}),
    };
    (history[row.phone] ??= []).push(tx);
  }

  return { users, sessions, invoices, history };
}

export function writeData(data: Data): void {
  const conn = database();
  const insertUser = conn.prepare(
    'INSERT INTO users (phone, balance_cents, created_at, fiber_id) VALUES (?, ?, ?, ?)',
  );
  const insertSession = conn.prepare(
    'INSERT INTO sessions (token_hash, phone, expires_at) VALUES (?, ?, ?)',
  );
  const insertInvoice = conn.prepare(
    `INSERT INTO invoices (payment_hash, phone, fiber_id, amount_cents, invoice, created_at, expires_at, status, tx_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertTx = conn.prepare(
    `INSERT INTO history (id, phone, type, amount_cents, status, created_at, position, counterparty, payment_hash, on_fiber, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  conn.exec('BEGIN IMMEDIATE');
  try {
    conn.exec('DELETE FROM history; DELETE FROM invoices; DELETE FROM sessions; DELETE FROM users;');
    for (const user of Object.values(data.users)) {
      insertUser.run(user.phone, toCents(user.balanceUSD), user.createdAt, user.fiberId ?? null);
    }
    for (const [tokenHash, session] of Object.entries(data.sessions)) {
      insertSession.run(tokenHash, session.phone, session.expiresAt);
    }
    for (const [paymentHash, inv] of Object.entries(data.invoices)) {
      insertInvoice.run(
        paymentHash,
        inv.phone,
        inv.fiberId,
        toCents(inv.amountUSD),
        inv.invoice,
        inv.createdAt,
        inv.expiresAt,
        inv.status,
        inv.txId ?? null,
      );
    }
    for (const [phone, txs] of Object.entries(data.history)) {
      txs.forEach((tx, position) => {
        insertTx.run(
          tx.id,
          phone,
          tx.type,
          toCents(tx.amountUSD),
          tx.status,
          tx.createdAt,
          position,
          tx.counterparty ?? null,
          tx.paymentHash ?? null,
          tx.onFiber ? 1 : null,
          tx.note ?? null,
        );
      });
    }
    conn.exec('COMMIT');
  } catch (err) {
    conn.exec('ROLLBACK');
    throw err;
  }
}

/** Adds a history entry for a user (newest first) and returns it. */
export function addTx(data: Data, phone: string, tx: Omit<Tx, 'id' | 'createdAt'>): Tx {
  const entry: Tx = { id: randomUUID(), createdAt: new Date().toISOString(), ...tx };
  (data.history[phone] ??= []).unshift(entry);
  return entry;
}

export function findTx(data: Data, phone: string, id: string): Tx | undefined {
  return data.history[phone]?.find((t) => t.id === id);
}

/** Finds the user that owns a ztr_ identity. */
export function findByFiberId(data: Data, fiberId: string) {
  return Object.values(data.users).find((u) => u.fiberId === fiberId);
}

interface UserRow {
  phone: string;
  balance_cents: number;
  created_at: string;
  fiber_id: string | null;
}
interface SessionRow {
  token_hash: string;
  phone: string;
  expires_at: number;
}
interface InvoiceRow {
  payment_hash: string;
  phone: string;
  fiber_id: string;
  amount_cents: number;
  invoice: string;
  created_at: string;
  expires_at: string;
  status: StoredInvoice['status'];
  tx_id: string | null;
}
interface HistoryRow {
  id: string;
  phone: string;
  type: TxType;
  amount_cents: number;
  status: TxStatus;
  created_at: string;
  counterparty: string | null;
  payment_hash: string | null;
  on_fiber: number | null;
  note: string | null;
}
