import crypto from 'node:crypto';
import type { OtpProvider, SendResult, VerifyResult } from '../types/index.js';

const OTP = { length: 6, ttlMinutes: 5, maxAttempts: 5 };

interface Pending {
  hash: string;
  expiresAt: number;
  attemptsLeft: number;
}

const hash = (code: string) => crypto.createHash('sha256').update(code).digest('hex');

/**
 * Local provider for development: generates a real random code, prints it in
 * the backend terminal instead of sending an SMS, and checks it properly.
 */
export class ConsoleOtpProvider implements OtpProvider {
  readonly name = 'console';
  private readonly pending = new Map<string, Pending>();

  async send(phone: string): Promise<SendResult> {
    const code = crypto.randomInt(0, 10 ** OTP.length).toString().padStart(OTP.length, '0');
    this.pending.set(phone, {
      hash: hash(code),
      expiresAt: Date.now() + OTP.ttlMinutes * 60_000,
      attemptsLeft: OTP.maxAttempts,
    });
    console.log(`\n  [OTP] code for ${phone}: ${code}  (no SMS sent: Message Central not configured)\n`);
    return { ok: true };
  }

  async verify(phone: string, code: string): Promise<VerifyResult> {
    const p = this.pending.get(phone);
    if (!p) return { ok: false, message: 'No code requested. Tap resend.' };
    if (Date.now() > p.expiresAt) {
      this.pending.delete(phone);
      return { ok: false, message: 'Code expired. Tap resend.' };
    }
    if (hash(code) !== p.hash) {
      p.attemptsLeft -= 1;
      if (p.attemptsLeft <= 0) {
        this.pending.delete(phone);
        return { ok: false, message: 'Too many wrong attempts. Tap resend.' };
      }
      return { ok: false, message: 'Wrong code. Try again.' };
    }
    this.pending.delete(phone);
    return { ok: true };
  }
}
