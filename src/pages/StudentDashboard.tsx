import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { FilePlus, GraduationCap, Lightbulb, Reply, Undo2, X } from 'lucide-react'
import DashboardHeader from '../components/DashboardHeader'
import NoticeBell from '../components/NoticeBell'
import AccountDialog from '../components/AccountDialog'
import ConfirmDialog from '../components/ConfirmDialog'
import Modal from '../components/Modal'
import Tracker from '../components/Tracker'
import Timeline from '../components/Timeline'
import EvidenceField from '../components/EvidenceField'
import EvidenceView from '../components/EvidenceView'
import { RefTag, StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { fileComplaint, markSeenByStudent, subscribeToMyComplaints, withdrawComplaint } from '../services/complaints'
import { uploadEvidence } from '../services/evidence'
import type { EvidenceFile } from '../services/evidence'
import { getAuthMessage } from '../utils/authErrors'
import { fmtDateTime } from '../utils/dates'
import { roleLabel } from '../utils/labels'
import { CATEGORIES, HINTS } from '../types'
import type { Category, Complaint } from '../types'

const MAX = 2000
const MIN = 10
const DEFAULT_HINT = 'Choose the category that fits best.'

const hasNewResponse = (c: Complaint) => Boolean(c.lastResponseAt) && (!c.studentSeenAt || c.lastResponseAt! > c.studentSeenAt)
const canWithdraw = (c: Complaint) => c.status === 'Pending' || c.status === 'Assigned'

export default function StudentDashboard() {
  const { profile } = useAuth()
  const toast = useToast()
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [category, setCategory] = useState<Category | ''>('')
  const [description, setDescription] = useState('')
  const [catError, setCatError] = useState('')
  const [descError, setDescError] = useState('')
  const [busy, setBusy] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [withdrawing, setWithdrawing] = useState<Complaint | null>(null)
  const [accountOpen, setAccountOpen] = useState(false)
  const [evidence, setEvidence] = useState<EvidenceFile | null>(null)
  const [evidenceKey, setEvidenceKey] = useState(0)

  const uid = profile?.uid
  useEffect(() => (uid ? subscribeToMyComplaints(uid, setComplaints) : undefined), [uid])

  const detail = complaints.find((c) => c.id === detailId) ?? null

  useEffect(() => {
    if (detail && hasNewResponse(detail)) void markSeenByStudent(detail.id).catch(console.error)
  }, [detail])

  if (!profile) return null

  const count = (...s: string[]) => complaints.filter((c) => s.includes(c.status)).length

  const validateCategory = (value: string) => {
    const message = value ? '' : 'Please select a complaint category.'
    setCatError(message)
    return !message
  }
  const validateDescription = (value: string) => {
    const text = value.trim()
    const message = !text ? 'Please describe your complaint.' : text.length < MIN ? `Please add more detail (at least ${MIN} characters).` : ''
    setDescError(message)
    return !message
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const catOk = validateCategory(category)
    const descOk = validateDescription(description)
    if (!catOk || !descOk) {
      document.getElementById(catOk ? 'description' : 'category')?.focus()
      toast(!catOk ? 'Please select a complaint category.' : 'Please complete the description.', 'error')
      return
    }
    setBusy(true)
    try {
      const attachment = evidence ? await uploadEvidence(evidence) : null
      const { ref } = await fileComplaint(profile, category as Category, description, attachment)
      setCategory('')
      setDescription('')
      setEvidence(null)
      setEvidenceKey((k) => k + 1)
      toast(`Complaint submitted. Your reference number is ${ref}.`)
    } catch (err) {
      toast(getAuthMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const doWithdraw = async () => {
    const c = withdrawing
    setWithdrawing(null)
    if (!c) return
    try {
      await withdrawComplaint(c, profile)
      toast('Complaint withdrawn.')
      setDetailId(null)
    } catch (err) {
      toast(getAuthMessage(err), 'error')
    }
  }

  return (
    <>
      <DashboardHeader
        icon={<GraduationCap className="icon" />}
        title="Student Dashboard"
        sub="File a complaint and follow its progress"
        name={profile.name}
        roleName="Student"
        onAccount={() => setAccountOpen(true)}
        bell={<NoticeBell role="student" uid={profile.uid} onSelect={(n) => n.complaintId && setDetailId(n.complaintId)} />}
      />

      <main id="main" className="dash-main">
        <div className="container">
          <section className="stat-grid" aria-label="Complaint summary">
            <div className="stat"><div><span className="stat-label">My complaints</span><span className="stat-value">{complaints.length}</span></div></div>
            <div className="stat"><div><span className="stat-label">Pending</span><span className="stat-value">{count('Pending', 'Assigned')}</span></div></div>
            <div className="stat"><div><span className="stat-label">In review</span><span className="stat-value">{count('In Review')}</span></div></div>
            <div className="stat"><div><span className="stat-label">Resolved</span><span className="stat-value">{count('Resolved')}</span></div></div>
          </section>

          <div className="dash-layout">
            <div className="dash-side">
              <aside className="tips" aria-labelledby="tips-title">
                <h2 id="tips-title"><Lightbulb className="icon" /> Tips for a good complaint</h2>
                <ul>
                  <li>Say what happened, when, and where.</li>
                  <li>Add a photo or short video if you have one.</li>
                  <li>Do not include passwords or other private details.</li>
                </ul>
              </aside>

              <section className="card" aria-labelledby="form-title">
                <h2 className="card-title" id="form-title"><FilePlus className="icon" /> Submit a complaint</h2>
                <p className="muted">Student number: {profile.studentNumber}</p>

                <form onSubmit={onSubmit} noValidate>
                  <div className="field">
                    <label htmlFor="category">Complaint Category</label>
                    <select
                      id="category"
                      value={category}
                      aria-invalid={catError ? true : undefined}
                      onChange={(e) => { setCategory(e.target.value as Category | ''); validateCategory(e.target.value) }}
                    >
                      <option value="">Select a category</option>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <p className="field-hint">{category ? HINTS[category] : DEFAULT_HINT}</p>
                    {catError && <p className="field-error">{catError}</p>}
                  </div>

                  <div className="field">
                    <label htmlFor="description">Description</label>
                    <textarea
                      id="description"
                      maxLength={MAX}
                      placeholder="Describe what happened, when, and where."
                      value={description}
                      aria-invalid={descError ? true : undefined}
                      onChange={(e) => { setDescription(e.target.value); if (descError) validateDescription(e.target.value) }}
                    />
                    <p className={`counter${description.length >= MAX - 100 ? ' is-near' : ''}`}>{description.length}/{MAX} characters</p>
                    {descError && <p className="field-error">{descError}</p>}
                  </div>

                  <EvidenceField key={evidenceKey} onChange={setEvidence} />

                  <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                    {busy ? 'Submitting...' : 'Submit complaint'}
                  </button>
                </form>
              </section>
            </div>

            <section aria-labelledby="list-title">
              <div className="list-head"><h2 id="list-title">My complaints</h2></div>
              <ul className="stack" aria-live="polite">
                {complaints.length === 0 && (
                  <li className="empty">You have not filed any complaints yet. Use the form to submit your first one.</li>
                )}
                {complaints.map((c) => (
                  <li className="item" key={c.id}>
                    <div className="item-top">
                      <div className="item-head">
                        <h3>{c.category}</h3>
                        <StatusBadge status={c.status} />
                        {hasNewResponse(c) && <span className="badge badge-new">New response</span>}
                      </div>
                      <RefTag value={c.ref} />
                    </div>
                    <p className="item-meta">Filed {fmtDateTime(c.createdAt)}</p>
                    <p className="item-body clamp">{c.description}</p>
                    <Tracker status={c.status} />
                    <div className="item-actions">
                      <button type="button" className="btn btn-light btn-sm" onClick={() => setDetailId(c.id)}>View details</button>
                      {canWithdraw(c) && (
                        <button type="button" className="btn btn-light btn-sm" onClick={() => setWithdrawing(c)}>Withdraw</button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </main>

      {/* ===== Complaint details ===== */}
      <Modal open={Boolean(detail)} onClose={() => setDetailId(null)} labelledBy="detail-title" wide>
        {detail && (
          <>
            <div className="modal-head">
              <h2 id="detail-title">{detail.category}</h2>
              <button type="button" className="icon-btn" aria-label="Close dialog" onClick={() => setDetailId(null)}><X className="icon" /></button>
            </div>
            <p className="modal-sub">
              <RefTag value={detail.ref} /> &nbsp;<StatusBadge status={detail.status} /> &nbsp;Filed {fmtDateTime(detail.createdAt)}
            </p>
            <Tracker status={detail.status} />
            <div className="desc-box detail-section">
              <span className="eyebrow">Your complaint</span>
              <p>{detail.description}</p>
              <EvidenceView attachment={detail.attachment} />
            </div>
            <div className="response-box">
              <span className="eyebrow"><Reply className="icon" /> Response</span>
              <p>{detail.response || 'No response yet.'}</p>
            </div>
            <div className="detail-section">
              <h3>History</h3>
              <Timeline
                items={detail.timeline.map((t) => ({
                  text: t.text,
                  meta: `${t.role === 'student' ? 'You' : roleLabel(t.role)} · ${fmtDateTime(t.at)}`,
                }))}
              />
            </div>
            <div className="modal-actions" style={{ marginTop: 18 }}>
              {canWithdraw(detail) ? (
                <button type="button" className="btn btn-danger" onClick={() => setWithdrawing(detail)}>
                  <Undo2 className="icon" /> Withdraw complaint
                </button>
              ) : <span />}
              <div className="right"><button type="button" className="btn btn-light" onClick={() => setDetailId(null)}>Close</button></div>
            </div>
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(withdrawing)}
        title="Withdraw this complaint?"
        message={`Complaint ${withdrawing?.ref ?? ''} will be marked as Withdrawn and staff will stop working on it. The record stays in the system.`}
        confirmText="Yes, withdraw"
        cancelText="Keep it"
        danger
        onConfirm={() => void doWithdraw()}
        onCancel={() => setWithdrawing(null)}
      />

      <AccountDialog
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        profile={profile}
        deactivateText="Your complaints stay on record for the school. You will be signed out, and only the Office of Student Affairs can reactivate the account."
      />
    </>
  )
}