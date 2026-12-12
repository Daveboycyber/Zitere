import { useMemo, useState, type FormEvent } from 'react'
import { cashOut, sleep } from '../api'
import Receipt from './Receipt'
import { Button, Input } from './ui'
import type { CashOutScreenProps } from '../types'

function formatNgn(n: number) {
  return 'NGN ' + Math.round(n).toLocaleString('en-NG')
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
  const [receipt, setReceipt] = useState<{
    balanceUSD: number
    removedUSD: number
    amountNGN: number
  } | null>(null)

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
    setStatus('Processing cash out...')
    await sleep(1500)

    try {
      const data = await cashOut(value)
      if (data.success) {
        setStatus('')
        setReceipt({
          balanceUSD: data.balanceUSD,
          removedUSD: data.removedUSD,
          amountNGN: data.amountNGN,
        })
      } else {
        setStatus(data.message || 'Cash out failed. Try again.')
      }
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  if (receipt) {
    return (
      <Receipt
        title="Cashed out to bank"
        amountUSD={receipt.removedUSD}
        direction="out"
        amountNGN={receipt.amountNGN}
        rateLine={
          rateIsDemo
            ? `Demo - NGN ${ngnPerUsd.toLocaleString('en-NG')} = $1`
            : `NGN ${ngnPerUsd.toLocaleString('en-NG')} = $1`
        }
        feeLine="No fee - bank payout simulated"
        rows={[{ label: 'Destination', value: 'Bank / OPay (simulated)' }]}
        onDone={() => onDone(receipt.balanceUSD)}
      />
    )
  }

  return (
    <form onSubmit={submit}>
      <p className="text-gray-600">How much do you want to cash out to your bank?</p>
      <p className="mt-1 text-sm text-gray-500">Available: ${balanceUSD.toFixed(2)}</p>

      <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
        {rateIsDemo ? 'Demo rate' : 'Rate'}: <strong>NGN {ngnPerUsd.toLocaleString('en-NG')} = $1</strong>
        {rateIsDemo && ' - Bank / OPay payout is simulated'}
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
        <div className="mb-2 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-600">
          <div className="flex justify-between">
            <span>You send</span>
            <span className="font-medium">${usd.toFixed(2)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span>You receive</span>
            <span className="font-medium">{formatNgn(previewNgn)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span>Fee</span>
            <span className="font-medium text-green-700">$0.00</span>
          </div>
        </div>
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
