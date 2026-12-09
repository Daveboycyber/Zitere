import { useState, type FormEvent } from 'react'
import { payLink, receive } from '../api'
import InvoiceBox from './InvoiceBox'
import { Button, Input } from './ui'
import type { FiberInvoice, ReceiveScreenProps } from '../types'

export default function ReceiveScreen({ fiberId, onPaid, onBack, setStatus }: ReceiveScreenProps) {
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<FiberInvoice | null>(null)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = Number(amount)
    if (!value || value <= 0) return setStatus('Enter an amount')
    setBusy(true)
    setStatus('Creating Fiber invoice…')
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

  return (
    <div>
      <p className="text-gray-600">
        Get paid in dollars on Fiber Network. Share your pay link, or create an invoice for an exact amount.
      </p>
      <div className="mt-3 rounded-xl bg-blue-50 p-3 text-sm">
        <p className="text-gray-500">Your pay link</p>
        <p className="font-mono break-all text-blue-700">{payLink(fiberId)}</p>
        <button
          type="button"
          className="mt-1 font-medium text-blue-600"
          onClick={() => navigator.clipboard.writeText(payLink(fiberId)).then(() => setStatus('Pay link copied'))}
        >
          Copy pay link
        </button>
      </div>

      {!invoice && (
        <form onSubmit={submit}>
          <Input
            type="number"
            placeholder="Amount in $"
            min={0.01}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Button type="submit" disabled={busy}>Create invoice</Button>
        </form>
      )}
      {invoice && <InvoiceBox invoice={invoice} onPaid={onPaid} />}
      <Button type="button" variant="secondary" onClick={onBack}>Back</Button>
    </div>
  )
}
