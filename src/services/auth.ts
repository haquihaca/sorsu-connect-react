import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth'
import { collection, doc, getDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { auth, db } from './firebase'
import { activityData, logActivity } from './activity'
import { noticeData } from './notices'
import { nowIso } from '../utils/dates'
import { AppError } from '../utils/authErrors'
import type { AccountStatus, Category, Role, UserProfile } from '../types'

const clean = (name: string) => name.trim().replace(/\s+/g, ' ')

interface StudentInput {
  name: string
  email: string
  number: string
  password: string
}


export async function registerStudent(input: StudentInput) {
  const email = input.email.trim().toLowerCase()
  const number = input.number.trim()
  const name = clean(input.name)

  const cred = await createUserWithEmailAndPassword(auth, email, input.password)
  const user = cred.user
  try {
    if ((await getDoc(doc(db, 'studentNumbers', number))).exists()) {
      throw new AppError('That student number is already registered.', 'number')
    }
    const batch = writeBatch(db)
    batch.set(doc(db, 'users', user.uid), {
      role: 'student',
      status: 'active',
      name,
      email,
      studentNumber: number,
      createdAt: nowIso(),
      lastLogin: null,
    })
    batch.set(doc(db, 'studentNumbers', number), { uid: user.uid })
    await batch.commit()
  } catch (err) {
    await deleteUser(user).catch(() => undefined)
    throw err
  }
  await updateProfile(user, { displayName: name }).catch(console.error)
  await sendEmailVerification(user).catch(console.error)
  await signOut(auth)
}

interface StaffInput {
  name: string
  email: string
  employeeId: string
  categories: Category[]
  password: string
}

export async function registerStaff(input: StaffInput) {
  const email = input.email.trim().toLowerCase()
  const employeeId = input.employeeId.trim()
  const name = clean(input.name)

  const cred = await createUserWithEmailAndPassword(auth, email, input.password)
  const user = cred.user
  try {
    if ((await getDoc(doc(db, 'employeeIds', employeeId.toLowerCase()))).exists()) {
      throw new AppError('That employee ID is already registered.', 'employee')
    }
    const batch = writeBatch(db)
    batch.set(doc(db, 'users', user.uid), {
      role: 'staff',
      status: 'pending',
      name,
      email,
      employeeId,
      requested: input.categories,
      categories: [],
      createdAt: nowIso(),
      lastLogin: null,
    })
    batch.set(doc(db, 'employeeIds', employeeId.toLowerCase()), { uid: user.uid })
    batch.set(
      doc(collection(db, 'notices')),
      noticeData({ toRole: 'admin', text: `New staff registration from ${name} (${employeeId}) is waiting for approval.` }),
    )
    batch.set(doc(collection(db, 'activity')), activityData({ uid: user.uid, name, role: 'staff' }, 'Registered as staff', employeeId))
    await batch.commit()
  } catch (err) {
    await deleteUser(user).catch(() => undefined)
    throw err
  }
  await updateProfile(user, { displayName: name }).catch(console.error)
  await sendEmailVerification(user).catch(console.error)
  await signOut(auth)
}

const BLOCKED_MESSAGE: Partial<Record<AccountStatus, string>> = {
  blocked: 'This account has been blocked. Please contact the Office of Student Affairs.',
  deactivated: 'This account is deactivated. Please contact the Office of Student Affairs to reactivate it.',
  rejected: 'This staff registration was not approved. Please contact the administrator.',
  removed: 'This administrator account has been removed.',
}

export async function login(email: string, password: string, role: Role): Promise<UserProfile> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
  const reject = async (message: string, field?: string): Promise<never> => {
    await signOut(auth)
    throw new AppError(message, field)
  }

  const snap = await getDoc(doc(db, 'users', cred.user.uid))
  if (!snap.exists()) return reject('This account has no profile. Please contact the administrator.')
  const profile = { ...snap.data(), uid: snap.id } as UserProfile

  if (profile.role !== role) return reject(`This is not a ${role} account. Use the ${profile.role} tab instead.`)
  const blocked = BLOCKED_MESSAGE[profile.status]
  if (blocked) return reject(blocked)
  if (role !== 'admin' && !cred.user.emailVerified) {
    return reject('Please verify your email first. Check your inbox for the verification link.', 'unverified')
  }

  await updateDoc(doc(db, 'users', profile.uid), { lastLogin: nowIso() }).catch(console.error)
  return profile
}

export async function resendVerification(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
  if (!cred.user.emailVerified) await sendEmailVerification(cred.user)
  await signOut(auth)
}

export const logout = () => signOut(auth)

export const sendReset = (email: string) => sendPasswordResetEmail(auth, email.trim())

async function reauth(currentPassword: string) {
  const user = auth.currentUser
  if (!user || !user.email) throw new AppError('You are not signed in.')
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword))
  } catch {
    throw new AppError('Current password is incorrect.', 'current')
  }
  return user
}

export async function changeMyPassword(currentPassword: string, newPassword: string, actor: { name: string; role: Role }) {
  const user = await reauth(currentPassword)
  await updatePassword(user, newPassword)
  await logActivity({ uid: user.uid, ...actor }, 'Changed own password', actor.name)
}


export async function deactivateMyAccount(password: string, actor: { name: string; role: Role }) {
  const user = await reauth(password)
  await updateDoc(doc(db, 'users', user.uid), { status: 'deactivated' })
  await logActivity({ uid: user.uid, ...actor }, 'Deactivated account', actor.name)
  await signOut(auth)
}

export async function verifyPassword(password: string) {
  await reauth(password)
}