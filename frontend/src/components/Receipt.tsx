import { Button } from './ui'

export interface ReceiptProps {
  /** Short title, e.g. "Payment sent" */
  title: string
  /** Primary dollar amount shown large */
  amountUSD: number
  /** Whether money left (-) or entered (+) the wallet */
  direction: 'in' | 'out'
  /** Optional naira side of the trade */
  amountNGN?: number
  /** Demo or live rate label */
  rateLine?: string
  /** Fee line; defaults to "No fee" */
  feeLine?: string
  /** Fiber / counterparty / note rows */
  rows?: { label: string; value: string }[]
  /** Optional payment hash for Fiber proof */
  paymentHash?: string
  onDone: () => void
}

function formatNgn(n: number) {
  return `₦${Math.round(n).toLocaleString('en-NG')}`
}

/** Grey/Chipper-style success receipt after a money movement. */
export default function Receipt({
  title,
  amountUSD,
  direction,
  amountNGN,
  rateLine,
  feeLine = 'No fee · Fiber settlement',
  rows = [],
  paymentHash,
  onDone,
}: ReceiptProps) {
  const sign = direction === 'in' ? '+' : '−'
  const amountColor = direction === 'in' ? 'text-green-700' : 'text-gray-900'

  return (
    <div className="text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-2xl text-green-700">
        ✓
      </div>
      <p className="text-sm font-medium text-gray-500">{title}</p>
      <p className={`mt-1 text-3xl font-bold ${amountColor}`}>
        {sign}${amountUSD.toFixed(2)}
      </p>
      {amountNGN != null && (
        <p className="mt-0.5 text-sm text-gray-500">≈ {formatNgn(amountNGN)}</p>
      )}

      <div className="mt-4 rounded-xl border border-gray-100 bg-gray-50 p-3 text-left text-sm">
        {rateLine && (
          <div className="flex justify-between gap-2 border-b border-gray-100 py-1.5">
            <span className="text-gray-500">Rate</span>
            <span className="font-medium text-gray-800">{rateLine}</span>
          </div>
        )}
        <div className="flex justify-between gap-2 border-b border-gray-100 py-1.5">
          <span className="text-gray-500">Fee</span>
          <span className="font-medium text-gray-800">{feeLine}</span>
        </div>
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-2 border-b border-gray-100 py-1.5 last:border-0">
            <span className="shrink-0 text-gray-500">{row.label}</span>
            <span className="truncate text-right font-medium text-gray-800" title={row.value}>
              {row.value}
            </span>
          </div>
        ))}
        {paymentHash && (
          <div className="border-t border-gray-100 pt-2">
            <p className="text-xs text-gray-500">Fiber payment hash</p>
            <p className="mt-0.5 break-all font-mono text-[10px] text-gray-600">{paymentHash}</p>
          </div>
        )}
      </div>

      <Button type="button" onClick={onDone} className="mt-4">
        Done
      </Button>
    </div>
  )
}
