import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface Props {
  title: string
  icon?: ReactNode
  signInTo?: string
  current?: boolean
}

export default function PublicHeader({ title, icon, signInTo = '/login', current }: Props) {
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <header className="site-header">
        <div className="container header-inner">
          <Link className="brand" to="/" aria-label="SorSU Student Complaint Management System - home">
            {icon && <span className="brand-icon">{icon}</span>}
            <span className="brand-text">
              <span className="eyebrow">Sorsogon State University</span>
              <span className="brand-title">{title}</span>
            </span>
          </Link>
          <nav className="site-nav" aria-label="Main navigation">
            <Link to={signInTo} className="btn btn-outline" aria-current={current ? 'page' : undefined}>
              Sign in
            </Link>
          </nav>
        </div>
      </header>
    </>
  )
}