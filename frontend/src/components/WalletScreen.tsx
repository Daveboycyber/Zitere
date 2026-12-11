import { useState } from 'react'
import { payLink } from '../api'
import { Button } from './ui'
import type { Tx, WalletScreenProps } from '../types'

const LABEL: Record<Tx['type'], string> = {
  'add-money': 'Added from OPay',
  'cash-out': 'Cashed out',
  send: 'Sent',
  receive: 'Received',
}

function TxRow({ tx }: { tx: Tx }) {
  const [open, setOpen] = useState(false)
  const incoming = tx.type === 'add-money' || tx.type === 'receive'
  const hasDetail = Boolean(tx.paymentHash || tx.onFiber || tx.note || tx.counterparty)

  return (
    <li className="border-b border-gray-100 py-2 text-sm last:border-0">
      <button
        type="button"
        className="flex w-full items-start justify-between text-left"
        onClick={() => hasDetail && setOpen((v) => !v)}
        disabled={!hasDetail}
      >
        <div className="min-w-0">
          <p className="font-medium">
            {LABEL[tx.type]}
            {tx.counterparty && <span className="font-normal text-gray-500"> \u00b7 {tx.counterparty}</span>}
          </p>
          <p className="text-xs text-gray-400">
            {new Date(tx.createdAt).toLocaleString()}
            {tx.onFiber && <span className="ml-1 rounded bg-blue-50 px-1 text-blue-700">Fiber</span>}
            {tx.status !== 'success' && <span className="ml-1 text-amber-600">{tx.status}</span>}
            {hasDetail && <span className="ml-1 text-gray-300">{open ? '\u25b2' : '\u25bc'}</span>}
          </p>
        </div>
        <span className={`ml-3 shrink-0 font-semibold ${incoming ? 'text-green-700' : 'text-gray-900'}`}>
          {incoming ? '+' : '\u2212'}${tx.amountUSD.toFixed(2)}
        </span>
      </button>

      {open && (
        <div className="mt-2 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
          {tx.note && (
            <p>
              <span className="text-gray-400">Note \u00b7 </span>
              {tx.note}
            </p>
          )}
          {tx.counterparty && (
            <p className="mt-0.5">
              <span className="text-gray-400">Counterparty \u00b7 </span>
              <span className="font-mono">{tx.counterparty}</span>
            </p>
          )}
          {tx.onFiber && (
            <p className="mt-0.5">
              <span className="text-gray-400">Rail \u00b7 </span>
              Fiber Network
            </p>
          )}
          {tx.paymentHash && (
            <div className="mt-1">
              <p className="text-gray-400">Fiber payment hash</p>
              <p className="mt-0.5 break-all font-mono text-[10px] text-gray-700">{tx.paymentHash}</p>
              <button
                type="button"
                className="mt-1 font-medium text-blue-600"
                onClick={(e) => {
                  e.stopPropagation()
                  void navigator.clipboard.writeText(tx.paymentHash!).then(() => {})
                }}
              >
                Copy hash
              </button>
            </div>
          )}
          {!tx.paymentHash && !tx.onFiber && (
            <p className="text-gray-400">Internal Zitere ledger \u00b7 not settled on Fiber</p>
          )}
        </div>
      )}
    </li>
  )
}

export default function WalletScreen({
  balanceUSD,
  fiberId,
  history,
  asset,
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
    navigator.clipboard.writeText(text).then(() => setStatus(`${what} copied`))
  }

  return (
    <div>
      <p className="text-sm text-gray-500">Your balance</p>
      <div className="my-3 text-4xl font-bold">${balanceUSD.toFixed(2)}</div>

      <div className="rounded-xl bg-blue-50 p-3 text-sm">
        <p className="text-gray-500">Your Fiber identity</p>
        <p className="font-mono text-base font-semibold text-blue-800">{fiberId || '\u2026'}</p>
        <div className="mt-1 flex gap-4">
          <button type="button" className="font-medium text-blue-600" onClick={() => copy(fiberId, 'ID')}>
            Copy ID
          </button>
          <button type="button" className="font-medium text-blue-600" onClick={() => copy(payLink(fiberId), 'Pay link')}>
            Copy pay link
          </button>
        </div>
        {asset && (
          <p className="mt-1 text-xs text-gray-500">
            Fiber Network {asset.network} \u00b7 settles as {asset.name}
          </p>
        )}
      </div>

      {faucet && faucet.amountUSD > 0 && (
        <div className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm">
          <p className="font-medium text-green-900">Try it with test dollars</p>
          <p className="mt-0.5 text-xs text-green-800">
            A second Fiber node pays ${faucet.amountUSD.toFixed(2)} to your {fiberId || 'ztr_'} identity over Fiber
            Network testnet. Not real money \u00b7 ${faucet.remainingUSD.toFixed(2)} left to claim.
          </p>
          <button
            type="button"
            onClick={onGetTestDollars}
            disabled={claiming}
            className="mt-2 rounded-lg bg-green-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
          >
            {claiming ? 'Sending over Fiber\u2026' : `Get $${faucet.amountUSD.toFixed(2)} test dollars`}
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-x-2">
        <Button onClick={onAddMoney}>Add money</Button>
        <Button onClick={onReceive}>Receive</Button>
        <Button onClick={onSend}>Send</Button>
        <Button variant="secondary" onClick={onCashOut}>
          Cash out
        </Button>
      </div>
      {onTill && (
        <Button type="button" variant="secondary" onClick={onTill} className="mt-1">
          Merchant till
        </Button>
      )}

      <h2 className="mt-5 mb-1 text-sm font-semibold text-gray-700">Activity</h2>
      {history.length === 0 ? (
        <p className="text-sm text-gray-400">No activity yet \u00b7 share your Zitere ID to get paid</p>
      ) : (
        <ul>{history.slice(0, 15).map((tx) => <TxRow key={tx.id} tx={tx} />)}</ul>
      )}

      <button type="button" onClick={onSignOut} className="mt-4 text-sm text-gray-500 underline">
        Sign out
      </button>
    </div>
  )
}
