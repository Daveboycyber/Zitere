import type {
  OtpProvider,
  SendResult,
  VerifyResult,
} from '../types/index.js';

const BASE_URL = 'https://cpaas.messagecentral.com';
const OTP = { length: 6, ttlMinutes: 10, maxAttempts: 5 } as const;
const MESSAGE_CENTRAL = {
  customerId: process.env.MESSAGE_CENTRAL_CUSTOMER_ID ?? '',
  password: process.env.MESSAGE_CENTRAL_PASSWORD ?? '',
};

interface MessageCentralResponse<T> {
  data?: T & { responseCode?: number | string };
  responseCode?: number | string;
}

interface MessageCentralTokenResponse {
  token?: string;
  data?: { authToken?: string };
}

interface MessageCentralSendData {
  verificationId?: string | number;
}

interface MessageCentralValidateData {
  verificationStatus?: string;
}

/** Message Central response codes we act on (docs: VerifyNow API → error codes). */
const CODE = {
  success: 200,
  requestAlreadyExists: 506,
  wrongOtp: 702,
  alreadyVerified: 703,
  expired: 705,
  limitReached: 800,
} as const;

interface Pending {
  verificationId: string;
  expiresAt: number;
  attemptsLeft: number;
}

/** The code can sit in data.responseCode, the top-level responseCode, or only the HTTP status. */
function responseCode<T>(httpStatus: number, body: MessageCentralResponse<T>): number {
  return Number(body.data?.responseCode ?? body.responseCode ?? httpStatus);
}

/**
 * Sends real SMS codes through Message Central's VerifyNow API.
 * Message Central generates and checks the code; we keep the verificationId per phone.
 */
export class MessageCentralOtpProvider implements OtpProvider {
  readonly name = 'messagecentral';
  private readonly pending = new Map<string, Pending>();
  private token: string | null = null;

  private async fetchToken(): Promise<string> {
    const params = new URLSearchParams({
      customerId: MESSAGE_CENTRAL.customerId,
      key: Buffer.from(MESSAGE_CENTRAL.password).toString('base64'),
      scope: 'NEW',
    });
    const res = await fetch(`${BASE_URL}/auth/v1/authentication/token?${params}`, {
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as MessageCentralTokenResponse;
    const token = body.token ?? body.data?.authToken;
    if (!res.ok || !token) {
      throw new Error(`token request failed (HTTP ${res.status}): ${JSON.stringify(body)}`);
    }
    this.token = token;
    return token;
  }

  /** Calls the API with a cached token, fetching a fresh one once if it was rejected. */
  private async call<T>(method: 'GET' | 'POST', path: string, params: Record<string, string>) {
    const url = `${BASE_URL}${path}?${new URLSearchParams(params)}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = this.token ?? (await this.fetchToken());
      const res = await fetch(url, {
        method,
        headers: { authToken: token },
        signal: AbortSignal.timeout(15_000),
      });
      if ((res.status === 401 || res.status === 403) && attempt === 0) {
        this.token = null;
        continue;
      }
      const body = (await res.json().catch(() => ({}))) as MessageCentralResponse<T>;
      return { code: responseCode(res.status, body), body };
    }
    throw new Error('Message Central rejected a fresh token');
  }

  async send(phone: string): Promise<SendResult> {
    // toInternationalNG gives 234XXXXXXXXXX; Message Central wants the country code separately.
    const params = {
      customerId: MESSAGE_CENTRAL.customerId,
      countryCode: '234',
      mobileNumber: phone.slice(3),
      flowType: 'SMS',
      otpLength: String(OTP.length),
    };

    try {
      const { code, body } = await this.call<MessageCentralSendData>('POST', '/verification/v3/send', params);
      const verificationId = body.data?.verificationId;
      if (code === CODE.success && verificationId) {
        this.pending.set(phone, {
          verificationId: String(verificationId),
          expiresAt: Date.now() + OTP.ttlMinutes * 60_000,
          attemptsLeft: OTP.maxAttempts,
        });
        console.log(`[MessageCentral] code sent to ${phone}`);
        return { ok: true };
      }
      console.error('[MessageCentral] send failed', code, body);
      if (code === CODE.requestAlreadyExists) {
        return { ok: false, message: 'A code was just sent. Wait a minute and try again.' };
      }
      if (code === CODE.limitReached) {
        return { ok: false, message: 'Too many codes requested. Try again later.' };
      }
      return { ok: false, message: 'Could not send SMS. Try again shortly.' };
    } catch (err) {
      console.error('[MessageCentral] send error', err);
      return { ok: false, message: 'Could not reach SMS service. Try again.' };
    }
  }

  async verify(phone: string, code: string): Promise<VerifyResult> {
    const p = this.pending.get(phone);
    if (!p) return { ok: false, message: 'No code requested. Tap resend.' };
    if (Date.now() > p.expiresAt) {
      this.pending.delete(phone);
      return { ok: false, message: 'Code expired. Tap resend.' };
    }

    try {
      const { code: rc, body } = await this.call<MessageCentralValidateData>('GET', '/verification/v3/validateOtp', {
        customerId: MESSAGE_CENTRAL.customerId,
        verificationId: p.verificationId,
        code,
      });
      if (rc === CODE.success && body.data?.verificationStatus === 'VERIFICATION_COMPLETED') {
        this.pending.delete(phone);
        return { ok: true };
      }
      console.warn('[MessageCentral] verify rejected', rc, body);
      if (rc === CODE.expired || rc === CODE.alreadyVerified) {
        this.pending.delete(phone);
        return { ok: false, message: 'Code expired. Tap resend.' };
      }
      // Wrong code (702) or anything else: count it locally so the code can't be brute-forced.
      p.attemptsLeft -= 1;
      if (p.attemptsLeft <= 0) {
        this.pending.delete(phone);
        return { ok: false, message: 'Too many wrong attempts. Tap resend.' };
      }
      return { ok: false, message: 'Wrong code. Try again.' };
    } catch (err) {
      console.error('[MessageCentral] verify error', err);
      return { ok: false, message: 'Could not reach SMS service. Try again.' };
    }
  }

  /** Fetches a token at startup so bad credentials show up immediately. */
  async checkConnection(): Promise<void> {
    try {
      await this.fetchToken();
      console.log('[MessageCentral] connected: auth token OK');
    } catch (err) {
      console.error(
        '[MessageCentral] cannot get auth token: check MESSAGE_CENTRAL_CUSTOMER_ID and MESSAGE_CENTRAL_PASSWORD',
        err instanceof Error ? err.message : err,
      );
    }
  }
}
