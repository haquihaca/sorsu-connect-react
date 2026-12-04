import { addDoc, arrayUnion, collection, doc, onSnapshot, query, updateDoc, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { nowIso } from '../utils/dates'
import type { Notice, Role } from '../types'

export interface NoticeInput {
  toRole: Role
  toUid?: string | null 
  text: string
  complaintId?: string
}

export const noticeData = (n: NoticeInput) => ({
  toRole: n.toRole,
  toUid: n.toUid ?? null,
  text: n.text,
  complaintId: n.complaintId ?? '',
  at: nowIso(),
  readBy: [] as string[],
})

export const addNotice = (n: NoticeInput) =>
  addDoc(collection(db, 'notices'), noticeData(n)).then(
    () => undefined,
    (err) => console.error(err),
  )


export function subscribeToNotices(role: Role, uid: string, callback: (list: Notice[]) => void) {
  const q =
    role === 'admin'
      ? query(collection(db, 'notices'), where('toRole', '==', 'admin'))
      : query(collection(db, 'notices'), where('toUid', '==', uid))
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Notice)
      list.sort((a, b) => b.at.localeCompare(a.at))
      callback(list.slice(0, 50))
    },
    (err) => console.error(err),
  )
}

export const markNoticeRead = (id: string, uid: string) =>
  updateDoc(doc(db, 'notices', id), { readBy: arrayUnion(uid) })

export async function markAllRead(list: Notice[], uid: string) {
  const unread = list.filter((n) => !n.readBy.includes(uid))
  if (!unread.length) return
  const batch = writeBatch(db)
  unread.forEach((n) => batch.update(doc(db, 'notices', n.id), { readBy: arrayUnion(uid) }))
  await batch.commit()
}