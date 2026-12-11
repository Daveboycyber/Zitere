import { useCallback, useEffect, useState } from 'react'
import type { FiberAsset, MeResponse, OtpSession, Screen, Tx } from './types'
import { getToken, logout, me } from './api'
import PhoneScreen from './components/PhoneScreen'
import OtpScreen from './components/OtpScreen'
import WalletScreen from './components/WalletScreen'
import AddMoneyScreen from './components/AddMoneyScreen'
import CashOutScreen from './components/CashOutScreen'
import ReceiveScreen from './components/ReceiveScreen'
import SendScreen from './components/SendScreen'
import PayPage from './components/PayPage'

/** /pay/<ztr_ID> is the public page for paying a Zitere user. */
const payMatch = /^\/pay\/(ztr_[a-z0-9-]+)\/?$/i.exec(window.location.pathname)

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-5 font-sans">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-[0_4px_20px_rgba(0,0,0,0.08)]">
        <div className="mb-2 flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="h-8 w-8" />
          <h1 className="text-2xl font-semibold">Zitere</h1>
        </div>
        {children}
      </div>
    </div>
  )
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(getToken() ? 'loading' : 'phone')
  const [otpSession, setOtpSession] = useState<OtpSession | null>(null)
  const [balanceUSD, setBalanceUSD] = useState(0)
  const [fiberId, setFiberId] = useState('')
  const [history, setHistory] = useState<Tx[]>([])
  const [asset, setAsset] = useState<FiberAsset | null>(null)
  const [ngnPerUsd, setNgnPerUsd] = useState(1600)
  const [rateIsDemo, setRateIsDemo] = useState(true)
  const [status, setStatus] = useState('')

  function go(next: Screen) {
    setStatus('')
    setScreen(next)
  }

  const apply = useCallback((data: MeResponse | null) => {
    if (!data?.success) {
      setScreen('phone')
      return false
    }
    setBalanceUSD(data.user.balanceUSD)
    setFiberId(data.user.fiberId ?? '')
    setHistory(data.history)
    setAsset(data.asset)
    setNgnPerUsd(data.ngnPerUsd ?? 1600)
    setRateIsDemo(data.rateIsDemo ?? true)
    return true
  }, [])

  /** Reloads balance, Fiber identity and history from the server. */
  const refresh = useCallback(() => me().catch(() => null).then(apply), [apply])

  // Signed in on this device already? Go straight to the wallet.
  useEffect(() => {
    if (payMatch || !getToken()) return
    me()
      .catch(() => null)
      .then((data) => {
        if (apply(data)) setScreen('wallet')
      })
  }, [apply])

  function backToWallet() {
    void refresh()
    go('wallet')
  }

  if (payMatch) return <Card><PayPage fiberId={payMatch[1]} /></Card>

  return (
    <Card>
      <p className="mb-4 text-gray-600">Hold dollars from your OPay wallet. No crypto jargon.</p>

      {screen === 'loading' && <p className="text-gray-500">Loading…</p>}
      {screen === 'phone' && (
        <PhoneScreen
          setStatus={setStatus}
          onSent={(session) => {
            setOtpSession(session)
            go('otp')
          }}
        />
      )}
      {screen === 'otp' && otpSession && (
        <OtpScreen
          session={otpSession}
          onResent={setOtpSession}
          onChangeNumber={() => go('phone')}
          setStatus={setStatus}
          onVerified={() => {
            void refresh()
            go('wallet')
          }}
        />
      )}
      {screen === 'wallet' && (
        <WalletScreen
          balanceUSD={balanceUSD}
          fiberId={fiberId}
          history={history}
          asset={asset}
          setStatus={setStatus}
          onAddMoney={() => go('add-money')}
          onCashOut={() => go('cash-out')}
          onReceive={() => go('receive')}
          onSend={() => go('send')}
          onSignOut={async () => {
            await logout()
            go('phone')
          }}
        />
      )}
      {screen === 'add-money' && (
        <AddMoneyScreen
          ngnPerUsd={ngnPerUsd}
          rateIsDemo={rateIsDemo}
          setStatus={setStatus}
          onDone={backToWallet}
          onBack={() => go('wallet')}
        />
      )}
      {screen === 'cash-out' && (
        <CashOutScreen
          balanceUSD={balanceUSD}
          ngnPerUsd={ngnPerUsd}
          rateIsDemo={rateIsDemo}
          setStatus={setStatus}
          onDone={backToWallet}
          onBack={() => go('wallet')}
        />
      )}
      {screen === 'receive' && (
        <ReceiveScreen
          fiberId={fiberId}
          setStatus={setStatus}
          onPaid={() => void refresh()}
          onBack={backToWallet}
        />
      )}
      {screen === 'send' && (
        <SendScreen balanceUSD={balanceUSD} setStatus={setStatus} onDone={backToWallet} onBack={() => go('wallet')} />
      )}

      {status && <p className="mt-3 text-sm text-gray-700">{status}</p>}
    </Card>
  )
}
