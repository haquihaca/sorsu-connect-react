import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../services/firebase'
import type { UserProfile } from '../types'

interface AuthValue {
  user: User | null
  profile: UserProfile | null 
  loading: boolean
}

const AuthContext = createContext<AuthValue>({ user: null, profile: null, loading: true })

const SHUT_OUT = ['blocked', 'deactivated', 'rejected', 'removed']

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let stopProfile = () => {}
    const stopAuth = onAuthStateChanged(auth, (u) => {
      stopProfile()
      setUser(u)
      if (!u) {
        setProfile(null)
        setLoading(false)
        return
      }
      setLoading(true)
      stopProfile = onSnapshot(
        doc(db, 'users', u.uid),
        (snap) => {
          if (!snap.exists()) {
            setProfile(null)
          } else {
            const p = { ...snap.data(), uid: snap.id } as UserProfile
            if (SHUT_OUT.includes(p.status)) {
              void signOut(auth)
              setProfile(null)
            } else if (p.role !== 'admin' && !u.emailVerified) {
              setProfile(null)
            } else {
              setProfile(p)
            }
          }
          setLoading(false)
        },
        (err) => {
          console.error(err)
          setProfile(null)
          setLoading(false)
        },
      )
    })
    return () => {
      stopProfile()
      stopAuth()
    }
  }, [])

  return <AuthContext.Provider value={{ user, profile, loading }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)