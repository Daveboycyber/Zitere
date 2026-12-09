import { useState, type FormEvent } from 'react'
import { addMoney, sleep } from '../api'
import { Button, Input } from './ui'
import type { AddMoneyScreenProps } from '../types'

export default function AddMoneyScreen({ onDone, onBack, setStatus }: AddMoneyScreenProps) {
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = Number(amount)
    if (!value || value < 100) return setStatus('Enter at least ₦100')

    setBusy(true)
    setStatus('Connecting to OPay...')
    await sleep(1800) // simulated OPay redirect

    try {
      const data = await addMoney(value)
      if (data.success) {
        setStatus(`Payment successful · +$${data.addedUSD.toFixed(2)}`)
        await sleep(1500)
        onDone(data.balanceUSD)
      } else {
        setStatus('Payment failed. Try again.')
      }
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <p className="text-gray-600">How much naira do you want to add?</p>
      <Input
        type="number"
        placeholder="50000"
        min={100}
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        autoFocus
      />
      <Button type="submit" disabled={busy}>Pay with OPay</Button>
      <Button type="button" variant="secondary" onClick={onBack} disabled={busy}>Back</Button>
    </form>
  )
}
