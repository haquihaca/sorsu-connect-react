import { useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { markAllRead, markNoticeRead, subscribeToNotices } from '../services/notices'
import { fmtDateTime } from '../utils/dates'
import type { Notice, Role } from '../types'

interface Props {
  role: Role
  uid: string
  onSelect?: (notice: Notice) => void
}

export default function NoticeBell({ role, uid, onSelect }: Props) {
  const toast = useToast()
  const [notices, setNotices] = useState<Notice[]>([])
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const lastUnread = useRef<number | null>(null)

  useEffect(() => subscribeToNotices(role, uid, setNotices), [role, uid])

  const unread = notices.filter((n) => !n.readBy.includes(uid)).length

  useEffect(() => {
    if (lastUnread.current !== null && unread > lastUnread.current) toast('You have a new notice.')
    lastUnread.current = unread
  }, [unread, toast])

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const pick = (n: Notice) => {
    void markNoticeRead(n.id, uid)
    setOpen(false)
    onSelect?.(n)
  }

  return (
    <div className="bell-wrap" ref={wrapRef}>
      <button
        type="button"
        className="bell-btn"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls="bell-panel"
        aria-label={unread ? `Notices, ${unread} unread` : 'Notices'}
        onClick={() => setOpen((o) => !o)}
      >
        <Bell className="icon" />
        {unread > 0 && <span className="bell-count">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="bell-panel" id="bell-panel">
          <div className="bell-head">
            <strong>Notices</strong>
            <button type="button" className="btn btn-light btn-sm" onClick={() => void markAllRead(notices, uid)}>
              Mark all as read
            </button>
          </div>
          <ul className="bell-list">
            {notices.length === 0 && <li className="notice-empty">No notices yet.</li>}
            {notices.slice(0, 20).map((n) => (
              <li key={n.id}>
                <button type="button" className={`notice${n.readBy.includes(uid) ? '' : ' is-unread'}`} onClick={() => pick(n)}>
                  <span>{n.text}</span>
                  <small>{fmtDateTime(n.at)}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}