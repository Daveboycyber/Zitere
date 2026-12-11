import { useMemo, useState, type FormEvent } from 'react'
import { payLink, receive } from '../api'
import InvoiceBox from './InvoiceBox'
import { Button, Input } from './ui'
import type { FiberInvoice, ReceiveScreenProps } from '../types'

const QUICK_USD = [5, 10, 25, 50]
const NOTE_MAX = 80

function dollars(raw: string) {
  const value = Number(raw)
  if (!Number.isFinite(value) || value <= 0) return null
  return Math.round(value * 100) / 100
}

/** Request an exact amount. The link opens the public pay page with the amount and note filled in. */
export default function ReceiveScreen({
  fiberId,
  ngnPerUsd,
  rateIsDemo,
  onPaid,
  onBack,
  setStatus,
}: ReceiveScreenProps) {
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<FiberInvoice | null>(null)

  const usd = dollars(amount)
  const ngn = useMemo(() => (usd && ngnPerUsd ? Math.round(usd * ngnPerUsd) : null), [usd, ngnPerUsd])
  const requestUrl = usd ? payLink(fiberId, { amountUSD: usd, note }) : payLink(fiberId)

  async function copyRequest() {
    if (!usd) return setStatus('Enter an amount to request')
    await navigator.clipboard.writeText(requestUrl)
    setStatus('Request link copied')
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!usd) return setStatus('Enter an amount')
    setBusy(true)
    setStatus('Creating Fiber invoice…')
    try {
      const data = await receive(usd)
      if (data.success) {
        setInvoice(data.invoice)
        setStatus('')
      } else setStatus(data.message)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <p className="text-sm font-medium text-slate-800">Request dollars</p>
      <p className="mt-1 text-sm text-slate-500">
        Share a link with the amount filled in. Anyone who opens it pays you on Fiber.
      </p>

      <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
        {rateIsDemo ? 'Demo rate' : 'Rate'}: <strong>₦{ngnPerUsd.toLocaleString('en-NG')} = $1</strong>
      </p>

      {!invoice && (
        <form onSubmit={submit}>
          <Input
            type="number"
            placeholder="Amount in $"
            min={0.01}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
          />
          <div className="mb-2 flex flex-wrap gap-2">
            {QUICK_USD.map((n) => (
              <button
                key={n}
                type="button"
                disabled={busy}
                onClick={() => setAmount(n.toFixed(2))}
                className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                ${n}
              </button>
            ))}
          </div>
          {ngn !== null && (
            <p className="mb-2 text-sm text-slate-600">
              They pay <strong>${usd?.toFixed(2)}</strong> · about <strong>₦{ngn.toLocaleString('en-NG')}</strong>
            </p>
          )}
          <Input
            type="text"
            placeholder="Note (optional)"
            maxLength={NOTE_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button type="button" onClick={() => void copyRequest()} disabled={!usd}>
            Copy request link
          </Button>
          <Button type="submit" variant="secondary" disabled={busy || !usd}>
            {busy ? 'Creating invoice…' : 'Or create a Fiber invoice'}
          </Button>
        </form>
      )}

      {invoice && <InvoiceBox invoice={invoice} onPaid={onPaid} />}

      <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
          {usd ? 'This request' : 'Open pay link'}
        </p>
        <p className="mt-1 break-all font-mono text-xs text-slate-600">{requestUrl}</p>
      </div>

      <Button type="button" variant="secondary" onClick={onBack}>
        Back
      </Button>
    </div>
  )
}
