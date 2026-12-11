import { useEffect, useState, type FormEvent } from 'react'
import { sendOtp, verifyOtp } from '../api'
import { Button, Input } from './ui'
import type { OtpScreenProps } from '../types'

export default function OtpScreen({
  session,
  onResent,
  onChangeEmail,
  onVerified,
  setStatus,
}: OtpScreenProps) {
  const [otp, setOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  // Tick once a second so the resend countdown updates.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const resendAt = session.sentAt + session.resendAfterSeconds * 1000
  const secondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000))

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = otp.trim()
    if (value.length !== session.codeLength) {
      return setStatus(`Enter the ${session.codeLength}-digit code`)
    }

    setBusy(true)
    setStatus('Verifying...')
    try {
      const data = await verifyOtp(session.email, value)
      if (data.success) {
        setStatus('')
        onVerified(data.user)
      } else {
        setStatus(data.message)
      }
    } catch {
      setStatus('Cannot reach server.')
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setBusy(true)
    setStatus('Sending a new code...')
    try {
      const data = await sendOtp(session.email)
      if (data.success) {
        setOtp('')
        setStatus('New code sent')
        onResent({
          ...session,
          email: data.email,
          codeLength: data.codeLength,
          resendAfterSeconds: data.resendAfterSeconds,
          sentAt: Date.now(),
        })
      } else {
        setStatus(data.message)
      }
    } catch {
      setStatus('Cannot reach server.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <p className="text-gray-600">
        Enter the {session.codeLength}-digit code sent to{' '}
        <strong className="break-all text-gray-900">{session.email}</strong>.
        Check your spam folder if it is not in your inbox.
      </p>
      <Input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder={'0'.repeat(session.codeLength)}
        maxLength={session.codeLength}
        value={otp}
        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
        autoFocus
      />
      <Button type="submit" disabled={busy}>Verify</Button>

      <div className="mt-3 flex items-center justify-between text-sm">
        <button
          type="button"
          onClick={onChangeEmail}
          disabled={busy}
          className="text-gray-500 hover:text-gray-700"
        >
          Change email
        </button>
        <button
          type="button"
          onClick={resend}
          disabled={busy || secondsLeft > 0}
          className="font-medium text-blue-600 hover:text-blue-700 disabled:text-gray-400"
        >
          {secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend code'}
        </button>
      </div>
    </form>
  )
}
