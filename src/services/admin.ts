import { deleteApp, initializeApp } from 'firebase/app'
import { createUserWithEmailAndPassword, getAuth, signOut } from 'firebase/auth'
import {
  addDoc, collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { activityData } from './activity'
import { noticeData } from './notices'
import type { Worker } from './complaints'
import { nowIso, fmtDueDate } from '../utils/dates'
import { isClosed } from '../utils/complaints'
import type { ActivityEntry, Complaint, Priority, Status, UserProfile } from '../types'

type Batch = ReturnType<typeof writeBatch>
const logActivity = (batch: Batch, by: Worker, action: string, target: string) =>
  batch.set(doc(collection(db, 'activity')), activityData(by, action, target))

export function subscribeToAllComplaints(cb: (list: Complaint[]) => void) {
  return onSnapshot(
    query(collection(db, 'complaints'), orderBy('createdAt', 'desc')),
    (snap) => cb(snap.docs.map((d) => ({ timeline: [], ...(d.data() as object), id: d.id }) as unknown as Complaint)),
    (err) => console.error(err),
  )
}

export function subscribeToUsers(cb: (list: UserProfile[]) => void) {
  return onSnapshot(
    collection(db, 'users'),
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as object), uid: d.id }) as UserProfile)),
    (err) => console.error(err),
  )
}

export function subscribeToActivity(cb: (list: ActivityEntry[]) => void) {
  return onSnapshot(
    query(collection(db, 'activity'), orderBy('at', 'desc'), limit(300)),
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as ActivityEntry)),
    (err) => console.error(err),
  )
}

export function subscribeToDefaults(cb: (map: Record<string, string>) => void) {
  return onSnapshot(
    doc(db, 'settings', 'defaults'),
    (snap) => cb((snap.data()?.defaultStaff ?? {}) as Record<string, string>),
    (err) => console.error(err),
  )
}

export interface AdminEdit {
  assignedTo: string 
  dueDate: string
  priority: Priority
  status: Status
  response: string
  note: string
}

export async function saveComplaintAdmin(c: Complaint, edit: AdminEdit, users: UserProfile[], by: Worker) {
  const at = nowIso()
  const response = edit.response.trim()
  const note = edit.note.trim()
  const newStaff = edit.assignedTo || null
  const assignChanged = newStaff !== (c.assignedTo || null)
  const dueChanged = edit.dueDate !== (c.dueDate || '')
  const priorityChanged = edit.priority !== c.priority
  const statusChanged = edit.status !== c.status
  const responseChanged = response !== (c.response || '')
  if (!assignChanged && !dueChanged && !priorityChanged && !statusChanged && !responseChanged && !note) return

  const nameOf = (uid: string | null | undefined) => users.find((u) => u.uid === uid)?.name ?? 'a staff member'
  const reopened = statusChanged && isClosed(c.status) && !isClosed(edit.status)

  const publicEntries: { at: string; role: string; text: string }[] = []
  if (assignChanged) publicEntries.push({ at, role: by.role, text: newStaff ? 'Assigned for handling.' : 'Waiting for a new assignment.' })
  if (statusChanged) publicEntries.push({ at, role: by.role, text: reopened ? 'Complaint reopened.' : `Status changed to ${edit.status}.` })
  if (responseChanged && response) publicEntries.push({ at, role: by.role, text: 'A response was posted.' })

  const patch: Record<string, unknown> = {
    status: edit.status,
    response,
    assignedTo: newStaff,
    dueDate: edit.dueDate,
    priority: edit.priority,
    updatedAt: at,
    timeline: [...c.timeline, ...publicEntries],
  }
  if (assignChanged) {
    patch.reassignRequested = false
    patch.staffOpenedAt = null
  }
  if (statusChanged || responseChanged) patch.lastResponseAt = at

  const batch = writeBatch(db)
  batch.update(doc(db, 'complaints', c.id), patch)

  const internal = collection(db, 'complaints', c.id, 'internal')
  const log = (text: string) => batch.set(doc(internal), { kind: 'log', at, by: by.name, role: by.role, text })
  if (assignChanged) log(newStaff ? `Assigned to ${nameOf(newStaff)}.` : 'Assignment removed.')
  if (dueChanged) log(edit.dueDate ? `Due date set to ${fmtDueDate(edit.dueDate)}.` : 'Due date cleared.')
  if (priorityChanged) log(`Priority changed to ${edit.priority}.`)
  if (statusChanged) log(`${reopened ? 'Complaint reopened. ' : ''}Status changed from ${c.status} to ${edit.status}.`)
  if (responseChanged && response) log('A response was posted.')
  if (assignChanged || dueChanged || priorityChanged || note) {
    batch.set(doc(internal), { kind: 'assign', at, by: by.name, role: by.role, text: note })
  }

  const notice = (data: Parameters<typeof noticeData>[0]) => batch.set(doc(collection(db, 'notices')), noticeData(data))
  if (assignChanged && newStaff) notice({ toRole: 'staff', toUid: newStaff, complaintId: c.id, text: `Complaint ${c.ref} was assigned to you.` })
  else if (newStaff && (dueChanged || priorityChanged || note)) notice({ toRole: 'staff', toUid: newStaff, complaintId: c.id, text: `The administrator updated the instructions on ${c.ref}.` })
  if (assignChanged && c.assignedTo) notice({ toRole: 'staff', toUid: c.assignedTo, text: `Complaint ${c.ref} was reassigned to another staff member.` })
  if (statusChanged || (responseChanged && response)) {
    notice({
      toRole: 'student',
      toUid: c.studentUid,
      complaintId: c.id,
      text: statusChanged
        ? `Your complaint ${c.ref} is now ${edit.status}.${response ? ' A response was posted.' : ''}`
        : `A new response was posted on your complaint ${c.ref}.`,
    })
  }
  logActivity(batch, by, assignChanged ? 'Assigned complaint' : statusChanged ? `Status ${edit.status}` : 'Updated complaint', c.ref)
  await batch.commit()
}

