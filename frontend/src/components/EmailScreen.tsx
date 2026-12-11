import { useState, type FormEvent } from 'react'
import { sendOtp } from '../api'
import { Button, Input } from './ui'
import type { EmailScreenProps } from '../types'

export default function EmailScreen({ onSent, setStatus }: EmailScreenProps) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setStatus('Enter a valid email address')

    setBusy(true)
    setStatus('Sending code...')
    try {
      const data = await sendOtp(value)
      if (data.success) {
        setStatus('')
        onSent({
          email: data.email,
          codeLength: data.codeLength,
          resendAfterSeconds: data.resendAfterSeconds,
          sentAt: Date.now(),
        })
      } else {
        setStatus(data.message)
      }
    } catch {
      setStatus('Cannot reach server. Is it running?')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <Input
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        maxLength={254}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoFocus
      />
      <Button type="submit" disabled={busy}>Continue</Button>
    </form>
  )
}
