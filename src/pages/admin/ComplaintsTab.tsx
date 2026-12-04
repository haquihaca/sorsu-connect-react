import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, Trash2, X } from 'lucide-react'
import Modal from '../../components/Modal'
import Timeline from '../../components/Timeline'
import EvidenceView from '../../components/EvidenceView'
import NotesPanel from '../../components/NotesPanel'
import { RefTag, StatusBadge } from '../../components/StatusBadge'
import { useToast } from '../../context/ToastContext'
import { subscribeToInternal } from '../../services/complaints'
import { deleteComplaint, saveComplaintAdmin } from '../../services/admin'
import { getAuthMessage } from '../../utils/authErrors'
import { isClosed, isOverdue } from '../../utils/complaints'
import { fmtDate, fmtDateTime, fmtDueDate, localDate } from '../../utils/dates'
import { CATEGORIES } from '../../types'
import type { Complaint, InternalEntry, Priority, Status, UserProfile } from '../../types'
import { Confirm, downloadCsv, workerOf } from './adminUi'
import type { AdminData } from './adminUi'


function ComplaintDialog({ c, data, onClose }: { c: Complaint; data: AdminData; onClose: () => void }) {
  const toast = useToast()
  const { me, users } = data
  const worker = workerOf(me)
  const student = users.find((u) => u.uid === c.studentUid)
  const staff = users.filter((u) => u.role === 'staff')
  const hasCat = (cats: string[] | undefined) => (cats ?? []).includes(c.category)
  const matching = staff.filter((u) => u.status === 'active' && hasCat(u.categories))
  const others = staff.filter((u) => u.status === 'active' && !hasCat(u.categories))
  const current = staff.find((u) => u.uid === c.assignedTo)
  const withdrawn = c.status === 'Withdrawn'

  const [assignedTo, setAssignedTo] = useState(c.assignedTo ?? '')
  const [dueDate, setDueDate] = useState(c.dueDate || '')
  const [priority, setPriority] = useState<Priority>(c.priority)
  const [status, setStatus] = useState<Status>(c.status)
  const [response, setResponse] = useState(c.response || '')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [internal, setInternal] = useState<InternalEntry[]>([])
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => subscribeToInternal(c.id, setInternal), [c.id])

  const statusOptions: Status[] = withdrawn ? ['Withdrawn'] : ['Pending', 'Assigned', 'In Review', 'Resolved', 'Rejected']
  const askedReassign = [...internal].reverse().find((e) => e.kind === 'reassign')

  const otherGroups = new Map<string, UserProfile[]>()
  others.forEach((u) => {
    const cats = u.categories ?? []
    ;(cats.length ? cats : ['No category yet']).forEach((k) => otherGroups.set(k, [...(otherGroups.get(k) ?? []), u]))
  })
  const picked = staff.find((u) => u.uid === assignedTo)
  const mismatch = Boolean(picked) && !hasCat(picked?.categories)

  const pickStaff = (uid: string) => {
    setAssignedTo(uid)
    setError('')
    if (uid && status === 'Pending') setStatus('Assigned')
    if (!uid && status === 'Assigned') setStatus('Pending')
  }

  const onSave = async (e: FormEvent) => {
    e.preventDefault()
    const text = response.trim()
    if ((status === 'Resolved' || status === 'Rejected') && !text) {
      setError(`Please write a response before marking this complaint as ${status}.`)
      return
    }
    if ((status === 'Assigned' || status === 'In Review') && !assignedTo) {
      setError(`Choose a staff member before setting the status to ${status}.`)
      return
    }
    setBusy(true)
    try {
      await saveComplaintAdmin(c, { assignedTo, dueDate, priority, status, response: text, note }, users, worker)
      toast('Complaint updated.')
      onClose()
    } catch (err) {
      toast(getAuthMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const onDelete = async () => {
    setBusy(true)
    try {
      await deleteComplaint(c, worker)
      toast('Complaint deleted.')
      onClose()
    } catch (err) {
      toast(getAuthMessage(err), 'error')
      setBusy(false)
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
          {isOverdue(c) && <span className="badge badge-overdue">Overdue</span>}
          {' '}&nbsp;Filed {fmtDateTime(c.createdAt)}
        </p>

        <p className="muted" style={{ margin: '0 0 12px' }}>
          Filed by <strong>{student?.name ?? 'Unknown student'}</strong>
          {student?.studentNumber ? ` (${student.studentNumber})` : ''}{student?.email ? ` · ${student.email}` : ''}
        </p>

        {c.reassignRequested && (
          <div className="assign-note">
            <strong>Staff asked to reassign this complaint</strong>
            <div>{askedReassign?.text || 'No reason given.'}</div>
            <div className="muted">Choose another staff member below to handle it.</div>
          </div>
        )}

        <div className="desc-box">
          <span className="eyebrow">Complaint description</span>
          <p>{c.description}</p>
          <EvidenceView attachment={c.attachment} />
        </div>

        <div className="ad-form-grid">
          <div className="field">
            <label htmlFor="ad-staff">Assigned to</label>
            <select id="ad-staff" value={assignedTo} disabled={withdrawn} onChange={(e) => pickStaff(e.target.value)}>
              <option value="">Not assigned</option>
              {current && current.status !== 'active' && <option value={current.uid}>{`${current.name} (unavailable)`}</option>}
              {matching.length > 0 && (
                <optgroup label={c.category}>
                  {matching.map((u) => <option key={u.uid} value={u.uid}>{u.name}</option>)}
                </optgroup>
              )}
              {[...otherGroups.entries()].map(([cat, list]) => (
                <optgroup key={cat} label={cat}>
                  {list.map((u) => <option key={u.uid} value={u.uid}>{u.name}</option>)}
                </optgroup>
              ))}
            </select>
            {mismatch && <p className="field-hint">This staff member does not handle {c.category}. You can still assign it.</p>}
          </div>
          <div className="field">
            <label htmlFor="ad-due">Due date</label>
            <input id="ad-due" type="date" value={dueDate} disabled={withdrawn} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ad-priority">Priority</label>
            <select id="ad-priority" value={priority} disabled={withdrawn} onChange={(e) => setPriority(e.target.value as Priority)}>
              <option>Normal</option>
              <option>Urgent</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="ad-status">Status</label>
            <select id="ad-status" value={status} disabled={withdrawn} onChange={(e) => { setStatus(e.target.value as Status); setError('') }}>
              {statusOptions.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="ad-note">Note to staff (optional)</label>
          <input id="ad-note" type="text" maxLength={300} placeholder="Instructions for the assigned staff member" value={note} disabled={withdrawn} onChange={(e) => setNote(e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor="ad-response">Response to student</label>
          <textarea
            id="ad-response"
            maxLength={1000}
            style={{ minHeight: 100 }}
            placeholder="Write the official response to this complaint."
            value={response}
            disabled={withdrawn}
            aria-invalid={error ? true : undefined}
            onChange={(e) => { setResponse(e.target.value); setError('') }}
          />
          {error && <p className="field-error">{error}</p>}
        </div>

        <NotesPanel complaint={c} entries={internal} worker={worker} canAdd />

        <div className="detail-section">
          <h3>History</h3>
          <Timeline items={internal.filter((e) => e.kind === 'log').map((e) => ({ text: e.text, meta: `${e.by} · ${fmtDateTime(e.at)}` }))} />
        </div>

        <div className="modal-actions" style={{ marginTop: 18 }}>
          <button type="button" className="btn btn-light" onClick={() => setConfirmDelete(true)}><Trash2 className="icon" /> Delete</button>
          <div className="right">
            <button type="button" className="btn btn-light" onClick={onClose}>Close</button>
            {!withdrawn && <button type="submit" className="btn btn-primary" disabled={busy}>Save changes</button>}
          </div>
        </div>
      </form>

      <Confirm
        open={confirmDelete}
        title="Delete this complaint?"
        text={`${c.ref} and its notes and history will be removed for good. The student will no longer see it. This cannot be undone.`}
        label="Delete complaint"
        busy={busy}
        onConfirm={() => void onDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  )
}

/* ---------------- the tab ---------------- */
export default function ComplaintsTab({ data }: { data: AdminData }) {
  const { complaints, users } = data
  const [params, setParams] = useSearchParams()
  const openId = params.get('open')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [category, setCategory] = useState('all')
  const [assigned, setAssigned] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sort, setSort] = useState('newest')

  const nameOf = (uid: string | null | undefined, empty: string) => (uid ? users.find((u) => u.uid === uid)?.name ?? 'Unknown' : empty)
  const studentOf = (uid: string) => users.find((u) => u.uid === uid)
  const staff = users.filter((u) => u.role === 'staff' && (u.status === 'active' || complaints.some((c) => c.assignedTo === u.uid)))

  const q = search.trim().toLowerCase()
  const shown = complaints
    .filter((c) => {
      const s = studentOf(c.studentUid)
      if (status !== 'all' && c.status !== status) return false
      if (category !== 'all' && c.category !== category) return false
      if (assigned === 'none' && c.assignedTo) return false
      if (assigned !== 'all' && assigned !== 'none' && c.assignedTo !== assigned) return false
      const filed = localDate(c.createdAt)
      if (from && filed < from) return false
      if (to && filed > to) return false
      return !q || [c.ref, c.category, c.description, s?.name ?? '', s?.studentNumber ?? ''].some((v) => v.toLowerCase().includes(q))
    })
    .sort((a, b) => {
      if (sort === 'oldest') return a.createdAt.localeCompare(b.createdAt)
      if (sort === 'urgent') return Number(b.priority === 'Urgent') - Number(a.priority === 'Urgent') || b.createdAt.localeCompare(a.createdAt)
      if (sort === 'due') return (a.dueDate || '9999').localeCompare(b.dueDate || '9999')
      return b.createdAt.localeCompare(a.createdAt)
    })

  const detail = complaints.find((c) => c.id === openId) ?? null
  const setOpen = (id: string | null) => setParams(id ? { open: id } : {}, { replace: true })

  const exportCsv = () =>
    downloadCsv('sorsu-complaints.csv', [
      ['Reference', 'Category', 'Status', 'Priority', 'Student', 'Student number', 'Assigned to', 'Filed', 'Due', 'Last update'],
      ...shown.map((c) => [
        c.ref, c.category, c.status, c.priority,
        studentOf(c.studentUid)?.name ?? '', studentOf(c.studentUid)?.studentNumber ?? '',
        nameOf(c.assignedTo, 'Unassigned'), localDate(c.createdAt), c.dueDate || '', localDate(c.updatedAt),
      ]),
    ])

  return (
    <>
      <div className="filter-bar" role="search" aria-label="Filter complaints">
        <div className="field"><label htmlFor="c-search">Search</label>
          <input id="c-search" type="search" placeholder="Reference, student or words" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="field"><label htmlFor="c-status">Status</label>
          <select id="c-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {['Pending', 'Assigned', 'In Review', 'Resolved', 'Rejected', 'Withdrawn'].map((s) => <option key={s}>{s}</option>)}
          </select></div>
        <div className="field"><label htmlFor="c-cat">Category</label>
          <select id="c-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {CATEGORIES.map((k) => <option key={k}>{k}</option>)}
          </select></div>
        <div className="field"><label htmlFor="c-assigned">Assigned to</label>
          <select id="c-assigned" value={assigned} onChange={(e) => setAssigned(e.target.value)}>
            <option value="all">Anyone</option>
            <option value="none">Unassigned</option>
            {staff.map((u) => <option key={u.uid} value={u.uid}>{u.name}</option>)}
          </select></div>
        <div className="field"><label htmlFor="c-from">Filed from</label>
          <input id="c-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="field"><label htmlFor="c-to">Filed to</label>
          <input id="c-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <div className="field"><label htmlFor="c-sort">Sort by</label>
          <select id="c-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="urgent">Urgent first</option>
            <option value="due">Due date</option>
          </select></div>
      </div>

      <div className="ad-toolbar">
        <p className="muted" aria-live="polite" style={{ margin: 0 }}>{shown.length} complaint(s)</p>
        <button type="button" className="btn btn-light btn-sm" onClick={exportCsv} disabled={shown.length === 0}><Download className="icon" /> Export CSV</button>
      </div>

      <ul className="stack">
        {shown.length === 0 && <li className="empty">No complaints match these filters.</li>}
        {shown.map((c) => (
          <li className="item" key={c.id}>
            <div className="row-item">
              <div>
                <div className="item-head">
                  <h3>{c.category}</h3>
                  <StatusBadge status={c.status} />
                  {c.priority === 'Urgent' && <span className="badge badge-urgent">Urgent</span>}
                  {isOverdue(c) && <span className="badge badge-overdue">Overdue</span>}
                  {c.reassignRequested && <span className="badge badge-new">Reassign requested</span>}
                </div>
                <p className="item-meta">
                  <RefTag value={c.ref} /> &middot; {nameOf(c.studentUid, 'Unknown')} &middot; Filed {fmtDate(c.createdAt)}
                  {' '}&middot; {c.assignedTo ? `Assigned to ${nameOf(c.assignedTo, '')}` : 'Unassigned'}
                  {c.dueDate && !isClosed(c.status) ? <> &middot; Due {fmtDueDate(c.dueDate)}</> : null}
                </p>
                <p className="item-body clamp">{c.description}</p>
              </div>
              <button type="button" className="btn btn-light btn-sm" onClick={() => setOpen(c.id)}>Open</button>
            </div>
          </li>
        ))}
      </ul>

      <Modal open={Boolean(detail)} onClose={() => setOpen(null)} labelledBy="detail-title" wide>
        {detail && <ComplaintDialog key={detail.id} c={detail} data={data} onClose={() => setOpen(null)} />}
      </Modal>
    </>
  )
}