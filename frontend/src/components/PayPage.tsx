import { useEffect, useState, type FormEvent } from 'react'
import { payInvoice, payProfile } from '../api'
import InvoiceBox from './InvoiceBox'
import { Button, Input } from './ui'
import type { FiberAsset, FiberInvoice, PayPageProps } from '../types'

function requestedAmount() {
  const raw = Number(new URLSearchParams(window.location.search).get('amount'))
  if (!Number.isFinite(raw) || raw <= 0) return ''
  return (Math.round(raw * 100) / 100).toFixed(2)
}

function requestedNote() {
  return (new URLSearchParams(window.location.search).get('note') ?? '').trim().slice(0, 80)
}

/** Public page at /pay/<ztr_ID>: anyone can pay a Zitere user over Fiber Network. */
export default function PayPage({ fiberId }: PayPageProps) {
  const [asset, setAsset] = useState<FiberAsset | null>(null)
  const [error, setError] = useState('')
  const [amount, setAmount] = useState(requestedAmount)
  const [note] = useState(requestedNote)
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<FiberInvoice | null>(null)
  const asked = requestedAmount()

  useEffect(() => {
    payProfile(fiberId)
      .then((r) => (r.success ? setAsset(r.asset) : setError(r.message)))
      .catch(() => setError('Could not reach Zitere'))
  }, [fiberId])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = Number(amount)
    if (!value || value <= 0) return setError('Enter an amount')
    setBusy(true)
    setError('')
    try {
      const r = await payInvoice(fiberId, Math.round(value * 100) / 100)
      if (r.success) setInvoice(r.invoice)
      else setError(r.message)
    } catch {
      setError('Could not reach Zitere')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <p className="text-sm text-slate-500">{asked ? 'Payment request' : 'Pay a Zitere user'}</p>
      <p className="my-2 font-mono text-xl font-semibold text-slate-900">{fiberId}</p>
      {asked && !invoice && (
        <div className="mb-3 rounded-2xl bg-slate-900 px-4 py-3 text-white">
          <p className="text-xs text-slate-400">Requested</p>
          <p className="text-2xl font-semibold tabular-nums">${asked}</p>
          {note ? <p className="mt-1 text-sm text-slate-300">{note}</p> : null}
        </div>
      )}
      {asset && (
        <p className="text-sm text-slate-600">
          Paid over Fiber Network ({asset.network}, settles as {asset.name}). The money lands in their Zitere dollar
          balance.
        </p>
      )}
      {asset && !invoice && (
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
          <Button type="submit" disabled={busy}>
            {busy ? 'Creating invoice…' : 'Get Fiber invoice'}
          </Button>
        </form>
      )}
      {invoice && <InvoiceBox invoice={invoice} />}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  )
}
