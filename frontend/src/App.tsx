import { useCallback, useEffect, useState } from 'react'
import type { FaucetInfo, FiberAsset, MeResponse, OtpSession, Screen, Tx } from './types'
import { BASE, claimFaucet, getToken, logout, me } from './api'
import EmailScreen from './components/EmailScreen'
import OtpScreen from './components/OtpScreen'
import WalletScreen from './components/WalletScreen'
import AddMoneyScreen from './components/AddMoneyScreen'
import CashOutScreen from './components/CashOutScreen'
import ReceiveScreen from './components/ReceiveScreen'
import SendScreen from './components/SendScreen'
import TillScreen from './components/TillScreen'
import PayPage from './components/PayPage'

/** <base>pay/<ztr_ID> is the public page for paying a Zitere user. */
const payMatch = /^pay\/(ztr_[a-z0-9-]+)\/?$/i.exec(
  window.location.pathname.startsWith(BASE) ? window.location.pathname.slice(BASE.length) : '',
)

function Card({ children, compact }: { children: React.ReactNode; compact?: boolean }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 font-sans sm:p-5">
      <div
        className={`w-full max-w-sm rounded-3xl bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)] ${
          compact ? 'px-5 py-6' : 'p-8'
        }`}
      >
        <div className={`flex items-center gap-2 ${compact ? 'mb-4' : 'mb-2'}`}>
          <img src={`${BASE}favicon.svg`} alt="" className="h-8 w-8" />
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Zitere</h1>
        </div>
        {children}
      </div>
    </div>
  )
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(getToken() ? 'loading' : 'email')
  const [otpSession, setOtpSession] = useState<OtpSession | null>(null)
  const [balanceUSD, setBalanceUSD] = useState(0)
  const [fiberId, setFiberId] = useState('')
  const [history, setHistory] = useState<Tx[]>([])
  const [asset, setAsset] = useState<FiberAsset | null>(null)
  const [ngnPerUsd, setNgnPerUsd] = useState(1600)
  const [rateIsDemo, setRateIsDemo] = useState(true)
  const [faucet, setFaucet] = useState<FaucetInfo | null>(null)
  const [claiming, setClaiming] = useState(false)
  const [status, setStatus] = useState('')

  function go(next: Screen) {
    setStatus('')
    setScreen(next)
  }

  const apply = useCallback((data: MeResponse | null) => {
    if (!data?.success) {
      setScreen('email')
      return false
    }
    setBalanceUSD(data.user.balanceUSD)
    setFiberId(data.user.fiberId ?? '')
    setHistory(data.history)
    setAsset(data.asset)
    setNgnPerUsd(data.ngnPerUsd ?? 1600)
    setRateIsDemo(data.rateIsDemo ?? true)
    setFaucet(data.faucet ?? null)
    return true
  }, [])

  const refresh = useCallback(() => me().catch(() => null).then(apply), [apply])

  useEffect(() => {
    if (payMatch || !getToken()) return
    me()
      .catch(() => null)
      .then((data) => {
        if (apply(data)) setScreen('wallet')
      })
  }, [apply])

  async function getTestDollars() {
    setClaiming(true)
    setStatus('Sending test dollars over Fiber Network...')
    try {
      const data = await claimFaucet()
      if (data.success) {
        setBalanceUSD(data.balanceUSD)
        setFaucet(data.faucet)
        setStatus(`+$${data.amountUSD.toFixed(2)} received over Fiber Network`)
        void refresh()
      } else {
        setStatus(data.message)
      }
    } catch {
      setStatus('Could not reach server')
    } finally {
      setClaiming(false)
    }
  }

  function backToWallet() {
    void refresh()
    go('wallet')
  }

  if (payMatch)
    return (
      <Card>
        <PayPage fiberId={payMatch[1]} />
      </Card>
    )

  const onWallet = screen === 'wallet'

  return (
    <Card compact={onWallet}>
      {!onWallet && screen !== 'loading' && (
        <p className="mb-4 text-slate-600">Hold dollars from your OPay wallet. No crypto jargon.</p>
      )}

      {screen === 'loading' && <p className="text-slate-500">Loading...</p>}
      {screen === 'email' && (
        <EmailScreen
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
          onChangeEmail={() => go('email')}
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
          ngnPerUsd={ngnPerUsd}
          rateIsDemo={rateIsDemo}
          faucet={faucet}
          claiming={claiming}
          onGetTestDollars={getTestDollars}
          setStatus={setStatus}
          onAddMoney={() => go('add-money')}
          onCashOut={() => go('cash-out')}
          onReceive={() => go('receive')}
          onSend={() => go('send')}
          onTill={() => go('till')}
          onSignOut={async () => {
            await logout()
            go('email')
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
          ngnPerUsd={ngnPerUsd}
          rateIsDemo={rateIsDemo}
          setStatus={setStatus}
          onPaid={() => void refresh()}
          onBack={backToWallet}
        />
      )}
      {screen === 'send' && (
        <SendScreen
          balanceUSD={balanceUSD}
          ngnPerUsd={ngnPerUsd}
          rateIsDemo={rateIsDemo}
          setStatus={setStatus}
          onDone={backToWallet}
          onBack={() => go('wallet')}
        />
      )}
      {screen === 'till' && (
        <TillScreen
          fiberId={fiberId}
          setStatus={setStatus}
          onPaid={() => void refresh()}
          onBack={backToWallet}
        />
      )}

      {status && (
        <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{status}</p>
      )}
    </Card>
  )
}
