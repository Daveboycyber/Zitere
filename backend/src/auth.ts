import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { readData, writeData } from './store.js';

const SESSION_DAYS = 30;
const hash = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

/** Creates a session for a verified email and returns its token (shown to the client once). */
export function createSession(email: string): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const data = readData();
  const now = Date.now();
  for (const [k, s] of Object.entries(data.sessions)) if (s.expiresAt < now) delete data.sessions[k];
  data.sessions[hash(token)] = { email, expiresAt: now + SESSION_DAYS * 86_400_000 };
  writeData(data);
  return token;
}

export function deleteSession(token: string): void {
  const data = readData();
  delete data.sessions[hash(token)];
  writeData(data);
}

export function bearer(req: Request): string | null {
  const m = /^Bearer (.+)$/.exec(req.get('authorization') ?? '');
  return m ? m[1] : null;
}

/**
 * Requires `Authorization: Bearer <token>`. Sets `res.locals.email` to the signed-in user's email;
 * handlers must use that, never a email number from the request body.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = bearer(req);
  const session = token ? readData().sessions[hash(token)] : undefined;
  if (!session || session.expiresAt < Date.now()) {
    res.status(401).json({ success: false, message: 'Please sign in again' });
    return;
  }
  res.locals.email = session.email;
  next();
}
