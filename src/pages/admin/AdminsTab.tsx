import { useState } from 'react'
import type { FormEvent } from 'react'
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth'
import { auth } from '../../services/firebase'
import { createAdmin, setUserStatus } from '../../services/admin'
import { useToast } from '../../context/ToastContext'
import { EMAIL_RE } from '../../utils/validation'
import { getAuthMessage } from '../../utils/authErrors'
import { fmtDate } from '../../utils/dates'
import type { UserProfile } from '../../types'
import { Confirm, useRun, workerOf } from './adminUi'
import type { AdminData } from './adminUi'

export default function AdminsTab({ data }: { data: AdminData }) {
  const toast = useToast()
  const run = useRun()
  const { me, users } = data
  const worker = workerOf(me)
  const admins = users.filter((u) => u.role === 'admin' && u.status === 'active')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<UserProfile | null>(null)

  const [oldPw, setOldPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({})

  const onAdd = async (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (name.trim().length < 2) next.name = 'Enter the full name.'
    if (!EMAIL_RE.test(email.trim())) next.email = 'Enter a valid email address.'
    if (password.length < 8) next.password = 'Use at least 8 characters.'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      await createAdmin({ name, email, password }, worker)
      toast('Administrator added. They can log in with that email and password.')
      setName(''); setEmail(''); setPassword('')
    } catch (err) {
      toast(getAuthMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const onChangePw = async (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!oldPw) next.old = 'Enter your current password.'
    if (newPw.length < 8) next.new = 'Use at least 8 characters.'
    setPwErrors(next)
    if (Object.keys(next).length) return
    const user = auth.currentUser
    if (!user || !user.email) return
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, oldPw))
      await updatePassword(user, newPw)
      toast('Password changed.')
      setOldPw(''); setNewPw('')
    } catch (err) {
      toast(getAuthMessage(err), 'error')
    }
  }

  return (
    <>
      <section className="ad-section">
        <h2 style={{ fontSize: '1.15rem' }}>Administrators</h2>
        <div className="card ad-table-wrap">
          <table className="ad-table">
            <thead><tr><th>Name</th><th>Email</th><th>Added</th><th></th></tr></thead>
            <tbody>
              {admins.map((u) => (
                <tr key={u.uid}>
                  <td>{u.name}{u.uid === me.uid ? ' (you)' : ''}</td>
                  <td>{u.email}</td>
                  <td>{u.createdAt ? fmtDate(u.createdAt) : ''}</td>
                  <td>{u.uid !== me.uid && <button type="button" className="btn btn-light btn-sm" onClick={() => setRemoving(u)}>Remove</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="ad-grid2">
        <form className="card" onSubmit={onAdd} noValidate>
          <h3>Add an administrator</h3>
          <div className="field"><label htmlFor="na-name">Full name</label>
            <input id="na-name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={errors.name ? true : undefined} />
            {errors.name && <p className="field-error">{errors.name}</p>}</div>
          <div className="field"><label htmlFor="na-email">Email</label>
            <input id="na-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={errors.email ? true : undefined} />
            {errors.email && <p className="field-error">{errors.email}</p>}</div>
          <div className="field"><label htmlFor="na-pass">Temporary password</label>
            <input id="na-pass" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={errors.password ? true : undefined} />
            {errors.password && <p className="field-error">{errors.password}</p>}
            <p className="field-hint">Share it privately. They can change it after logging in.</p></div>
          <button type="submit" className="btn btn-primary" disabled={busy}>Add administrator</button>
        </form>

        <form className="card" onSubmit={onChangePw} noValidate>
          <h3>Change my password</h3>
          <div className="field"><label htmlFor="pw-old">Current password</label>
            <input id="pw-old" type="password" autoComplete="current-password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} aria-invalid={pwErrors.old ? true : undefined} />
            {pwErrors.old && <p className="field-error">{pwErrors.old}</p>}</div>
          <div className="field"><label htmlFor="pw-new">New password</label>
            <input id="pw-new" type="password" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} aria-invalid={pwErrors.new ? true : undefined} />
            {pwErrors.new && <p className="field-error">{pwErrors.new}</p>}</div>
          <button type="submit" className="btn btn-primary">Change password</button>
        </form>
      </div>

      <Confirm
        open={Boolean(removing)}
        title={`Remove ${removing?.name}?`}
        text="This administrator is signed out and can no longer log in."
        label="Remove"
        onConfirm={() => { if (removing) void run(() => setUserStatus(removing, 'removed', worker), 'Administrator removed.').then(() => setRemoving(null)) }}
        onCancel={() => setRemoving(null)}
      />
    </>
  )
}