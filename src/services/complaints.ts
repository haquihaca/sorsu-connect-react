import { db } from './firebase'
import { activityData } from './activity'
import { noticeData } from './notices'
import { nowIso } from '../utils/dates'
import { isClosed, makeRef } from '../utils/complaints'
import type { Attachment, Category, Complaint, Identity, InternalEntry, Status, TimelineEntry, UserProfile } from '../types'
import { addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, updateDoc, where, writeBatch } from 'firebase/firestore'

const fromDoc = (d: { id: string; data: () => unknown }) => ({ ...(d.data() as object), id: d.id }) as Complaint

export function subscribeToMyComplaints(uid: string, callback: (list: Complaint[]) => void) {
  return onSnapshot(
    query(collection(db, 'complaints'), where('studentUid', '==', uid)),
    (snap) => {
      const list = snap.docs.map(fromDoc)
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      callback(list)
    },
    (err) => console.error(err),
  )
}

export async function fileComplaint(student: UserProfile, category: Category, description: string, attachment: Attachment | null = null) {
  const settings = await getDoc(doc(db, 'settings', 'defaults'))
  const handler = (settings.data()?.defaultStaff?.[category] as string | undefined) || null

  const at = nowIso()
  const ref = makeRef()
  const complaintDoc = doc(collection(db, 'complaints'))
  const id = complaintDoc.id

  const timeline: TimelineEntry[] = [{ at, role: 'student', text: 'Complaint filed.' }]
  if (handler) timeline.push({ at, role: 'system', text: 'Assigned to a staff member for review.' })

  const batch = writeBatch(db)
  batch.set(complaintDoc, {
    ref,
    studentUid: student.uid,
    category,
    description: description.trim(),
    status: handler ? 'Assigned' : 'Pending',
    priority: 'Normal',
    assignedTo: handler,
    dueDate: '',
    response: '',
    attachment,
    reassignRequested: false,
    createdAt: at,
    updatedAt: at,
    lastResponseAt: null,
    studentSeenAt: null,
    staffOpenedAt: null,
    timeline,
  })
  batch.set(doc(db, 'complaints', id, 'identity', 'info'), {
    studentName: student.name,
    studentNumber: student.studentNumber ?? '',
  })
  
  batch.set(doc(collection(db, 'complaints', id, 'internal')), { kind: 'log', at, by: 'Student', role: 'student', text: 'Complaint filed.' })
  if (handler) {
    batch.set(doc(collection(db, 'complaints', id, 'internal')), {
      kind: 'log', at, by: 'System', role: 'system',
      text: 'Sent automatically to the default handler of this category.',
    })
    batch.set(
      doc(collection(db, 'notices')),
      noticeData({
        toRole: 'staff', toUid: handler, complaintId: id,
        text: `Complaint ${ref} (${category}) was assigned to you. Note: Sent automatically to the default handler of this category.`,
      }),
    )
  }
  batch.set(doc(collection(db, 'notices')), noticeData({ toRole: 'admin', complaintId: id, text: `New complaint ${ref} (${category}) was filed.` }))
  batch.set(
    doc(collection(db, 'activity')),
    activityData({ uid: student.uid, name: student.name, role: 'student' }, 'Filed complaint', `${ref} (${category})`),
  )
  await batch.commit()
  return { id, ref }
}

export const markSeenByStudent = (id: string) => updateDoc(doc(db, 'complaints', id), { studentSeenAt: nowIso() })

export async function withdrawComplaint(c: Complaint, student: UserProfile) {
  const at = nowIso()
  const batch = writeBatch(db)
  batch.update(doc(db, 'complaints', c.id), {
    status: 'Withdrawn',
    updatedAt: at,
    timeline: [...c.timeline, { at, role: 'student', text: 'Withdrawn by the student.' }],
  })
  batch.set(doc(collection(db, 'complaints', c.id, 'internal')), { kind: 'log', at, by: 'Student', role: 'student', text: 'Withdrawn by the student.' })
  batch.set(doc(collection(db, 'notices')), noticeData({ toRole: 'admin', complaintId: c.id, text: `${c.ref} was withdrawn by the student.` }))
  if (c.assignedTo) {
    batch.set(doc(collection(db, 'notices')), noticeData({ toRole: 'staff', toUid: c.assignedTo, complaintId: c.id, text: `${c.ref} was withdrawn by the student.` }))
  }
  batch.set(doc(collection(db, 'activity')), activityData({ uid: student.uid, name: student.name, role: 'student' }, 'Withdrew complaint', c.ref))
  await batch.commit()
}

export interface Worker {
  uid: string
  name: string
  role: 'staff' | 'admin'
}

export function subscribeToInternal(complaintId: string, callback: (list: InternalEntry[]) => void) {
  return onSnapshot(
    query(collection(db, 'complaints', complaintId, 'internal'), orderBy('at')),
    (snap) => callback(snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as InternalEntry)),
    (err) => console.error(err),
  )
}

export async function getIdentity(complaintId: string) {
  const snap = await getDoc(doc(db, 'complaints', complaintId, 'identity', 'info'))
  return snap.exists() ? (snap.data() as Identity) : null
}

