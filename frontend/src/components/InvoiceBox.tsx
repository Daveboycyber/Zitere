import { useEffect, useState } from 'react'
import { invoiceStatus } from '../api'
import type { InvoiceBoxProps } from '../types'

/** Shows a Fiber invoice to copy, and watches it until it is paid or expires. */
export default function InvoiceBox({ invoice, onPaid }: InvoiceBoxProps) {
  const [status, setStatus] = useState<'open' | 'paid' | 'expired'>('open')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (status !== 'open') return
    const id = setInterval(async () => {
      const r = await invoiceStatus(invoice.paymentHash).catch(() => null)
      if (r?.success && r.status !== 'open') {
        setStatus(r.status)
        if (r.status === 'paid') onPaid?.()
      }
    }, 3000)
    return () => clearInterval(id)
  }, [invoice.paymentHash, status, onPaid])

  async function copy() {
    await navigator.clipboard.writeText(invoice.invoice)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold">${invoice.amountUSD.toFixed(2)} to {invoice.fiberId}</span>
        {status === 'open' && <span className="text-amber-600">Waiting for payment…</span>}
        {status === 'paid' && <span className="font-semibold text-green-700">Paid ✓</span>}
        {status === 'expired' && <span className="text-red-600">Expired</span>}
      </div>
      <p className="mt-2 text-xs text-gray-500">Fiber invoice: pay it from any Fiber Network wallet</p>
      <textarea
        readOnly
        value={invoice.invoice}
        className="mt-1 h-20 w-full resize-none rounded-lg border border-gray-300 bg-white p-2 font-mono text-xs break-all"
        onFocus={(e) => e.target.select()}
      />
      <button type="button" onClick={copy} className="mt-1 text-sm font-medium text-blue-600">
        {copied ? 'Copied ✓' : 'Copy invoice'}
      </button>
      <p className="mt-1 text-xs text-gray-400">Expires {new Date(invoice.expiresAt).toLocaleTimeString()}</p>
    </div>
  )
}
