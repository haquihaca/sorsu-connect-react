import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Briefcase, Clock, Flag, X } from 'lucide-react'
import DashboardHeader from '../components/DashboardHeader'
import NoticeBell from '../components/NoticeBell'
import AccountDialog from '../components/AccountDialog'
import Modal from '../components/Modal'
import Timeline from '../components/Timeline'
import EvidenceView from '../components/EvidenceView'
import NotesPanel from '../components/NotesPanel'
import { RefTag, StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import {
  changeStatus, getIdentity, markOpenedByStaff, requestReassign,
  returnOpenComplaints, subscribeToAssigned, subscribeToInternal,
} from '../services/complaints'
import { getAuthMessage } from '../utils/authErrors'
import { isClosed, isOverdue, isSensitive } from '../utils/complaints'
import { fmtDate, fmtDateTime, fmtDueDate, localDate, today } from '../utils/dates'
import type { Complaint, InternalEntry, Status, UserProfile } from '../types'

const WITHHELD = 'Student identity withheld (sensitive category)'

interface DialogProps {
  complaint: Complaint
  identityText: string
  profile: UserProfile
  onClose: () => void
}

function ComplaintDialog({ complaint: c, identityText, profile, onClose }: DialogProps) {
  const toast = useToast()
  const closed = isClosed(c.status)
  const worker = { uid: profile.uid, name: profile.name, role: 'staff' as const }

  const [status, setStatus] = useState<Status>(c.status)
  const [response, setResponse] = useState(c.response || '')
  const [error, setError] = useState('')
  const [internal, setInternal] = useState<InternalEntry[]>([])
  const [reassignOpen, setReassignOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => subscribeToInternal(c.id, setInternal), [c.id])
  useEffect(() => {
    void markOpenedByStaff(c).catch(console.error)
  }, [c.id])

  const options: Status[] = closed ? [c.status] : c.status === 'Assigned' ? ['Assigned', 'In Review', 'Resolved', 'Rejected'] : ['In Review', 'Resolved', 'Rejected']

  const assignNote = [...internal].reverse().find((e) => e.kind === 'assign')?.text
  const bits: string[] = []
  if (assignNote) bits.push(assignNote)
  if (c.dueDate) bits.push(`Due ${fmtDueDate(c.dueDate)}${isOverdue(c) ? ' (overdue)' : ''}`)
  if (c.reassignRequested) bits.push('You asked to reassign this complaint. Waiting for the administrator.')

  const onSave = async (e: FormEvent) => {
    e.preventDefault()
    const text = response.trim()
    if ((status === 'Resolved' || status === 'Rejected') && !text) {
      setError(`Please write a response before marking this complaint as ${status}.`)
      return
    }
    setBusy(true)
    try {
      await changeStatus(c, { status, response: text }, worker)
      toast('Complaint updated.')
      onClose()
    } catch (err) {
      toast(getAuthMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const onReassign = async (e: FormEvent) => {
    e.preventDefault()
    if (reason.trim().length < 5) {
      setReasonError('Please explain why (at least 5 characters).')
      return
    }
    try {
      await requestReassign(c, reason, worker)
      setReassignOpen(false)
      toast('Request sent to the administrator.')
      onClose()
    } catch (err) {
      toast(getAuthMessage(err), 'error')
    }
  }

  return (
    <>
      <form onSubmit={onSave} noValidate>
        <div className="modal-head">
          <h2 id="detail-title">{c.category}</h2>
          <button type="button" className="icon-btn" aria-label="Close dialog" onClick={onClose}><X className="icon" /></button>
        </div>
        <p className="modal-sub">
          <RefTag value={c.ref} /> &nbsp;<StatusBadge status={c.status} />
          {c.priority === 'Urgent' && <span className="badge badge-urgent">Urgent</span>}
          {' '}&nbsp;{identityText} &middot; Filed {fmtDateTime(c.createdAt)}
        </p>

        {bits.length > 0 && (
          <div className="assign-note">
            <strong>From the administrator</strong>
            {bits.map((b, i) => <div key={i}>{b}</div>)}
          </div>
        )}

        <div className="desc-box">
          <span className="eyebrow">Complaint description</span>
          <p>{c.description}</p>
          <EvidenceView attachment={c.attachment} />
        </div>

        <div className="field">
          <label htmlFor="detail-status">Status</label>
          <select id="detail-status" value={status} disabled={closed} onChange={(e) => setStatus(e.target.value as Status)}>
            {options.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>

        <div className="field">
          <label htmlFor="detail-response">Response to student</label>
          <textarea
            id="detail-response"
            maxLength={1000}
            placeholder="Write the official response to this complaint."
            style={{ minHeight: 110 }}
            value={response}
            disabled={closed}
            aria-invalid={error ? true : undefined}
            onChange={(e) => { setResponse(e.target.value); setError('') }}
          />
          {error && <p className="field-error">{error}</p>}
        </div>

        <NotesPanel complaint={c} entries={internal} worker={worker} canAdd={!closed} />

        <div className="detail-section">
          <h3>History</h3>
          <Timeline items={internal.filter((e) => e.kind === 'log').map((e) => ({ text: e.text, meta: `${e.by} · ${fmtDateTime(e.at)}` }))} />
        </div>

        <div className="modal-actions" style={{ marginTop: 18 }}>
          {!closed && !c.reassignRequested ? (
            <button type="button" className="btn btn-light" onClick={() => { setReason(''); setReasonError(''); setReassignOpen(true) }}>
              <Flag className="icon" /> Ask to reassign
            </button>
          ) : <span />}
          <div className="right">
            <button type="button" className="btn btn-light" onClick={onClose}>Close</button>
            {!closed && <button type="submit" className="btn btn-primary" disabled={busy}>Save changes</button>}
          </div>
        </div>
      </form>

      <Modal open={reassignOpen} onClose={() => setReassignOpen(false)} labelledBy="reassign-title">
        <form onSubmit={onReassign} noValidate>
          <h2 id="reassign-title" style={{ fontSize: '1.2rem' }}>Ask the administrator to reassign</h2>
          <p className="muted">Use this when the complaint belongs to another category or office. The administrator will decide.</p>
          <div className="field">
            <label htmlFor="reassign-reason">Reason</label>
            <textarea
              id="reassign-reason"
              maxLength={500}
              style={{ minHeight: 100 }}
              value={reason}
              aria-invalid={reasonError ? true : undefined}
              onChange={(e) => { setReason(e.target.value); setReasonError('') }}
            />
            {reasonError && <p className="field-error">{reasonError}</p>}
          </div>
          <div className="modal-actions" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-light" onClick={() => setReassignOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Send request</button>
          </div>
        </form>
      </Modal>
    </>
  )
}


export default function StaffDashboard() {
  const { profile } = useAuth()
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [identities, setIdentities] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('open')
  const [detailId, setDetailId] = useState<string | null>(null)
  const [accountOpen, setAccountOpen] = useState(false)
  const asked = useRef(new Set<string>())

  const uid = profile?.uid
  const active = profile?.status === 'active'
  useEffect(() => (uid && active ? subscribeToAssigned(uid, setComplaints) : undefined), [uid, active])

  useEffect(() => {
    complaints.forEach((c) => {
      if (isSensitive(c.category) || asked.current.has(c.id)) return
      asked.current.add(c.id)
      getIdentity(c.id)
        .then((i) => setIdentities((m) => ({ ...m, [c.id]: i ? `${i.studentName} (${i.studentNumber})` : 'Unknown student' })))
        .catch((err) => {
          console.error(err)
          setIdentities((m) => ({ ...m, [c.id]: 'Student unavailable' }))
        })
    })
  }, [complaints])

  if (!profile) return null

  const identityText = (c: Complaint) => (isSensitive(c.category) ? WITHHELD : identities[c.id] ?? 'Loading...')
  const detail = complaints.find((c) => c.id === detailId) ?? null
  const cats = profile.categories ?? []

  const visible = complaints.filter((c) => c.status !== 'Withdrawn')
  const open = visible.filter((c) => !isClosed(c.status))
  const month = today().slice(0, 7)
  const q = search.trim().toLowerCase()
  const matches = (c: Complaint) => !q || [c.ref, c.category, c.description].some((v) => v.toLowerCase().includes(q))

  const activeList = visible.filter((c) => (statusFilter === 'open' ? !isClosed(c.status) : c.status === statusFilter) && matches(c))
  const historyList = visible
    .filter((c) => isClosed(c.status) && matches(c))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  const renderItem = (c: Complaint) => (
    <li className="item" key={c.id}>
      <div className="row-item">
        <div>
          <div className="item-head">
            <h3>{c.category}</h3>
            <StatusBadge status={c.status} />
            {c.priority === 'Urgent' && <span className="badge badge-urgent">Urgent</span>}
            {isOverdue(c) && <span className="badge badge-overdue">Overdue</span>}
            {!c.staffOpenedAt && !isClosed(c.status) && <span className="badge badge-new">New</span>}
          </div>
          <p className="item-meta">
            <RefTag value={c.ref} /> &middot; {identityText(c)} &middot; Filed {fmtDate(c.createdAt)}
            {isClosed(c.status) ? <> &middot; Closed {fmtDate(c.updatedAt)}</> : null}
            {c.dueDate && !isClosed(c.status) ? <> &middot; Due {fmtDueDate(c.dueDate)}</> : null}
          </p>
          <p className="item-body clamp">{c.description}</p>
        </div>
        <button type="button" className="btn btn-light btn-sm" onClick={() => setDetailId(c.id)}>
          {isClosed(c.status) ? 'View' : 'Open'}
        </button>
      </div>
    </li>
  )

  return (
    <>
      <DashboardHeader
        icon={<Briefcase className="icon" />}
        title="Staff Dashboard"
        sub={active ? `Handling: ${cats.join(', ') || 'no category yet'}` : 'Waiting for approval'}
        name={profile.name}
        roleName="Staff"
        onAccount={() => setAccountOpen(true)}
        bell={<NoticeBell role="staff" uid={profile.uid} onSelect={(n) => { if (n.complaintId && active) setDetailId(n.complaintId) }} />}
      />

      <main id="main" className="dash-main">
        <div className="container">
          {!active && (
            <section className="card wait-card" aria-labelledby="wait-title">
              <div className="setup-icon"><Clock className="icon" /></div>
              <h1 id="wait-title" style={{ fontSize: '1.5rem' }}>Waiting for administrator approval</h1>
              <p className="muted">
                Your staff registration was received. You will see your assigned complaints here after an administrator
                approves your account. This page updates by itself.
              </p>
              <p className="muted">Categories you asked for: <strong>{(profile.requested ?? []).join(', ') || 'none'}</strong></p>
            </section>
          )}

          {active && (
            <>
              <section className="stat-grid five" aria-label="Summary">
                <div className="stat"><div><span className="stat-label">Assigned to me</span><span className="stat-value">{open.length}</span></div></div>
                <div className="stat"><div><span className="stat-label">Not yet opened</span><span className="stat-value">{open.filter((c) => !c.staffOpenedAt).length}</span></div></div>
                <div className="stat"><div><span className="stat-label">In review</span><span className="stat-value">{visible.filter((c) => c.status === 'In Review').length}</span></div></div>
                <div className="stat"><div><span className="stat-label">Resolved this month</span><span className="stat-value">{visible.filter((c) => c.status === 'Resolved' && localDate(c.updatedAt).startsWith(month)).length}</span></div></div>
                <div className="stat"><div><span className="stat-label">Overdue</span><span className="stat-value">{visible.filter(isOverdue).length}</span></div></div>
              </section>

              <div className="filter-bar" role="search" aria-label="Filter complaints">
                <div className="field">
                  <label htmlFor="f-search">Search</label>
                  <input type="search" id="f-search" placeholder="Reference or words" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="f-status">Status</label>
                  <select id="f-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="open">All active complaints</option>
                    <option>Assigned</option>
                    <option>In Review</option>
                    <option>Resolved</option>
                    <option>Rejected</option>
                  </select>
                </div>
                <div className="filter-actions"><p className="muted" aria-live="polite" style={{ margin: '0 0 8px' }}>{activeList.length} complaint(s)</p></div>
              </div>

              <ul className="stack">
                {activeList.length === 0 && <li className="empty">No complaints match. New assignments will appear here.</li>}
                {activeList.map(renderItem)}
              </ul>

              <section style={{ marginTop: 32 }} aria-labelledby="history-title">
                <h2 id="history-title" style={{ fontSize: '1.25rem', marginBottom: 12 }}>History ({historyList.length})</h2>
                <p className="muted" style={{ marginTop: 0 }}>Complaints you have already resolved or rejected. Open one to see its full timeline.</p>
                <ul className="stack">
                  {historyList.length === 0 && <li className="empty">No closed complaints yet.</li>}
                  {historyList.map(renderItem)}
                </ul>
              </section>
            </>
          )}
        </div>
      </main>

      <Modal open={Boolean(detail)} onClose={() => setDetailId(null)} labelledBy="detail-title" wide>
        {detail && (
          <ComplaintDialog key={detail.id} complaint={detail} identityText={identityText(detail)} profile={profile} onClose={() => setDetailId(null)} />
        )}
      </Modal>

      <AccountDialog
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        profile={profile}
        deactivateText="Use this if you are leaving the office. Your open complaints go back to the administrator, you are signed out, and only the administrator can reactivate your account."
        beforeDeactivate={() => returnOpenComplaints(profile, complaints)}
      >
        <div className="detail-section" style={{ marginTop: 0, marginBottom: 18 }}>
          <h3>Categories assigned to you</h3>
          <div className="chip-row">
            {cats.length ? (
              cats.map((c) => <span key={c} className={`mini-chip${isSensitive(c) ? ' sens' : ''}`}>{c}</span>)
            ) : (
              <span className="muted">None yet. Waiting for approval.</span>
            )}
          </div>
          <p className="field-hint">Only an administrator can change these.</p>
        </div>
      </AccountDialog>
    </>
  )
}