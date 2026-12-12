import { useState } from 'react'
import { payLink } from '../api'
import type { Tx, WalletScreenProps } from '../types'

const LABEL: Record<Tx['type'], string> = {
  'add-money': 'Added from OPay',
  'cash-out': 'Cashed out',
  send: 'Sent',
  receive: 'Received',
}

function formatNgn(usd: number, rate: number) {
  return Math.round(usd * rate).toLocaleString('en-NG')
}

function TxRow({ tx }: { tx: Tx }) {
  const [open, setOpen] = useState(false)
  const incoming = tx.type === 'add-money' || tx.type === 'receive'
  const hasDetail = Boolean(tx.paymentHash || tx.onFiber || tx.note || tx.counterparty)

  return (
    <li className="py-3">
      <button
        type="button"
        className="flex w-full items-center gap-3 text-left"
        onClick={() => hasDetail && setOpen((v) => !v)}
        disabled={!hasDetail}
      >
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
            incoming ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {incoming ? 'v' : '^'}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-900">
            {LABEL[tx.type]}
            {tx.counterparty ? (
              <span className="font-normal text-slate-500"> - {tx.counterparty}</span>
            ) : null}
          </p>
          <p className="text-xs text-slate-400">
            {new Date(tx.createdAt).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
            {tx.onFiber ? (
              <span className="ml-1.5 rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                Fiber
              </span>
            ) : null}
            {tx.status !== 'success' ? <span className="ml-1.5 text-amber-600">{tx.status}</span> : null}
            {hasDetail ? <span className="ml-1 text-slate-300">{open ? '^' : 'v'}</span> : null}
          </p>
        </div>
        <span
          className={`shrink-0 text-sm font-semibold tabular-nums ${
            incoming ? 'text-emerald-700' : 'text-slate-900'
          }`}
        >
          {incoming ? '+' : '-'}${tx.amountUSD.toFixed(2)}
        </span>
      </button>

      {open ? (
        <div className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600" style={{ marginLeft: '3.25rem' }}>
          {tx.note ? (
            <p>
              <span className="text-slate-400">Note - </span>
              {tx.note}
            </p>
          ) : null}
          {tx.counterparty ? (
            <p className="mt-0.5">
              <span className="text-slate-400">Counterparty - </span>
              <span className="font-mono">{tx.counterparty}</span>
            </p>
          ) : null}
          {tx.onFiber ? (
            <p className="mt-0.5">
              <span className="text-slate-400">Rail - </span>
              Fiber Network
            </p>
          ) : null}
          {tx.paymentHash ? (
            <div className="mt-1">
              <p className="text-slate-400">Fiber payment hash</p>
              <p className="mt-0.5 break-all font-mono text-[10px] text-slate-700">{tx.paymentHash}</p>
              <button
                type="button"
                className="mt-1 font-medium text-blue-600"
                onClick={(e) => {
                  e.stopPropagation()
                  void navigator.clipboard.writeText(tx.paymentHash!)
                }}
              >
                Copy hash
              </button>
            </div>
          ) : null}
          {!tx.paymentHash && !tx.onFiber ? (
            <p className="text-slate-400">Internal Zitere ledger - not settled on Fiber</p>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

function QuickAction({
  label,
  onClick,
  icon,
  muted,
}: {
  label: string
  onClick: () => void
  icon: string
  muted?: boolean
}) {
  return (
    <button type="button" onClick={onClick} className="group flex flex-col items-center gap-1.5">
      <span
        className={`flex h-14 w-14 items-center justify-center rounded-2xl text-xl transition-colors ${
          muted
            ? 'bg-slate-100 text-slate-700 group-hover:bg-slate-200'
            : 'bg-blue-600 text-white group-hover:bg-blue-700'
        }`}
      >
        {icon}
      </span>
      <span className="text-xs font-medium text-slate-600">{label}</span>
    </button>
  )
}

export default function WalletScreen({
  balanceUSD,
  fiberId,
  history,
  asset,
  ngnPerUsd,
  rateIsDemo,
  faucet,
  claiming,
  onGetTestDollars,
  onAddMoney,
  onCashOut,
  onReceive,
  onSend,
  onTill,
  onSignOut,
  setStatus,
}: WalletScreenProps) {
  function copy(text: string, what: string) {
    void navigator.clipboard.writeText(text).then(() => setStatus(`${what} copied`))
  }

  const ngn = formatNgn(balanceUSD, ngnPerUsd)

  return (
    <div className="-mx-1">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Dollar balance</p>
          <p className="text-sm text-slate-500">Available to send or cash out</p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="rounded-full px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
        >
          Sign out
        </button>
      </div>

      <div className="rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 px-5 py-6 text-white shadow-lg shadow-slate-900/10">
        <p className="text-sm text-slate-300">Your balance</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">${balanceUSD.toFixed(2)}</p>
        <p className="mt-1 text-sm text-slate-400">
          approx NGN {ngn}
          {rateIsDemo ? <span className="ml-1 text-slate-500">(demo rate)</span> : null}
        </p>
        {asset ? (
          <p className="mt-3 text-[11px] text-slate-500">
            Settles on Fiber {asset.network} - {asset.name}
          </p>
        ) : null}
      </div>

      <div className="mt-6 grid grid-cols-4 gap-2">
        <QuickAction label="Add" icon="+" onClick={onAddMoney} />
        <QuickAction label="Send" icon="^" onClick={onSend} />
        <QuickAction label="Receive" icon="v" onClick={onReceive} />
        <QuickAction label="Cash out" icon="N" onClick={onCashOut} muted />
      </div>

      {onTill ? (
        <button
          type="button"
          onClick={onTill}
          className="mt-3 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50"
        >
          Merchant till - amount to QR to Fiber pay
        </button>
      ) : null}

      <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Your Zitere ID</p>
        <p className="mt-0.5 truncate font-mono text-base font-semibold text-slate-900">{fiberId || '...'}</p>
        <p className="mt-1 text-xs text-slate-500">Share this so anyone can pay you on Fiber</p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => copy(fiberId, 'ID')}
            className="flex-1 rounded-xl bg-white px-3 py-2.5 text-sm font-medium text-blue-700 shadow-sm ring-1 ring-slate-200 hover:bg-blue-50"
          >
            Copy ID
          </button>
          <button
            type="button"
            onClick={() => copy(payLink(fiberId), 'Pay link')}
            className="flex-1 rounded-xl bg-white px-3 py-2.5 text-sm font-medium text-blue-700 shadow-sm ring-1 ring-slate-200 hover:bg-blue-50"
          >
            Copy pay link
          </button>
        </div>
      </div>

      {faucet && faucet.amountUSD > 0 ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/80 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-emerald-900">Get test dollars</p>
            <p className="text-xs text-emerald-800/80">
              ${faucet.amountUSD.toFixed(2)} over Fiber testnet - ${faucet.remainingUSD.toFixed(2)} left
            </p>
          </div>
          <button
            type="button"
            onClick={onGetTestDollars}
            disabled={claiming}
            className="shrink-0 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {claiming ? '...' : 'Claim'}
          </button>
        </div>
      ) : null}

      <div className="mt-6">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-800">Activity</h2>
          {history.length > 0 ? <span className="text-xs text-slate-400">{history.length} recent</span> : null}
        </div>
        {history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center">
            <p className="text-sm font-medium text-slate-600">No activity yet</p>
            <p className="mt-1 text-xs text-slate-400">
              Add money, claim test dollars, or share your ID to get paid
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {history.slice(0, 15).map((tx) => (
              <TxRow key={tx.id} tx={tx} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
