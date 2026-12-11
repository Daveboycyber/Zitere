import { useMemo, useState, type FormEvent } from 'react'
import { send } from '../api'
import Receipt from './Receipt'
import { Button, Input } from './ui'
import type { SendScreenProps, Tx } from '../types'

export default function SendScreen({
  balanceUSD,
  ngnPerUsd = 1600,
  rateIsDemo = true,
  onDone,
  onBack,
  setStatus,
}: SendScreenProps) {
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState<{ balanceUSD: number; tx: Tx } | null>(null)
  const isZtr = /^ztr_/i.test(to.trim())

  const usd = Number(amount)
  const previewNgn = useMemo(() => {
    if (!isZtr || !Number.isFinite(usd) || usd <= 0) return null
    return Math.round(usd * ngnPerUsd)
  }, [isZtr, usd, ngnPerUsd])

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
        setStatus('')
        setReceipt({ balanceUSD: data.balanceUSD, tx: data.tx })
      } else setStatus(data.message)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  if (receipt) {
    const { tx, balanceUSD: nextBalance } = receipt
    return (
      <Receipt
        title={tx.onFiber ? 'Sent over Fiber' : 'Sent'}
        amountUSD={tx.amountUSD}
        direction="out"
        amountNGN={Math.round(tx.amountUSD * ngnPerUsd)}
        rateLine={
          rateIsDemo
            ? `Demo · ₦${ngnPerUsd.toLocaleString('en-NG')} = $1`
            : `₦${ngnPerUsd.toLocaleString('en-NG')} = $1`
        }
        feeLine={tx.onFiber ? 'No fee · Fiber Network' : 'No fee · internal transfer'}
        rows={[
          ...(tx.counterparty ? [{ label: 'To', value: tx.counterparty }] : []),
          { label: 'Status', value: tx.status },
        ]}
        paymentHash={tx.paymentHash}
        onDone={() => onDone(nextBalance)}
      />
    )
  }

  return (
    <form onSubmit={submit}>
      <p className="text-gray-600">Pay a Fiber invoice, or send to another Zitere user&apos;s ztr_ ID.</p>
      <textarea
        className="my-2.5 h-24 w-full resize-none rounded-lg border border-gray-300 p-3 font-mono text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        placeholder="fibt1… invoice or ztr_…"
        value={to}
        onChange={(e) => setTo(e.target.value)}
        autoFocus
      />
      {isZtr && (
        <>
          <Input
            type="number"
            placeholder="Amount in $"
            min={0.01}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <div className="mb-2 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-600">
            <div className="flex justify-between">
              <span>You send</span>
              <span className="font-medium">{usd > 0 ? `$${usd.toFixed(2)}` : '—'}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>≈ NGN (demo rate)</span>
              <span className="font-medium">
                {previewNgn != null ? `₦${previewNgn.toLocaleString('en-NG')}` : '—'}
              </span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>Fee</span>
              <span className="font-medium text-green-700">$0.00</span>
            </div>
            <p className="mt-1.5 text-[11px] text-gray-400">
              {rateIsDemo ? 'Demo rate' : 'Rate'}: ₦{ngnPerUsd.toLocaleString('en-NG')} = $1 · settles on Fiber when
              destination is external
            </p>
          </div>
        </>
      )}
      <Button type="submit" disabled={busy}>
        Send
      </Button>
      <Button type="button" variant="secondary" onClick={onBack} disabled={busy}>
        Back
      </Button>
    </form>
  )
}
