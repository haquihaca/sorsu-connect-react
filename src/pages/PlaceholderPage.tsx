import { useAuth } from '../context/AuthContext'
import { logout } from '../services/auth'

export default function PlaceholderPage({ title }: { title: string }) {
  const { profile } = useAuth()
  return (
    <main className="container" style={{ padding: '40px 24px' }}>
      <h1>{title}</h1>
      <p>Signed in as {profile?.name} ({profile?.role}, {profile?.status}).</p>
      <button type="button" className="btn btn-primary" onClick={() => void logout()}>Sign out</button>
    </main>
  )
}