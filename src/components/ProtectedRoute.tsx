import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homeFor } from '../utils/routes'
import type { Role } from '../types'

function Loading() {
  return <p className="muted" style={{ padding: 24 }}>Loading...</p>
}

export function ProtectedRoute({ role, children }: { role: Role; children: ReactNode }) {
  const { profile, loading } = useAuth()
  if (loading) return <Loading />
  if (!profile) return <Navigate to={role === 'student' ? '/login' : `/login?role=${role}`} replace />
  if (profile.role !== role) return <Navigate to={homeFor(profile.role)} replace />
  return <>{children}</>
}

export function GuestRoute({ children }: { children: ReactNode }) {
  const { profile, loading } = useAuth()
  if (loading) return <Loading />
  if (profile) return <Navigate to={homeFor(profile.role)} replace />
  return <>{children}</>
}