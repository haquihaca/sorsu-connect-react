import { addDoc, collection } from 'firebase/firestore'
import { db } from './firebase'
import { nowIso } from '../utils/dates'
import type { Role } from '../types'

export interface Actor {
  uid: string
  name: string
  role: Role | 'system'
}

export const activityData = (by: Actor, action: string, target = '') => ({
  at: nowIso(),
  actorUid: by.uid,
  actor: by.name,
  role: by.role,
  action,
  target,
})

export const logActivity = (by: Actor, action: string, target = '') =>
  addDoc(collection(db, 'activity'), activityData(by, action, target)).then(
    () => undefined,
    (err) => console.error(err),
  )