export async function deleteComplaint(c: Complaint, by: Worker) {
  const internal = await getDocs(collection(db, 'complaints', c.id, 'internal'))
  const refs = [
    ...internal.docs.map((d) => d.ref),
    doc(db, 'complaints', c.id, 'identity', 'info'),
    doc(db, 'complaints', c.id), // last
  ]
  for (let i = 0; i < refs.length; i += 10) {
    const batch = writeBatch(db)
    refs.slice(i, i + 10).forEach((r) => batch.delete(r))
    await batch.commit()
  }
  await addDoc(collection(db, 'activity'), activityData(by, 'Deleted complaint', c.ref))
}

async function clearDefaultFor(uid: string, keep: string[] = []) {
  try {
    const ref = doc(db, 'settings', 'defaults')
    const map = { ...((await getDoc(ref)).data()?.defaultStaff ?? {}) } as Record<string, string>
    let changed = false
    Object.keys(map).forEach((cat) => {
      if (map[cat] === uid && !keep.includes(cat)) {
        delete map[cat]
        changed = true
      }
    })
    if (changed) await updateDoc(ref, { defaultStaff: map })
  } catch (err) {
    console.error(err)
  }
}

export async function approveStaff(staff: UserProfile, categories: string[], by: Worker) {
  const batch = writeBatch(db)
  batch.update(doc(db, 'users', staff.uid), { status: 'active', categories })
  batch.set(
    doc(collection(db, 'notices')),
    noticeData({ toRole: 'staff', toUid: staff.uid, text: `Your staff account was approved. You handle: ${categories.join(', ')}.` }),
  )
  logActivity(batch, by, 'Approved staff', staff.name)
  await batch.commit()
}

export async function rejectStaff(staff: UserProfile, by: Worker) {
  const batch = writeBatch(db)
  batch.update(doc(db, 'users', staff.uid), { status: 'rejected' })
  logActivity(batch, by, 'Rejected staff', staff.name)
  await batch.commit()
}

export async function updateStaffCategories(staff: UserProfile, categories: string[], by: Worker) {
  const batch = writeBatch(db)
  batch.update(doc(db, 'users', staff.uid), { categories })
  batch.set(
    doc(collection(db, 'notices')),
    noticeData({ toRole: 'staff', toUid: staff.uid, text: `Your categories were updated: ${categories.join(', ')}.` }),
  )
  logActivity(batch, by, 'Changed staff categories', staff.name)
  await batch.commit()
  await clearDefaultFor(staff.uid, categories)
}

export async function setUserStatus(u: UserProfile, status: 'active' | 'blocked' | 'removed', by: Worker, reason = '') {
  const batch = writeBatch(db)
  batch.update(doc(db, 'users', u.uid), { status, blockedReason: status === 'blocked' ? reason : '' })
  const label = status === 'active' ? (u.status === 'blocked' ? 'Unblocked' : 'Reactivated') : status === 'blocked' ? 'Blocked' : 'Removed'
  logActivity(batch, by, `${label} ${u.role}`, u.name)
  await batch.commit()
  if (u.role === 'staff' && status !== 'active') await clearDefaultFor(u.uid)
}

export async function saveDefaults(map: Record<string, string>, by: Worker) {
  const batch = writeBatch(db)
  batch.update(doc(db, 'settings', 'defaults'), { defaultStaff: map })
  logActivity(batch, by, 'Changed default handlers', 'Settings')
  await batch.commit()
}


export async function createAdmin(input: { name: string; email: string; password: string }, by: Worker) {
  const app = initializeApp(auth.app.options, `create-admin-${Date.now()}`)
  try {
    const second = getAuth(app)
    const cred = await createUserWithEmailAndPassword(second, input.email.trim(), input.password)
    await setDoc(doc(db, 'users', cred.user.uid), {
      role: 'admin',
      status: 'active',
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      createdAt: nowIso(),
    })
    await signOut(second)
    await addDoc(collection(db, 'activity'), activityData(by, 'Added administrator', input.name.trim()))
  } finally {
    await deleteApp(app)
  }
}