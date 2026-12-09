import { useState, type FormEvent } from 'react'
import { sendOtp } from '../api'
import { Button, Input } from './ui'
import type { PhoneScreenProps } from '../types'

export default function PhoneScreen({ onSent, setStatus }: PhoneScreenProps) {
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = phone.trim()
    if (value.length < 10) return setStatus('Enter a valid Nigerian number')

    setBusy(true)
    setStatus('Sending code...')
    try {
      const data = await sendOtp(value)
      if (data.success) {
        setStatus('')
        onSent({
          phone: data.phone,
          displayPhone: value,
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
        type="tel"
        placeholder="0803 123 4567"
        maxLength={11}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        autoFocus
      />
      <Button type="submit" disabled={busy}>Continue</Button>
    </form>
  )
}
