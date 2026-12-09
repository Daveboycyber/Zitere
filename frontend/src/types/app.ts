/** Screens the single-card app can show. */
export type Screen = 'loading' | 'phone' | 'otp' | 'wallet' | 'add-money' | 'cash-out' | 'receive' | 'send'

/** Sets the status line under the card. Pass '' to clear it. */
export type SetStatus = (message: string) => void

/** What the OTP screen needs after a code is sent. */
export interface OtpSession {
  /** Normalised number from the server, e.g. 2348031234567. */
  phone: string
  /** What the user typed, for display. */
  displayPhone: string
  codeLength: number
  resendAfterSeconds: number
  /** Date.now() when the code was sent; drives the resend countdown. */
  sentAt: number
}
