export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const STUDENT_NUMBER_RE = /^\d{4}-\d{4,5}$/
export const EMPLOYEE_RE = /^[A-Za-z0-9-]{4,20}$/

export const nameProblem = (v: string) => {
  const value = v.trim()
  if (!value) return 'Please enter your full name.'
  if (value.length < 2) return 'Full name is too short.'
  if (!/^[\p{L}][\p{L}\s.'-]*$/u.test(value)) return 'Use letters only (spaces, periods, hyphens and apostrophes are fine).'
  return ''
}

export const emailProblem = (v: string) => (EMAIL_RE.test(v.trim()) ? '' : 'Please enter a valid email address.')

export const studentNumberProblem = (v: string) => {
  const value = v.trim()
  if (!value) return 'Please enter your student number.'
  if (!STUDENT_NUMBER_RE.test(value)) return 'Use the format 2023-00123 (year, dash, 4-5 digits).'
  return ''
}

export const employeeProblem = (v: string) => {
  const value = v.trim()
  if (!value) return 'Please enter your employee ID.'
  if (!EMPLOYEE_RE.test(value)) return 'Use 4-20 letters, numbers, or dashes.'
  return ''
}

export const passwordProblem = (v: string) => {
  if (!v) return 'Please create a password.'
  if (v.length < 8) return 'Password must be at least 8 characters.'
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return 'Include at least one letter and one number.'
  return ''
}