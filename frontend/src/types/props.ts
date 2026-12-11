import type { ButtonHTMLAttributes, InputHTMLAttributes } from 'react'
import type { FaucetInfo, FiberAsset, FiberInvoice, Tx, User } from '@zitere/shared'
import type { OtpSession, SetStatus } from './app'

/* ---------- ui ---------- */

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary'
}

export type InputProps = InputHTMLAttributes<HTMLInputElement>

/* ---------- screens ---------- */

export interface EmailScreenProps {
  onSent: (session: OtpSession) => void
  setStatus: SetStatus
}

export interface OtpScreenProps {
  session: OtpSession
  onResent: (session: OtpSession) => void
  onChangeEmail: () => void
  onVerified: (user: User) => void
  setStatus: SetStatus
}

export interface WalletScreenProps {
  balanceUSD: number
  fiberId: string
  history: Tx[]
  asset: FiberAsset | null
  /** Testnet test-dollar faucet; null when it is off. */
  faucet: FaucetInfo | null
  claiming: boolean
  onGetTestDollars: () => void
  onAddMoney: () => void
  onCashOut: () => void
  onReceive: () => void
  onSend: () => void
  /** Opens merchant till (amount → QR → Fiber invoice). */
  onTill?: () => void
  onSignOut: () => void
  setStatus: SetStatus
}

export interface AddMoneyScreenProps {
  ngnPerUsd: number
  rateIsDemo: boolean
  onDone: (balanceUSD: number) => void
  onBack: () => void
  setStatus: SetStatus
}

export interface CashOutScreenProps {
  balanceUSD: number
  ngnPerUsd: number
  rateIsDemo: boolean
  onDone: (balanceUSD: number) => void
  onBack: () => void
  setStatus: SetStatus
}

export interface ReceiveScreenProps {
  fiberId: string
  /** Optional; used when receive supports amount request links. */
  ngnPerUsd?: number
  rateIsDemo?: boolean
  /** Called when the invoice is paid, to reload balance and history. */
  onPaid: () => void
  onBack: () => void
  setStatus: SetStatus
}

export interface SendScreenProps {
  balanceUSD: number
  ngnPerUsd?: number
  rateIsDemo?: boolean
  onDone: (balanceUSD: number) => void
  onBack: () => void
  setStatus: SetStatus
}

export interface TillScreenProps {
  fiberId: string
  onPaid: () => void
  onBack: () => void
  setStatus: SetStatus
}

export interface InvoiceBoxProps {
  invoice: FiberInvoice
  onPaid?: () => void
}

export interface PayPageProps {
  fiberId: string
}
