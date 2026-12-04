import type { ReactNode } from 'react'
import { LogOut, User } from 'lucide-react'
import { logout } from '../services/auth'

interface Props {
  icon: ReactNode
  title: string
  sub: string
  name: string
  roleName: string
  bell: ReactNode
  onAccount?: () => void
}

export default function DashboardHeader({ icon, title, sub, name, roleName, bell, onAccount }: Props) {
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <header className="site-header">
        <div className="container header-inner">
          <div className="brand">
            <span className="brand-icon">{icon}</span>
            <span className="brand-text">
              <span className="eyebrow">Sorsogon State University</span>
              <span className="brand-title">{title}</span>
              <span className="brand-sub">{sub}</span>
            </span>
          </div>
          <div className="user-box">
            {bell}
            <div className="user-meta">
              <strong>{name}</strong>
              <span>{roleName}</span>
            </div>
            {onAccount && (
              <button type="button" className="btn btn-outline btn-sm" onClick={onAccount}>
                <User className="icon" /> My account
              </button>
            )}
            <button type="button" className="btn btn-yellow btn-sm" onClick={() => void logout()}>
              <LogOut className="icon" /> Sign out
            </button>
          </div>
        </div>
      </header>
    </>
  )
}