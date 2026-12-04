import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import PublicHeader from '../components/PublicHeader'
import { PasswordField, TextField } from '../components/FormField'
import { useToast } from '../context/ToastContext'
import { registerStaff } from '../services/auth'
import { AppError, getAuthMessage } from '../utils/authErrors'
import { emailProblem, employeeProblem, nameProblem, passwordProblem } from '../utils/validation'
import { CATEGORIES } from '../types'
import type { Category } from '../types'
import { isSensitive } from '../utils/complaints'

type Key = 'name' | 'email' | 'employee' | 'password' | 'confirm'
type Values = Record<Key, string>
const KEYS: Key[] = ['name', 'email', 'employee', 'password', 'confirm']

const problem = (key: Key, v: Values): string => {
  switch (key) {
    case 'name': return nameProblem(v.name)
    case 'email': return emailProblem(v.email)
    case 'employee': return employeeProblem(v.employee)
    case 'password': return passwordProblem(v.password)
    case 'confirm':
      if (!v.confirm) return 'Please confirm your password.'
      return v.confirm !== v.password ? 'Passwords do not match.' : ''
  }
}

export default function StaffRegisterPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [values, setValues] = useState<Values>({ name: '', email: '', employee: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})
  const [cats, setCats] = useState<Category[]>([])
  const [catError, setCatError] = useState('')
  const [busy, setBusy] = useState(false)

  const setError = (key: Key, message: string) => setErrors((e) => ({ ...e, [key]: message || undefined }))

  const change = (key: Key) => (value: string) => {
    const next = { ...values, [key]: value }
    setValues(next)
    if (errors[key]) setError(key, problem(key, next))
    if (key === 'password' && next.confirm) setError('confirm', problem('confirm', next))
  }
  const blur = (key: Key) => () => {
    if (values[key]) setError(key, problem(key, values))
  }

  const toggleCat = (c: Category) => {
    const next = cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c]
    setCats(next)
    if (catError && next.length) setCatError('')
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Partial<Record<Key, string>> = {}
    let first: Key | null = null
    for (const key of KEYS) {
      const message = problem(key, values)
      if (message) {
        next[key] = message
        if (!first) first = key
      }
    }
    setErrors(next)
    const noCats = cats.length === 0
    setCatError(noCats ? 'Please choose at least one category.' : '')
    if (first || noCats) {
      if (first) document.getElementById(first)?.focus()
      toast('Please fix the highlighted fields.', 'error')
      return
    }

    setBusy(true)
    try {
      await registerStaff({
        name: values.name,
        email: values.email,
        employeeId: values.employee,
        categories: cats,
        password: values.password,
      })
      toast('Staff registration sent!')
      navigate('/login?role=staff&registered=staff')
    } catch (err) {
      const code = (err as { code?: string }).code
      if (code === 'auth/email-already-in-use') setError('email', 'That email is already registered.')
      if (err instanceof AppError && err.field === 'employee') {
        setError('employee', err.message)
        document.getElementById('employee')?.focus()
      }
      toast(getAuthMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PublicHeader title="Staff Registration" signInTo="/login?role=staff" />
      <main id="main">
        <div className="auth-wrap" style={{ maxWidth: 520 }}>
          <Link className="back-link" to="/login?role=staff"><ArrowLeft className="icon" /> Back to login</Link>

          <section className="card" aria-labelledby="reg-title">
            <h1 id="reg-title">Register as staff</h1>
            <p className="muted">
              Choose the categories you handle. An administrator must approve your account before you can see any complaints.
            </p>

            <form onSubmit={onSubmit} noValidate>
              <TextField id="name" label="Full Name" autoComplete="name" value={values.name}
                onChange={change('name')} onBlur={blur('name')} error={errors.name} />
              <TextField id="email" label="Email Address" type="email" autoComplete="email" value={values.email}
                onChange={change('email')} onBlur={blur('email')} error={errors.email} />
              <TextField id="employee" label="Employee ID" placeholder="e.g. EMP-0123" autoComplete="off"
                value={values.employee} onChange={change('employee')} onBlur={blur('employee')}
                hint="4–20 characters: letters, numbers, or dashes." error={errors.employee} />

              <fieldset className="field">
                <legend>Categories you handle</legend>
                <div className="check-grid">
                  {CATEGORIES.map((c, i) => (
                    <label className="check-row" htmlFor={`cat-${i}`} key={c}>
                      <input type="checkbox" id={`cat-${i}`} checked={cats.includes(c)} onChange={() => toggleCat(c)} />
                      <span>
                        {c}
                        {isSensitive(c) && <small>Sensitive: needs special approval</small>}
                      </span>
                    </label>
                  ))}
                </div>
                <p className="field-hint">Pick one or more. Categories marked sensitive need the administrator's special approval.</p>
                {catError && <p className="field-error">{catError}</p>}
              </fieldset>

              <PasswordField id="password" label="Password" autoComplete="new-password" value={values.password}
                onChange={change('password')} onBlur={blur('password')}
                hint="At least 8 characters, with a letter and a number." error={errors.password} />
              <PasswordField id="confirm" label="Confirm Password" autoComplete="new-password" value={values.confirm}
                onChange={change('confirm')} onBlur={blur('confirm')} error={errors.confirm} />

              <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                {busy ? 'Sending...' : 'Send staff registration'}
              </button>
            </form>
          </section>
        </div>
      </main>
    </>
  )
}