import { useMemo, useState, type FormEvent } from 'react'
import { cashOut, sleep } from '../api'
import { Button, Input } from './ui'
import type { CashOutScreenProps } from '../types'

function formatNgn(n: number) {
  return `₦${Math.round(n).toLocaleString('en-NG')}`
}

export default function CashOutScreen({
  balanceUSD,
  ngnPerUsd,
  rateIsDemo,
  onDone,
  onBack,
  setStatus,
}: CashOutScreenProps) {
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)

  const usd = Number(amount)
  const previewNgn = useMemo(() => {
    if (!Number.isFinite(usd) || usd <= 0 || !ngnPerUsd) return null
    return Math.round(usd * ngnPerUsd)
  }, [usd, ngnPerUsd])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = parseFloat(amount)
    if (!value || value <= 0) return setStatus('Enter an amount')
    if (value > balanceUSD) return setStatus('Not enough balance')

    setBusy(true)
    setStatus('Processing cash out…')
    await sleep(1500) // simulated bank transfer

    try {
      const data = await cashOut(value)
      if (data.success) {
        setStatus(
          `Cash out successful · −$${data.removedUSD.toFixed(2)} (${formatNgn(data.amountNGN)})`,
        )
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
      <p className="mt-1 text-sm text-gray-500">Available: ${balanceUSD.toFixed(2)}</p>

      <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
        {rateIsDemo ? 'Demo rate' : 'Rate'}: <strong>₦{ngnPerUsd.toLocaleString('en-NG')} = $1</strong>
        {rateIsDemo && ' · Bank / OPay payout is simulated'}
      </p>

      <Input
        type="number"
        placeholder="10"
        min={0.01}
        step="0.01"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        autoFocus
      />

      <div className="mb-1 flex flex-wrap gap-2">
        {[10, 25, 50].map((n) =>
          n <= balanceUSD ? (
            <button
              key={n}
              type="button"
              disabled={busy}
              onClick={() => setAmount(String(n))}
              className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              ${n}
            </button>
          ) : null,
        )}
        {balanceUSD > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setAmount(balanceUSD.toFixed(2))}
            className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Max
          </button>
        )}
      </div>

      {previewNgn != null && (
        <p className="text-sm text-gray-600">
          You will receive about <strong>{formatNgn(previewNgn)}</strong>
        </p>
      )}

      <Button type="submit" disabled={busy}>
        Cash out to bank
      </Button>
      <Button type="button" variant="secondary" onClick={onBack} disabled={busy}>
        Back
      </Button>
    </form>
  )
}
