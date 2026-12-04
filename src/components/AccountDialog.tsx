import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { X } from 'lucide-react'
import Modal from './Modal'
import ConfirmDialog from './ConfirmDialog'
import { PasswordField } from './FormField'
import { useToast } from '../context/ToastContext'
import { changeMyPassword, deactivateMyAccount, verifyPassword } from '../services/auth'
import { AppError, getAuthMessage } from '../utils/authErrors'
import { passwordProblem } from '../utils/validation'
import type { UserProfile } from '../types'

type PwKey = 'old' | 'next' | 'confirm'

function PasswordForm({ profile }: { profile: UserProfile }) {
  const toast = useToast()
  const [v, setV] = useState<Record<PwKey, string>>({ old: '', next: '', confirm: '' })
  const [errors, setErrors] = useState<Partial<Record<PwKey, string>>>({})
  const [busy, setBusy] = useState(false)

  const set = (key: PwKey) => (value: string) => {
    setV((x) => ({ ...x, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Partial<Record<PwKey, string>> = {}
    if (!v.old) next.old = 'Please enter your current password.'
    const problem = passwordProblem(v.next)
    if (problem) next.next = problem.replace('create a password', 'enter a new password')
    else if (v.next === v.old) next.next = 'The new password must be different from the current one.'
    if (!v.confirm) next.confirm = 'Please confirm your new password.'
    else if (v.confirm !== v.next) next.confirm = 'Passwords do not match.'
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      await changeMyPassword(v.old, v.next, { name: profile.name, role: profile.role })
      setV({ old: '', next: '', confirm: '' })
      toast('Password changed.')
    } catch (err) {
      if (err instanceof AppError && err.field === 'current') setErrors({ old: err.message })
      else toast(getAuthMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <h3 style={{ fontSize: '1.05rem' }}>Change password</h3>
      <PasswordField id="pw-old" label="Current password" autoComplete="current-password" value={v.old} onChange={set('old')} error={errors.old} />
      <PasswordField id="pw-new" label="New password" autoComplete="new-password" value={v.next} onChange={set('next')}
        hint="At least 8 characters, with a letter and a number." error={errors.next} />
      <PasswordField id="pw-confirm" label="Confirm new password" autoComplete="new-password" value={v.confirm} onChange={set('confirm')} error={errors.confirm} />
      <button type="submit" className="btn btn-primary" disabled={busy}>Change password</button>
    </form>
  )
}

interface DeactivateProps {
  profile: UserProfile
  text: string
  before?: () => Promise<void>
}

function DeactivateForm({ profile, text, before }: DeactivateProps) {
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!password) return setError('Please enter your password.')
    try {
      await verifyPassword(password)
      setConfirmOpen(true)
    } catch (err) {
      setError(err instanceof AppError ? 'Password is incorrect.' : getAuthMessage(err))
    }
  }

  const onConfirm = async () => {
    setConfirmOpen(false)
    try {
      if (before) await before()
      await deactivateMyAccount(password, { name: profile.name, role: profile.role })
    } catch (err) {
      toast(getAuthMessage(err), 'error')
    }
  }

  return (
    <>
      <form onSubmit={onSubmit} noValidate>
        <h3 style={{ fontSize: '1.05rem' }}>Deactivate account</h3>
        <p className="muted">{text}</p>
        <PasswordField id="deact-pw" label="Enter your password to confirm" autoComplete="current-password"
          value={password} onChange={(val) => { setPassword(val); setError('') }} error={error} />
        <button type="submit" className="btn btn-danger">Deactivate my account</button>
      </form>
      <ConfirmDialog
        open={confirmOpen}
        title="Deactivate your account?"
        message="You will be signed out and will not be able to log in until it is reactivated."
        confirmText="Yes, deactivate"
        danger
        onConfirm={() => void onConfirm()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

interface Props {
  open: boolean
  onClose: () => void
  profile: UserProfile
  deactivateText: string
  beforeDeactivate?: () => Promise<void>
  children?: ReactNode
}

export default function AccountDialog({ open, onClose, profile, deactivateText, beforeDeactivate, children }: Props) {
  return (
    <Modal open={open} onClose={onClose} labelledBy="account-title" wide>
      <div className="modal-head">
        <h2 id="account-title">My account</h2>
        <button type="button" className="icon-btn" aria-label="Close dialog" onClick={onClose}><X className="icon" /></button>
      </div>
      <p className="modal-sub">
        Name: <strong>{profile.name}</strong> &middot; {profile.role === 'student' ? 'Student number' : 'Employee ID'}:{' '}
        <strong>{profile.studentNumber ?? profile.employeeId}</strong>
      </p>
      {children}
      <PasswordForm profile={profile} />
      <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '22px 0' }} />
      <DeactivateForm profile={profile} text={deactivateText} before={beforeDeactivate} />
    </Modal>
  )
}