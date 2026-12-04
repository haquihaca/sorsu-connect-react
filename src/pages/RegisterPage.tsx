import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import PublicHeader from '../components/PublicHeader'
import { PasswordField, TextField } from '../components/FormField'
import { useToast } from '../context/ToastContext'
import { registerStudent } from '../services/auth'
import { AppError, getAuthMessage } from '../utils/authErrors'
import { emailProblem, nameProblem, passwordProblem, studentNumberProblem } from '../utils/validation'

type Key = 'name' | 'email' | 'number' | 'password' | 'confirm'
type Values = Record<Key, string>
const KEYS: Key[] = ['name', 'email', 'number', 'password', 'confirm']

const problem = (key: Key, v: Values): string => {
  switch (key) {
    case 'name': return nameProblem(v.name)
    case 'email': return emailProblem(v.email)
    case 'number': return studentNumberProblem(v.number)
    case 'password': return passwordProblem(v.password)
    case 'confirm':
      if (!v.confirm) return 'Please confirm your password.'
      return v.confirm !== v.password ? 'Passwords do not match.' : ''
  }
}

export default function RegisterPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [values, setValues] = useState<Values>({ name: '', email: '', number: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})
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
    if (first) {
      document.getElementById(first)?.focus()
      toast('Please fix the highlighted fields.', 'error')
      return
    }

    setBusy(true)
    try {
      await registerStudent({ name: values.name, email: values.email, number: values.number, password: values.password })
      toast('Student account created!')
      navigate('/login?registered=1')
    } catch (err) {
      const code = (err as { code?: string }).code
      if (code === 'auth/email-already-in-use') setError('email', 'That email is already registered.')
      if (err instanceof AppError && err.field === 'number') {
        setError('number', err.message)
        document.getElementById('number')?.focus()
      }
      toast(getAuthMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PublicHeader title="Student Registration" />
      <main id="main">
        <div className="auth-wrap">
          <Link className="back-link" to="/login"><ArrowLeft className="icon" /> Back to login</Link>

          <section className="card" aria-labelledby="reg-title">
            <h1 id="reg-title" className="sr-only">Create a student account</h1>
            <form onSubmit={onSubmit} noValidate>
              <TextField id="name" label="Full Name" autoComplete="name" value={values.name}
                onChange={change('name')} onBlur={blur('name')} error={errors.name} />
              <TextField id="email" label="Email Address" type="email" autoComplete="email" value={values.email}
                onChange={change('email')} onBlur={blur('email')} error={errors.email} />
              <TextField id="number" label="Student Number" placeholder="e.g. 2023-00123" inputMode="numeric"
                autoComplete="off" value={values.number} onChange={change('number')} onBlur={blur('number')}
                hint="Format: year, a dash, then 4–5 digits." error={errors.number} />
              <PasswordField id="password" label="Password" autoComplete="new-password" value={values.password}
                onChange={change('password')} onBlur={blur('password')}
                hint="At least 8 characters, with a letter and a number." error={errors.password} />
              <PasswordField id="confirm" label="Confirm Password" autoComplete="new-password" value={values.confirm}
                onChange={change('confirm')} onBlur={blur('confirm')} error={errors.confirm} />
              <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                {busy ? 'Creating account...' : 'Create student account'}
              </button>
            </form>
          </section>
        </div>
      </main>
    </>
  )
}