export async function changeStatus(c: Complaint, input: { status: Status; response: string }, by: Worker) {
  const response = input.response.trim()
  const statusChanged = c.status !== input.status
  const responseChanged = (c.response || '') !== response
  if (!statusChanged && !responseChanged) return

  const at = nowIso()
  const reopened = statusChanged && isClosed(c.status) && !isClosed(input.status)
  const publicEntries: TimelineEntry[] = []
  if (statusChanged) {
    publicEntries.push({ at, role: by.role, text: reopened ? 'Complaint reopened.' : `Status changed to ${input.status}.` })
  }
  if (responseChanged && response) publicEntries.push({ at, role: by.role, text: 'A response was posted.' })

  const batch = writeBatch(db)
  batch.update(doc(db, 'complaints', c.id), {
    status: input.status,
    response,
    lastResponseAt: at,
    updatedAt: at,
    timeline: [...c.timeline, ...publicEntries],
  })
  const internal = collection(db, 'complaints', c.id, 'internal')
  const log = (text: string) => batch.set(doc(internal), { kind: 'log', at, by: by.name, role: by.role, text })
  if (statusChanged) log(`${reopened ? 'Complaint reopened. ' : ''}Status changed from ${c.status} to ${input.status}.`)
  if (responseChanged && response) log('A response was posted.')

  if (statusChanged || response) {
    batch.set(
      doc(collection(db, 'notices')),
      noticeData({
        toRole: 'student',
        toUid: c.studentUid,
        complaintId: c.id,
        text: statusChanged
          ? `Your complaint ${c.ref} is now ${input.status}.${response ? ' A response was posted.' : ''}`
          : `A new response was posted on your complaint ${c.ref}.`,
      }),
    )
  }
  if (by.role === 'staff') {
    batch.set(
      doc(collection(db, 'notices')),
      noticeData({ toRole: 'admin', complaintId: c.id, text: `${by.name} updated ${c.ref}${statusChanged ? ` to ${input.status}` : ''}.` }),
    )
  }
  batch.set(doc(collection(db, 'activity')), activityData(by, statusChanged ? `Status ${input.status}` : 'Responded', c.ref))
  await batch.commit()
}

export async function addNote(c: Complaint, text: string, by: Worker) {
  const clean = text.trim()
  if (!clean) return
  const batch = writeBatch(db)
    batch.set(doc(collection(db, 'complaints', c.id, 'internal')), { kind: 'note', at: nowIso(), by: by.name, byUid: by.uid, role: by.role, text: clean })
  if (by.role === 'admin' && c.assignedTo) {
    batch.set(doc(collection(db, 'notices')), noticeData({ toRole: 'staff', toUid: c.assignedTo, complaintId: c.id, text: `An administrator left a note on ${c.ref}.` }))
  }
  await batch.commit()
}


export function subscribeToAssigned(staffUid: string, callback: (list: Complaint[]) => void) {
  return onSnapshot(
    query(collection(db, 'complaints'), where('assignedTo', '==', staffUid)),
    (snap) => {
      const list = snap.docs.map(fromDoc)
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      callback(list)
    },
    (err) => console.error(err),
  )
}

export const markOpenedByStaff = (c: Complaint) =>
  c.staffOpenedAt ? Promise.resolve() : updateDoc(doc(db, 'complaints', c.id), { staffOpenedAt: nowIso() })

export async function requestReassign(c: Complaint, reason: string, by: Worker) {
  const text = reason.trim()
  const at = nowIso()
  const batch = writeBatch(db)
  batch.update(doc(db, 'complaints', c.id), { reassignRequested: true, updatedAt: at })
  const internal = collection(db, 'complaints', c.id, 'internal')
  batch.set(doc(internal), { kind: 'reassign', at, by: by.name, role: by.role, text })
  batch.set(doc(internal), { kind: 'log', at, by: by.name, role: by.role, text: `Reassignment requested by ${by.name}: ${text}` })
  batch.set(doc(collection(db, 'notices')), noticeData({ toRole: 'admin', complaintId: c.id, text: `${by.name} asked to reassign ${c.ref}: ${text}` }))
  batch.set(doc(collection(db, 'activity')), activityData(by, 'Requested reassignment', c.ref))
  await batch.commit()
}


export async function returnOpenComplaints(staff: UserProfile, list: Complaint[]) {
  const open = list.filter((c) => !isClosed(c.status))
  const at = nowIso()

  for (let i = 0; i < open.length; i += 8) {
    const batch = writeBatch(db)
    open.slice(i, i + 8).forEach((c) => {
      batch.update(doc(db, 'complaints', c.id), {
        assignedTo: null,
        dueDate: '',
        status: 'Pending',
        reassignRequested: false,
        updatedAt: at,
        timeline: [...c.timeline, { at, role: 'system', text: 'Waiting for a new assignment.' }],
      })
      batch.set(doc(collection(db, 'complaints', c.id, 'internal')), {
        kind: 'log', at, by: 'System', role: 'system',
        text: 'The assigned staff member is no longer available. Waiting for a new assignment.',
      })
    })
    await batch.commit()
  }

  await addDoc(
    collection(db, 'notices'),
    noticeData({
      toRole: 'admin',
      text: `${staff.name} (${staff.employeeId}) deactivated their staff account.${open.length ? ` ${open.length} complaint(s) need a new assignment.` : ''}`,
    }),
  )

  try {
    const ref = doc(db, 'settings', 'defaults')
    const snap = await getDoc(ref)
    const map = { ...(snap.data()?.defaultStaff ?? {}) } as Record<string, string>
    let changed = false
    Object.keys(map).forEach((cat) => {
      if (map[cat] === staff.uid) {
        delete map[cat]
        changed = true
      }
    })
    if (changed) await updateDoc(ref, { defaultStaff: map })
  } catch (err) {
    console.error(err)
  }
}

export type NoteEntry = InternalEntry & { byUid?: string; editedAt?: string }

export async function editNote(c: Complaint, noteId: string, text: string) {
  const clean = text.trim()
  if (!clean) return
  await updateDoc(doc(db, 'complaints', c.id, 'internal', noteId), { text: clean, editedAt: nowIso() })
}

export const deleteNote = (c: Complaint, noteId: string) =>
  deleteDoc(doc(db, 'complaints', c.id, 'internal', noteId))