import { useState, type FormEvent } from 'react'
import { send } from '../api'
import { Button, Input } from './ui'
import type { SendScreenProps } from '../types'

export default function SendScreen({ balanceUSD, onDone, onBack, setStatus }: SendScreenProps) {
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const isZtr = /^ztr_/i.test(to.trim())

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!to.trim()) return setStatus('Paste a Fiber invoice or a ztr_ ID')
    const value = isZtr ? Number(amount) : undefined
    if (isZtr && (!value || value <= 0)) return setStatus('Enter an amount')
    if (value && value > balanceUSD) return setStatus('Not enough balance')

    setBusy(true)
    setStatus(isZtr ? 'Sending…' : 'Paying over Fiber Network…')
    try {
      const data = await send(to.trim(), value)
      if (data.success) {
        setStatus(
          `Sent $${data.tx.amountUSD.toFixed(2)}` +
            (data.tx.onFiber ? ' over Fiber Network ✓' : ` to ${data.tx.counterparty} ✓`),
        )
        onDone(data.balanceUSD)
      } else setStatus(data.message)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <p className="text-gray-600">Pay a Fiber invoice, or send to another Zitere user's ztr_ ID.</p>
      <textarea
        className="my-2.5 h-24 w-full resize-none rounded-lg border border-gray-300 p-3 font-mono text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        placeholder="fibt1… invoice or ztr_…"
        value={to}
        onChange={(e) => setTo(e.target.value)}
        autoFocus
      />
      {isZtr && (
        <Input
          type="number"
          placeholder="Amount in $"
          min={0.01}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      )}
      <Button type="submit" disabled={busy}>Send</Button>
      <Button type="button" variant="secondary" onClick={onBack} disabled={busy}>Back</Button>
    </form>
  )
}
