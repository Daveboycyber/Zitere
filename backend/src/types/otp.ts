/** Result of trying to send a code. */
export type SendResult =
  | { ok: true }
  | { ok: false; message: string };

/** Result of checking a code the user typed. */
export type VerifyResult =
  | { ok: true }
  | { ok: false; message: string };

/** Something that can send and check one-time codes (Message Central, console, ...). */
export interface OtpProvider {
  readonly name: string;
  send(email: string): Promise<SendResult>;
  verify(email: string, code: string): Promise<VerifyResult>;
}

/* ---------- Message Central VerifyNow API shapes (https://www.messagecentral.com/product/verify-now/api) ---------- */

/** Envelope around every VerifyNow response. Error codes may sit at either level. */
export interface MessageCentralResponse<T> {
  responseCode?: number | string;
  message?: string;
  data?: T & { responseCode?: number | string; errorMessage?: string | null };
}

export interface MessageCentralTokenResponse {
  status?: number;
  /** Where the live API returns the token. */
  token?: string;
  /** Where the docs sample puts it. */
  data?: { authToken?: string | null };
}

export interface MessageCentralSendData {
  verificationId?: string | number;
  mobileNumber?: string;
  timeout?: string;
  transactionId?: string;
}

export interface MessageCentralValidateData {
  verificationId?: string | number;
  mobileNumber?: string;
  /** "VERIFICATION_COMPLETED" on success. */
  verificationStatus?: string;
  transactionId?: string;
}
