import { useToast } from '../../context/ToastContext'
import Modal from '../../components/Modal'
import { getAuthMessage } from '../../utils/authErrors'
import type { ActivityEntry, Complaint, UserProfile } from '../../types'

export interface AdminData {
  me: UserProfile
  complaints: Complaint[]
  users: UserProfile[]
  activity: ActivityEntry[]
  defaults: Record<string, string>
}

export const workerOf = (me: UserProfile) => ({ uid: me.uid, name: me.name, role: 'admin' as const })

export function Confirm(props: {
  open: boolean
  title: string
  text: string
  label: string
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal open={props.open} onClose={props.onCancel} labelledBy="confirm-title">
      <h2 id="confirm-title" style={{ fontSize: '1.2rem' }}>{props.title}</h2>
      <p className="muted">{props.text}</p>
      <div className="modal-actions" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-light" onClick={props.onCancel}>Cancel</button>
        <button type="button" className="btn btn-primary" disabled={props.busy} onClick={props.onConfirm}>{props.label}</button>
      </div>
    </Modal>
  )
}

export function Pill({ status }: { status: string }) {
  return <span className={`ad-pill ad-pill-${status}`}>{status.charAt(0).toUpperCase() + status.slice(1)}</span>
}

export function useRun() {
  const toast = useToast()
  return async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      toast(ok)
      return true
    } catch (err) {
      toast(getAuthMessage(err), 'error')
      return false
    }
  }
}

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    let s = String(v)
    if (/^[=+\-@]/.test(s)) s = `'${s}` 
    return `"${s.replace(/"/g, '""')}"`
  }
  const text = '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export function Bars({ rows }: { rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]))
  return (
    <ul className="ad-bars">
      {rows.map(([label, n]) => (
        <li className="ad-bar-row" key={label}>
          <span>{label}</span>
          <span className="ad-bar"><span style={{ width: `${(n / max) * 100}%` }} /></span>
          <strong>{n}</strong>
        </li>
      ))}
    </ul>
  )
}