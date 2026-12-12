import { useState, type FormEvent } from 'react'
import { receive } from '../api'
import InvoiceBox from './InvoiceBox'
import { Button, Input } from './ui'
import type { FiberInvoice, TillScreenProps } from '../types'

const QUICK_USD = [1, 5, 10, 25]

/** Merchant till: enter amount -> Fiber invoice + QR -> wait for paid. */
export default function TillScreen({ fiberId, onPaid, onBack, setStatus }: TillScreenProps) {
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<FiberInvoice | null>(null)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = Number(amount)
    if (!value || value <= 0) return setStatus('Enter an amount')
    setBusy(true)
    setStatus('Opening till on Fiber...')
    try {
      const data = await receive(value)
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

  function reset() {
    setInvoice(null)
    setAmount('')
    setStatus('')
  }

  if (invoice) {
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=8&data=${encodeURIComponent(invoice.invoice)}`
    return (
      <div>
        <p className="text-center text-sm font-medium text-gray-500">Customer pays</p>
        <p className="mt-1 text-center text-3xl font-bold text-gray-900">${invoice.amountUSD.toFixed(2)}</p>
        <p className="mt-0.5 text-center text-xs text-gray-400">to {fiberId}</p>

        <div className="mx-auto mt-4 flex justify-center rounded-2xl border border-gray-100 bg-white p-3 shadow-sm">
          <img src={qrUrl} alt="Fiber invoice QR" width={200} height={200} className="rounded-lg" />
        </div>
        <p className="mt-2 text-center text-xs text-gray-500">
          Scan with any Fiber Network wallet - settles in seconds
        </p>

        <InvoiceBox invoice={invoice} onPaid={onPaid} />

        <Button type="button" variant="secondary" onClick={reset}>
          New amount
        </Button>
        <Button type="button" variant="secondary" onClick={onBack}>
          Close till
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit}>
      <p className="text-lg font-semibold text-gray-900">Merchant till</p>
      <p className="mt-1 text-sm text-gray-600">
        Enter what the customer owes. Zitere creates a Fiber invoice and QR they can pay in seconds.
      </p>

      <Input
        type="number"
        placeholder="Amount in $"
        min={0.01}
        step="0.01"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        autoFocus
      />

      <div className="mb-1 flex flex-wrap gap-2">
        {QUICK_USD.map((n) => (
          <button
            key={n}
            type="button"
            disabled={busy}
            onClick={() => setAmount(String(n))}
            className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            ${n}
          </button>
        ))}
      </div>

      <Button type="submit" disabled={busy}>
        {busy ? 'Opening...' : 'Show QR'}
      </Button>
      <Button type="button" variant="secondary" onClick={onBack} disabled={busy}>
        Back
      </Button>
    </form>
  )
}
