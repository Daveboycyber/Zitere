import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import type { Tx } from '@zitere/shared';
import { DATA_FILE } from './config.js';
import type { Data } from './types/index.js';

/**
 * Demo storage in a JSON file. Every read-modify-write must finish without an `await`
 * in between, so concurrent requests cannot overwrite each other's changes.
 */
export function readData(): Data {
  let raw: Partial<Data> = {};
  try {
    raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as Partial<Data>;
  } catch {
    // missing or empty file: start fresh
  }
  return {
    users: raw.users ?? {},
    sessions: raw.sessions ?? {},
    invoices: raw.invoices ?? {},
    history: raw.history ?? {},
  };
}

export function writeData(data: Data): void {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2) + '\n');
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
