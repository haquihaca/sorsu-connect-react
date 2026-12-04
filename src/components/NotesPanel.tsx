import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { addNote, deleteNote, editNote } from '../services/complaints'
import type { NoteEntry, Worker } from '../services/complaints'
import { getAuthMessage } from '../utils/authErrors'
import { fmtDateTime } from '../utils/dates'
import type { Complaint, InternalEntry } from '../types'

interface Props {
  complaint: Complaint
  entries: InternalEntry[]
  worker: Worker
  canAdd: boolean 
}

export default function NotesPanel({ complaint: c, entries, worker, canAdd }: Props) {
  const toast = useToast()
  const notes = entries.filter((e) => e.kind === 'note') as NoteEntry[]
  const [text, setText] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const mine = (n: NoteEntry) => canAdd && (worker.role === 'admin' || n.byUid === worker.uid)

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn()
      return true
    } catch (err) {
      toast(getAuthMessage(err), 'error')
      return false
    }
  }

  const onAdd = async () => {
    if (!text.trim()) return
    if (await run(() => addNote(c, text, worker))) setText('')
  }

  const onSaveEdit = async (n: NoteEntry) => {
    if (!draft.trim()) {
      toast('A note cannot be empty.', 'error')
      return
    }
    if (await run(() => editNote(c, n.id, draft))) setEditingId(null)
  }

  const onDelete = async (n: NoteEntry) => {
    if (await run(() => deleteNote(c, n.id))) {
      setDeletingId(null)
      toast('Note deleted.')
    }
  }


  return (
    <div className="detail-section">
      <h3>Internal notes (students cannot see these)</h3>
      <ul className="notes-list">
        {notes.length === 0 && <li className="muted" style={{ background: 'none', border: 0, padding: 0 }}>No notes yet.</li>}
        {notes.map((n) => (
          <li key={n.id}>
            {editingId === n.id ? (
              <>
                <textarea
                  aria-label="Edit note"
                  maxLength={500}
                  style={{ minHeight: 70, width: '100%' }}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <div className="ad-actions" style={{ marginTop: 8 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => void onSaveEdit(n)}>Save</button>
                  <button type="button" className="btn btn-light btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                </div>
              </>
            ) : (
              <>
                {n.text}
                <small>
                  {n.by} &middot; {fmtDateTime(n.at)}{n.editedAt ? ` · edited ${fmtDateTime(n.editedAt)}` : ''}
                </small>
                {mine(n) && deletingId !== n.id && (
                  <div className="ad-actions" style={{ marginTop: 6 }}>
                    <button type="button" className="btn btn-light btn-sm" onClick={() => { setEditingId(n.id); setDraft(n.text); setDeletingId(null) }}>
                      <Pencil className="icon" /> Edit
                    </button>
                    <button type="button" className="btn btn-light btn-sm" onClick={() => { setDeletingId(n.id); setEditingId(null) }}>
                      <Trash2 className="icon" /> Delete
                    </button>
                  </div>
                )}
                {mine(n) && deletingId === n.id && (
                  <div className="ad-actions" style={{ marginTop: 6, alignItems: 'center' }}>
                    <span>Delete this note?</span>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void onDelete(n)}>Yes, delete</button>
                    <button type="button" className="btn btn-light btn-sm" onClick={() => setDeletingId(null)}>Keep</button>
                  </div>
                )}
              </>
            )}
          </li>
        ))}
      </ul>

      {canAdd && (
        <div className="note-row">
          <input
            type="text"
            maxLength={500}
            placeholder="Write a note for staff and administrators"
            aria-label="New internal note"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void onAdd() } }}
          />
          <button type="button" className="btn btn-light btn-sm" onClick={() => void onAdd()}>Add note</button>
        </div>
      )}
    </div>
  )
}