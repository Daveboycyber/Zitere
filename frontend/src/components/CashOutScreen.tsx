import { useState, type FormEvent } from 'react'
import { cashOut, sleep } from '../api'
import { Button, Input } from './ui'
import type { CashOutScreenProps } from '../types'

export default function CashOutScreen({ balanceUSD, onDone, onBack, setStatus }: CashOutScreenProps) {
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = parseFloat(amount)
    if (!value || value <= 0) return setStatus('Enter an amount')
    if (value > balanceUSD) return setStatus('Not enough balance')

    setBusy(true)
    setStatus('Processing cash out...')
    await sleep(1500) // simulated bank transfer

    try {
      const data = await cashOut(value)
      if (data.success) {
        setStatus(`Cash out successful · -$${data.removedUSD.toFixed(2)} (₦${Math.round(data.amountNGN).toLocaleString()})`)
        await sleep(1500)
        onDone(data.balanceUSD)
      } else {
        setStatus(data.message || 'Cash out failed. Try again.')
      }
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <p className="text-gray-600">How much do you want to cash out to your bank?</p>
      <Input
        type="number"
        placeholder="10"
        min={1}
        step="0.01"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        autoFocus
      />
      <Button type="submit" disabled={busy}>Cash out to bank</Button>
      <Button type="button" variant="secondary" onClick={onBack} disabled={busy}>Back</Button>
    </form>
  )
}
