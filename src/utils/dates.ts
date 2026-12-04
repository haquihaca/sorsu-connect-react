const pad = (n: number) => String(n).padStart(2, '0')

export const nowIso = () => new Date().toISOString()

export const localDate = (value: string | Date) => {
  const d = value instanceof Date ? value : new Date(value)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const today = () => localDate(new Date())

export const fmtDateTime = (iso: string) => new Date(iso).toLocaleString('en-US')
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-US')

export const fmtDueDate = (yyyyMmDd: string) => {
  if (!yyyyMmDd) return ''
  const [y, m, d] = yyyyMmDd.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US')
}