import { Link } from 'react-router-dom'
import {
  ArrowRight, Bell, Briefcase, ClipboardList, FileSearch, GraduationCap,
  Inbox, Lock, Megaphone, MessageSquare, Shield, Wifi,
} from 'lucide-react'
import PublicHeader from '../components/PublicHeader'

const CHIPS = [
  'Academic Concern', 'Faculty & Staff Conduct', 'Facilities & Maintenance', 'Enrollment & Registrar',
  'Student Services', 'Harassment or Bullying', 'Safety & Security', 'Others',
]

export default function LandingPage() {
  return (
    <>
      <PublicHeader title="Student Complaint Management System" icon={<Megaphone className="icon" />} />

      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="container hero-grid">
            <div>
              <h1 id="hero-title">Your voice, officially received. <span className="accent">Finally.</span></h1>
              <p className="lead">
                This is SorSU's Student Complaint Management System &mdash; a proper home for every concern, suggestion,
                and "someone should really fix this" moment. File it, track it, get an answer. No lost forms, no mystery,
                no waiting by the bulletin board like it's 2003.
              </p>
              <div className="cta-row">
                <Link className="btn btn-yellow" to="/login"><GraduationCap className="icon" /> Student &mdash; file a complaint</Link>
                <Link className="btn btn-outline" to="/login?role=staff"><Briefcase className="icon" /> Staff sign-in</Link>
                <Link className="btn btn-outline" to="/login?role=admin"><Shield className="icon" /> Administrator sign-in</Link>
              </div>
              <p className="small-note">
                New student? <Link to="/register">Register with your student number</Link> &mdash; it takes about a minute,
                password rules included, free of charge. Office staff can <Link to="/staff-register">register as staff</Link>.
              </p>
            </div>

            <aside className="how-card" aria-labelledby="how-title">
              <span className="eyebrow" id="how-title">How it works</span>
              <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                <li className="step">
                  <span className="step-icon"><ClipboardList className="icon" /></span>
                  <div>
                    <h3>1. File it</h3>
                    <p>Pick a category, write what happened, hit submit. Roughly 90 seconds &mdash; less time than deciding what to eat at the canteen.</p>
                  </div>
                </li>
                <li className="step">
                  <span className="step-icon"><Bell className="icon" /></span>
                  <div>
                    <h3>2. Someone actually reads it</h3>
                    <p>Administrators see your complaint the moment it lands and send it to the staff member in charge of that category.</p>
                  </div>
                </li>
                <li className="step">
                  <span className="step-icon"><MessageSquare className="icon" /></span>
                  <div>
                    <h3>3. Get the response</h3>
                    <p>Track the status and read the official reply right in your dashboard. From "Submitted" to "Resolved" without leaving your seat.</p>
                  </div>
                </li>
              </ol>
            </aside>
          </div>
        </section>

        <section className="band band-grey" aria-labelledby="cats-title">
          <div className="container">
            <h2 id="cats-title">What can you complain about?</h2>
            <p className="section-sub">Almost anything campus-related. Pick a category, describe it clearly, and we'll route it to the right people.</p>
            <ul className="chips" aria-label="Complaint categories">
              {CHIPS.map((c) => <li className="chip" key={c}>{c}</li>)}
            </ul>
          </div>
        </section>

        <section className="band" aria-labelledby="why-title">
          <div className="container">
            <h2 id="why-title">Why bother using it?</h2>
            <p className="section-sub">Because complaining out loud in the hallway is cathartic but rarely effective.</p>
            <div className="feature-grid">
              <article className="feature">
                <div className="f-icon"><Wifi className="icon" /></div>
                <h3>Zero paperwork</h3>
                <p>No forms to lose, no queues, no 'come back after lunch'. Your complaint lives in the system until it's resolved.</p>
              </article>
              <article className="feature">
                <div className="f-icon"><FileSearch className="icon" /></div>
                <h3>Full transparency</h3>
                <p>Every complaint keeps its status and response history, so you always know exactly where things stand.</p>
              </article>
              <article className="feature">
                <div className="f-icon"><Lock className="icon" /></div>
                <h3>Your records, your eyes only</h3>
                <p>Students only ever see their own complaints. Access rules are checked on every page, not just hidden behind a button.</p>
              </article>
              <article className="feature">
                <div className="f-icon"><Inbox className="icon" /></div>
                <h3>Everything in one place</h3>
                <p>All concerns &mdash; facilities, academics, records, and more &mdash; filed and tracked in a single dashboard.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="cta-band" aria-labelledby="cta-title">
          <div className="container cta-band-inner">
            <div>
              <h2 id="cta-title">Something on your mind?</h2>
              <p>Say it once, say it right, and watch it get handled.</p>
            </div>
            <Link className="btn btn-primary" to="/login">Go to sign in <ArrowRight className="icon" /></Link>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container">
          <strong>Sorsogon State University</strong>
          Student Complaint Management System &middot; Managed by the Office of Student Affairs &middot; &copy; {new Date().getFullYear()}
        </div>
      </footer>
    </>
  )
}