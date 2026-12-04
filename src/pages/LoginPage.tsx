import { useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, Briefcase, CheckCircle2, GraduationCap, Shield } from 'lucide-react'
import PublicHeader from '../components/PublicHeader'
import Modal from '../components/Modal'
import { PasswordField, TextField } from '../components/FormField'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { login, resendVerification, sendReset } from '../services/auth'
import { AppError, getAuthMessage } from '../utils/authErrors'
import { emailProblem } from '../utils/validation'
import { homeFor } from '../utils/routes'
import type { Role } from '../types'

const ROLES: Record<Role, { name: string; placeholder: string; button: string; Icon: typeof Shield }> = {
  student: { name: 'Student', placeholder: 'e.g. jensly@gmail.com', button: 'Log in as Student', Icon: GraduationCap },
  staff: { name: 'Staff', placeholder: 'john@gmail.com', button: 'Log in as Staff', Icon: Briefcase },
  admin: { name: 'Administrator', placeholder: '', button: 'Log in as Administrator', Icon: Shield },
}
const ORDER: Role[] = ['student', 'staff', 'admin']

export default function LoginPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { profile, loading } = useAuth()
  const [params] = useSearchParams()

  const initial = params.get('role') as Role
  const [role, setRole] = useState<Role>(ORDER.includes(initial) ? initial : 'student')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState('')
  const [unverified, setUnverified] = useState(false)
  const [busy, setBusy] = useState(false)

  const registered = params.get('registered')
  const [notice, setNotice] = useState(
    registered === '1'
      ? 'Account created! Check your email for the verification link, then log in.'
      : registered === 'staff'
        ? 'Staff registration sent! Verify your email, then log in. You will see complaints only after an administrator approves your account.'
        : '',
  )

  const [forgotOpen, setForgotOpen] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotError, setForgotError] = useState('')

  useEffect(() => {
    if (!loading && profile && !busy) navigate(homeFor(profile.role), { replace: true })
  }, [loading, profile, busy, navigate])

  const chooseRole = (next: Role) => {
    setRole(next)
    setEmail('')
    setPassword('')
    setErrors({})
    setFormError('')
    setUnverified(false)
  }

  const onTabKey = (e: KeyboardEvent) => {
    const i = ORDER.indexOf(role)
    if (e.key === 'ArrowRight') chooseRole(ORDER[(i + 1) % ORDER.length])
    if (e.key === 'ArrowLeft') chooseRole(ORDER[(i + ORDER.length - 1) % ORDER.length])
  }

  const validate = () => {
    const next: { email?: string; password?: string } = {}
    if (!email.trim()) next.email = 'Please enter your email address.'
    else if (emailProblem(email)) next.email = emailProblem(email)
    if (!password) next.password = 'Please enter your password.'
    setErrors(next)
    if (next.email) document.getElementById('email')?.focus()
    else if (next.password) document.getElementById('password')?.focus()
    return !next.email && !next.password
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    setNotice('')
    setUnverified(false)
    if (!validate()) return

    setBusy(true)
    try {
      const signedIn = await login(email, password, role)
      toast(`Welcome, ${signedIn.name}!`)
      navigate(homeFor(signedIn.role), { replace: true })
    } catch (err) {
      const message = getAuthMessage(err)
      const isUnverified = err instanceof AppError && err.field === 'unverified'
      setFormError(message)
      setUnverified(isUnverified)
      toast(message, 'error')
      if (!isUnverified) setPassword('')
    } finally {
      setBusy(false)
    }
  }

  const onResend = async () => {
    if (!validate()) return
    try {
      await resendVerification(email, password)
      toast('Verification email sent. Check your inbox (and spam).')
    } catch (err) {
      toast(getAuthMessage(err), 'error')
    }
  }

  const onForgot = async (e: FormEvent) => {
    e.preventDefault()
    if (emailProblem(forgotEmail)) {
      setForgotError('Enter the email address you registered with.')
      return
    }
    try {
      await sendReset(forgotEmail)
    } catch (err) {
      console.error(err) 
    }
    setForgotOpen(false)
    toast('If that email is registered, a reset link was sent.')
  }

  const cfg = ROLES[role]

  return (
    <>
      <PublicHeader title="Student Complaint Management System" current />
      <main id="main">
        <div className="auth-wrap">
          <section className="card" aria-labelledby="login-title">
            <h1 id="login-title">Sign in</h1>
            <p className="muted">Choose your account type to continue.</p>

            {notice && (
              <div className="alert alert-success" role="status">
                <CheckCircle2 className="icon" /><span className="alert-text">{notice}</span>
              </div>
            )}

            <div className="tabs three" role="tablist" aria-label="Account type" onKeyDown={onTabKey}>
              {ORDER.map((r) => {
                const { Icon, name } = ROLES[r]
                return (
                  <button
                    key={r}
                    className="tab"
                    type="button"
                    role="tab"
                    id={`tab-${r}`}
                    aria-selected={role === r}
                    aria-controls="login-form"
                    tabIndex={role === r ? 0 : -1}
                    onClick={() => chooseRole(r)}
                  >
                    <Icon className="icon" /> {name === 'Administrator' ? 'Admin' : name}
                  </button>
                )
              })}
            </div>

            <form id="login-form" role="tabpanel" aria-labelledby={`tab-${role}`} onSubmit={onSubmit} noValidate>
              {formError && (
                <div className="alert alert-error" role="alert">
                  <AlertCircle className="icon" />
                  <span className="alert-text">
                    {formError}
                    {unverified && (
                      <>
                        {' '}
                        <button type="button" className="link-btn" onClick={onResend}>Resend verification email</button>
                      </>
                    )}
                  </span>
                </div>
              )}

              <TextField
                id="email"
                label="Email Address"
                type="email"
                value={email}
                onChange={(v) => { setEmail(v); if (errors.email) setErrors((x) => ({ ...x, email: undefined })) }}
                error={errors.email}
                placeholder={cfg.placeholder}
                autoComplete="username"
              />
              <PasswordField
                id="password"
                label="Password"
                value={password}
                onChange={(v) => { setPassword(v); if (errors.password) setErrors((x) => ({ ...x, password: undefined })) }}
                error={errors.password}
                autoComplete="current-password"
              />

              <p className="forgot">
                <button type="button" className="link-btn" onClick={() => { setForgotEmail(''); setForgotError(''); setForgotOpen(true) }}>
                  Forgot password?
                </button>
              </p>

              <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                {busy ? 'Signing in...' : cfg.button}
              </button>
            </form>

            {role === 'student' && <p className="form-foot">No account yet? <Link to="/register">Register here</Link></p>}
            {role === 'staff' && <p className="form-foot">New staff member? <Link to="/staff-register">Register as staff</Link></p>}
          </section>
        </div>
      </main>

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} labelledBy="forgot-title">
        <form onSubmit={onForgot} noValidate>
          <h2 id="forgot-title" style={{ fontSize: '1.2rem' }}>Forgot password</h2>
          <p className="muted">Enter the email address you registered with. We will send a link to reset your password.</p>
          <TextField
            id="forgot-email"
            label="Email address"
            type="email"
            value={forgotEmail}
            onChange={(v) => { setForgotEmail(v); setForgotError('') }}
            error={forgotError}
            autoComplete="email"
            autoFocus
          />
          <div className="modal-actions" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-light" onClick={() => setForgotOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Send reset link</button>
          </div>
        </form>
      </Modal>
    </>
  )
}