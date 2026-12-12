import { useMemo, useState, type FormEvent } from 'react'
import { addMoney, sleep } from '../api'
import Receipt from './Receipt'
import { Button, Input } from './ui'
import type { AddMoneyScreenProps } from '../types'

const QUICK_NGN = [5_000, 10_000, 50_000, 100_000]

function formatNgn(n: number) {
  return 'NGN ' + Math.round(n).toLocaleString('en-NG')
}

export default function AddMoneyScreen({
  ngnPerUsd,
  rateIsDemo,
  onDone,
  onBack,
  setStatus,
}: AddMoneyScreenProps) {
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState<{
    balanceUSD: number
    addedUSD: number
    amountNGN: number
  } | null>(null)

  const ngn = Number(amount)
  const previewUsd = useMemo(() => {
    if (!Number.isFinite(ngn) || ngn <= 0 || !ngnPerUsd) return null
    return Math.round((ngn / ngnPerUsd) * 100) / 100
  }, [ngn, ngnPerUsd])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = Math.round(Number(amount))
    if (!value || value < 100) return setStatus('Enter at least NGN 100')

    setBusy(true)
    setStatus('Connecting to OPay...')
    await sleep(1800)

    try {
      const data = await addMoney(value)
      if (data.success) {
        setStatus('')
        setReceipt({
          balanceUSD: data.balanceUSD,
          addedUSD: data.addedUSD,
          amountNGN: data.amountNGN,
        })
      } else {
        setStatus(data.message || 'Payment failed. Try again.')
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
        title="Added from OPay"
        amountUSD={receipt.addedUSD}
        direction="in"
        amountNGN={receipt.amountNGN}
        rateLine={
          rateIsDemo
            ? `Demo - NGN ${ngnPerUsd.toLocaleString('en-NG')} = $1`
            : `NGN ${ngnPerUsd.toLocaleString('en-NG')} = $1`
        }
        feeLine="No fee - OPay simulated"
        rows={[{ label: 'Source', value: 'OPay (simulated)' }]}
        onDone={() => onDone(receipt.balanceUSD)}
      />
    )
  }

  return (
    <form onSubmit={submit}>
      <p className="text-gray-600">How much naira do you want to add from OPay?</p>

      <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
        {rateIsDemo ? 'Demo rate' : 'Rate'}: <strong>NGN {ngnPerUsd.toLocaleString('en-NG')} = $1</strong>
        {rateIsDemo && ' - OPay payment is simulated'}
      </p>

      <Input
        type="number"
        placeholder="50000"
        min={100}
        step={1}
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        autoFocus
      />

      <div className="mb-1 flex flex-wrap gap-2">
        {QUICK_NGN.map((n) => (
          <button
            key={n}
            type="button"
            disabled={busy}
            onClick={() => setAmount(String(n))}
            className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {formatNgn(n)}
          </button>
        ))}
      </div>

      {previewUsd != null && (
        <div className="mb-2 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-600">
          <div className="flex justify-between">
            <span>You pay</span>
            <span className="font-medium">{formatNgn(ngn)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span>You receive</span>
            <span className="font-medium">${previewUsd.toFixed(2)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span>Fee</span>
            <span className="font-medium text-green-700">$0.00</span>
          </div>
        </div>
      )}

      <Button type="submit" disabled={busy}>
        Pay with OPay
      </Button>
      <Button type="button" variant="secondary" onClick={onBack} disabled={busy}>
        Back
      </Button>
    </form>
  )
}
