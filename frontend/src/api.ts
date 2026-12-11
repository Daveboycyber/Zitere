import type {
  AddMoneyResponse,
  ApiPath,
  ApiRoutes,
  CashOutResponse,
  FaucetResponse,
  InvoiceStatusResponse,
  MeResponse,
  PayInvoiceResponse,
  PayProfileResponse,
  ReceiveResponse,
  SendOtpResponse,
  SendResponse,
  VerifyOtpResponse,
} from './types'

/** API origin: empty when the backend serves the app; set VITE_API_URL for GitHub Pages. */
const API = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

/** The app's base path ("/" locally, "/Zitere/" on GitHub Pages). */
export const BASE = import.meta.env.BASE_URL

/* ---------- session token (kept in this browser) ---------- */

const TOKEN_KEY = 'zitere.session'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

function headers(): HeadersInit {
  const token = getToken()
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

/** POST to a known endpoint; request and response types come from the route map. */
async function post<P extends ApiPath>(path: P, body: ApiRoutes[P]['req']): Promise<ApiRoutes[P]['res']> {
  const res = await fetch(API + path, { method: 'POST', headers: headers(), body: JSON.stringify(body) })
  return res.json() as Promise<ApiRoutes[P]['res']>
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(API + path, { headers: headers() })
  return res.json() as Promise<T>
}

/* ---------- sign in ---------- */

export const sendOtp = (email: string): Promise<SendOtpResponse> => post('/api/send-otp', { email })

export async function verifyOtp(email: string, otp: string): Promise<VerifyOtpResponse> {
  const data = await post('/api/verify-otp', { email, otp })
  if (data.success) setToken(data.token)
  return data
}

export const me = (): Promise<MeResponse> => get('/api/me')

export async function logout(): Promise<void> {
  await post('/api/logout', {}).catch(() => {})
  clearToken()
}

/* ---------- money ---------- */

export const addMoney = (amountNGN: number): Promise<AddMoneyResponse> => post('/api/add-money', { amountNGN })

export const cashOut = (amountUSD: number): Promise<CashOutResponse> => post('/api/cash-out', { amountUSD })

/* ---------- Fiber ---------- */

/** Testnet: ask the faucet node to pay test dollars to your ztr_ identity over Fiber. */
export const claimFaucet = (): Promise<FaucetResponse> => post('/api/faucet', {})

export const receive = (amountUSD: number): Promise<ReceiveResponse> => post('/api/receive', { amountUSD })

export const send = (to: string, amountUSD?: number): Promise<SendResponse> => post('/api/send', { to, amountUSD })

export const invoiceStatus = (paymentHash: string): Promise<InvoiceStatusResponse> =>
  get(`/api/invoice/${encodeURIComponent(paymentHash)}`)

/* ---------- public pay page ---------- */

export const payProfile = (fiberId: string): Promise<PayProfileResponse> =>
  get(`/api/pay/${encodeURIComponent(fiberId)}`)

export async function payInvoice(fiberId: string, amountUSD: number): Promise<PayInvoiceResponse> {
  const res = await fetch(`${API}/api/pay/${encodeURIComponent(fiberId)}/invoice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amountUSD }),
  })
  return res.json() as Promise<PayInvoiceResponse>
}

/** Link anyone can open to pay a ztr_ identity. Optional amount and note make it a request. */
export function payLink(fiberId: string, request?: { amountUSD?: number; note?: string }) {
  const url = new URL(`pay/${encodeURIComponent(fiberId)}`, window.location.origin + BASE)
  if (request?.amountUSD && request.amountUSD > 0) url.searchParams.set('amount', request.amountUSD.toFixed(2))
  const note = request?.note?.trim().slice(0, 80)
  if (note) url.searchParams.set('note', note)
  return url.toString()
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
