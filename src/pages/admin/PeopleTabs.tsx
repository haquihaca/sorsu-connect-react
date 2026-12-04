import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from '../../components/Modal'
import { RefTag, StatusBadge } from '../../components/StatusBadge'
import { approveStaff, rejectStaff, saveDefaults, setUserStatus, updateStaffCategories } from '../../services/admin'
import { CATEGORIES } from '../../types'
import type { UserProfile } from '../../types'
import { isSensitive } from '../../utils/complaints'
import { fmtDate } from '../../utils/dates'
import { Confirm, Pill, useRun, workerOf } from './adminUi'
import type { AdminData } from './adminUi'

export function StudentsTab({ data }: { data: AdminData }) {
  const run = useRun()
  const navigate = useNavigate()
  const { me, users, complaints } = data
  const worker = workerOf(me)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [blocking, setBlocking] = useState<UserProfile | null>(null)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [viewing, setViewing] = useState<UserProfile | null>(null)

  const q = search.trim().toLowerCase()
  const students = users
    .filter((u) => u.role === 'student')
    .filter((u) => status === 'all' || u.status === status)
    .filter((u) => !q || [u.name, u.email, u.studentNumber ?? ''].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name))

  const onBlock = async (e: FormEvent) => {
    e.preventDefault()
    if (!blocking) return
    if (reason.trim().length < 5) {
      setReasonError('Please give a reason (at least 5 characters).')
      return
    }
    if (await run(() => setUserStatus(blocking, 'blocked', worker, reason.trim()), 'Student blocked.')) setBlocking(null)
  }

  const theirs = viewing ? complaints.filter((c) => c.studentUid === viewing.uid) : []

  return (
    <>
      <div className="filter-bar" role="search" aria-label="Filter students">
        <div className="field"><label htmlFor="s-search">Search</label>
          <input id="s-search" type="search" placeholder="Name, email or student number" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="field"><label htmlFor="s-status">Account</label>
          <select id="s-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
            <option value="deactivated">Deactivated</option>
          </select></div>
        <div className="filter-actions"><p className="muted" style={{ margin: '0 0 8px' }}>{students.length} student(s)</p></div>
      </div>

      <div className="card ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th>Name</th><th>Student number</th><th>Email</th><th>Complaints</th><th>Account</th><th>Joined</th><th>Actions</th></tr></thead>
          <tbody>
            {students.length === 0 && <tr><td colSpan={7} className="muted">No students match.</td></tr>}
            {students.map((u) => (
              <tr key={u.uid}>
                <td>{u.name}</td>
                <td>{u.studentNumber}</td>
                <td>{u.email}</td>
                <td>{complaints.filter((c) => c.studentUid === u.uid).length}</td>
                <td>
                  <Pill status={u.status} />
                  {u.status === 'blocked' && u.blockedReason ? <div className="muted"><small>{u.blockedReason}</small></div> : null}
                </td>
                <td>{u.createdAt ? fmtDate(u.createdAt) : ''}</td>
                <td>
                  <div className="ad-actions">
                    <button type="button" className="btn btn-light btn-sm" onClick={() => setViewing(u)}>Complaints</button>
                    {u.status === 'active' && <button type="button" className="btn btn-light btn-sm" onClick={() => { setReason(''); setReasonError(''); setBlocking(u) }}>Block</button>}
                    {u.status === 'blocked' && <button type="button" className="btn btn-light btn-sm" onClick={() => void run(() => setUserStatus(u, 'active', worker), 'Student unblocked.')}>Unblock</button>}
                    {u.status === 'deactivated' && <button type="button" className="btn btn-light btn-sm" onClick={() => void run(() => setUserStatus(u, 'active', worker), 'Account reactivated.')}>Reactivate</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={Boolean(blocking)} onClose={() => setBlocking(null)} labelledBy="block-title">
        <form onSubmit={onBlock} noValidate>
          <h2 id="block-title" style={{ fontSize: '1.2rem' }}>Block {blocking?.name}?</h2>
          <p className="muted">The student is signed out and cannot log in until you unblock the account. They will see the reason.</p>
          <div className="field">
            <label htmlFor="block-reason">Reason</label>
            <textarea id="block-reason" maxLength={300} style={{ minHeight: 90 }} value={reason} aria-invalid={reasonError ? true : undefined}
              onChange={(e) => { setReason(e.target.value); setReasonError('') }} />
            {reasonError && <p className="field-error">{reasonError}</p>}
          </div>
          <div className="modal-actions" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-light" onClick={() => setBlocking(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Block student</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} labelledBy="sc-title" wide>
        <h2 id="sc-title" style={{ fontSize: '1.2rem' }}>Complaints of {viewing?.name}</h2>
        <ul className="stack">
          {theirs.length === 0 && <li className="empty">This student has not filed a complaint.</li>}
          {theirs.map((c) => (
            <li className="item" key={c.id}>
              <div className="row-item">
                <div>
                  <div className="item-head"><h3>{c.category}</h3><StatusBadge status={c.status} /></div>
                  <p className="item-meta"><RefTag value={c.ref} /> &middot; Filed {fmtDate(c.createdAt)}</p>
                </div>
                <button type="button" className="btn btn-light btn-sm" onClick={() => navigate(`/admin/complaints?open=${c.id}`)}>Open</button>
              </div>
            </li>
          ))}
        </ul>
        <div className="modal-actions" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-light" onClick={() => setViewing(null)}>Close</button>
        </div>
      </Modal>
    </>
  )
}


export function StaffTab({ data }: { data: AdminData }) {
  const run = useRun()
  const { me, users, complaints, defaults } = data
  const worker = workerOf(me)
  const staff = users.filter((u) => u.role === 'staff')
  const waiting = staff.filter((u) => u.status === 'pending')
  const members = staff.filter((u) => u.status !== 'pending').sort((a, b) => a.name.localeCompare(b.name))

  const [editing, setEditing] = useState<{ user: UserProfile; mode: 'approve' | 'edit' } | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [pickError, setPickError] = useState('')
  const [rejecting, setRejecting] = useState<UserProfile | null>(null)
  const [blocking, setBlocking] = useState<UserProfile | null>(null)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [draft, setDraft] = useState<Record<string, string>>(defaults)
  useEffect(() => setDraft(defaults), [defaults])

  const openPicker = (user: UserProfile, mode: 'approve' | 'edit') => {
    const start = mode === 'edit' ? user.categories ?? [] : (user.requested ?? []).filter((c) => !isSensitive(c))
    setPicked(start)
    setPickError('')
    setEditing({ user, mode })
  }
  const toggle = (cat: string) => setPicked((p) => (p.includes(cat) ? p.filter((x) => x !== cat) : [...p, cat]))

  const onSavePicker = async () => {
    if (!editing) return
    if (picked.length === 0) {
      setPickError('Choose at least one category.')
      return
    }
    const cats = CATEGORIES.filter((c) => picked.includes(c))
    const { user, mode } = editing
    const ok = await run(
      () => (mode === 'approve' ? approveStaff(user, cats, worker) : updateStaffCategories(user, cats, worker)),
      mode === 'approve' ? 'Staff approved.' : 'Categories updated.',
    )
    if (ok) setEditing(null)
  }

  const onBlock = async (e: FormEvent) => {
    e.preventDefault()
    if (!blocking) return
    if (reason.trim().length < 5) {
      setReasonError('Please give a reason (at least 5 characters).')
      return
    }
    if (await run(() => setUserStatus(blocking, 'blocked', worker, reason.trim()), 'Staff account blocked.')) setBlocking(null)
  }

  const eligible = (cat: string) => staff.filter((u) => u.status === 'active' && (u.categories ?? []).some((c) => c === cat))
  const onSaveDefaults = () => {
    const map: Record<string, string> = {}
    CATEGORIES.forEach((cat) => { if (draft[cat]) map[cat] = draft[cat] })
    void run(() => saveDefaults(map, worker), 'Default handlers saved.')
  }

  return (
    <>
      <section className="ad-section">
        <h2 style={{ fontSize: '1.15rem' }}>Waiting for approval ({waiting.length})</h2>
        <ul className="stack">
          {waiting.length === 0 && <li className="empty">No staff registrations are waiting.</li>}
          {waiting.map((u) => (
            <li className="item" key={u.uid}>
              <div className="row-item">
                <div>
                  <div className="item-head"><h3>{u.name}</h3></div>
                  <p className="item-meta">{u.employeeId} &middot; {u.email}</p>
                  <div className="chip-row">
                    {(u.requested ?? []).map((c) => <span key={c} className={`mini-chip${isSensitive(c) ? ' sens' : ''}`}>{c}</span>)}
                  </div>
                </div>
                <div className="ad-actions">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => openPicker(u, 'approve')}>Approve</button>
                  <button type="button" className="btn btn-light btn-sm" onClick={() => setRejecting(u)}>Reject</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="ad-section">
        <h2 style={{ fontSize: '1.15rem' }}>Staff members</h2>
        <div className="card ad-table-wrap">
          <table className="ad-table">
            <thead><tr><th>Name</th><th>Employee ID</th><th>Categories</th><th>Open</th><th>Account</th><th>Actions</th></tr></thead>
            <tbody>
              {members.length === 0 && <tr><td colSpan={6} className="muted">No staff yet.</td></tr>}
              {members.map((u) => (
                <tr key={u.uid}>
                  <td>{u.name}<div className="muted"><small>{u.email}</small></div></td>
                  <td>{u.employeeId}</td>
                  <td>
                    <div className="chip-row">
                      {(u.categories ?? []).map((c) => <span key={c} className={`mini-chip${isSensitive(c) ? ' sens' : ''}`}>{c}</span>)}
                    </div>
                  </td>
                  <td>{complaints.filter((c) => c.assignedTo === u.uid && !['Resolved', 'Rejected', 'Withdrawn'].includes(c.status)).length}</td>
                  <td>
                    <Pill status={u.status} />
                    {u.status === 'blocked' && u.blockedReason ? <div className="muted"><small>{u.blockedReason}</small></div> : null}
                  </td>
                  <td>
                    <div className="ad-actions">
                      {u.status === 'active' && <button type="button" className="btn btn-light btn-sm" onClick={() => openPicker(u, 'edit')}>Categories</button>}
                      {u.status === 'active' && <button type="button" className="btn btn-light btn-sm" onClick={() => { setReason(''); setReasonError(''); setBlocking(u) }}>Block</button>}
                      {u.status === 'blocked' && <button type="button" className="btn btn-light btn-sm" onClick={() => void run(() => setUserStatus(u, 'active', worker), 'Staff unblocked.')}>Unblock</button>}
                      {u.status === 'deactivated' && <button type="button" className="btn btn-light btn-sm" onClick={() => void run(() => setUserStatus(u, 'active', worker), 'Account reactivated.')}>Reactivate</button>}
                      {u.status === 'rejected' && <button type="button" className="btn btn-light btn-sm" onClick={() => openPicker(u, 'approve')}>Approve</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ad-section card">
        <h2 style={{ fontSize: '1.15rem' }}>Default handler per category</h2>
        <p className="muted">New complaints in a category go straight to its default handler. Leave it empty to assign by hand.</p>
        <div className="ad-form-grid">
          {CATEGORIES.map((cat) => (
            <div className="field" key={cat}>
              <label htmlFor={`def-${cat}`}>{cat}</label>
              <select id={`def-${cat}`} value={draft[cat] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [cat]: e.target.value }))}>
                <option value="">No default (assign by hand)</option>
                {eligible(cat).map((u) => <option key={u.uid} value={u.uid}>{u.name}</option>)}
              </select>
            </div>
          ))}
        </div>
        <div className="modal-actions" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-primary" onClick={onSaveDefaults}>Save default handlers</button>
        </div>
      </section>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} labelledBy="pick-title">
        <h2 id="pick-title" style={{ fontSize: '1.2rem' }}>
          {editing?.mode === 'approve' ? `Approve ${editing.user.name}` : `Categories of ${editing?.user.name}`}
        </h2>
        <p className="muted">Choose the categories this staff member may handle. Sensitive ones are unchecked by default; staff never see who filed them.</p>
        {CATEGORIES.map((cat) => (
          <label className="ad-check" key={cat}>
            <input type="checkbox" checked={picked.includes(cat)} onChange={() => { toggle(cat); setPickError('') }} />
            <span>{cat}{isSensitive(cat) && <small className="muted"> &middot; sensitive</small>}</span>
          </label>
        ))}
        {pickError && <p className="field-error">{pickError}</p>}
        <div className="modal-actions" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-light" onClick={() => setEditing(null)}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={() => void onSavePicker()}>{editing?.mode === 'approve' ? 'Approve' : 'Save'}</button>
        </div>
      </Modal>

      <Modal open={Boolean(blocking)} onClose={() => setBlocking(null)} labelledBy="sblock-title">
        <form onSubmit={onBlock} noValidate>
          <h2 id="sblock-title" style={{ fontSize: '1.2rem' }}>Block {blocking?.name}?</h2>
          <p className="muted">They are signed out and removed from the default handlers. Their open complaints stay assigned until you move them.</p>
          <div className="field">
            <label htmlFor="sblock-reason">Reason</label>
            <textarea id="sblock-reason" maxLength={300} style={{ minHeight: 90 }} value={reason} aria-invalid={reasonError ? true : undefined}
              onChange={(e) => { setReason(e.target.value); setReasonError('') }} />
            {reasonError && <p className="field-error">{reasonError}</p>}
          </div>
          <div className="modal-actions" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-light" onClick={() => setBlocking(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Block staff</button>
          </div>
        </form>
      </Modal>

      <Confirm
        open={Boolean(rejecting)}
        title={`Reject ${rejecting?.name}?`}
        text="The registration is declined and this person cannot log in. You can still approve it later from the staff list."
        label="Reject"
        onConfirm={() => { if (rejecting) void run(() => rejectStaff(rejecting, worker), 'Registration rejected.').then(() => setRejecting(null)) }}
        onCancel={() => setRejecting(null)}
      />
    </>
  )
}