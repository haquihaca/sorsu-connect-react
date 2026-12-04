import { useNavigate } from 'react-router-dom'
import { RefTag, StatusBadge } from '../../components/StatusBadge'
import { CATEGORIES, STATUSES } from '../../types'
import { isClosed, isOverdue } from '../../utils/complaints'
import { fmtDate, fmtDateTime } from '../../utils/dates'
import { Bars } from './adminUi'
import type { AdminData } from './adminUi'

export default function OverviewTab({ data }: { data: AdminData }) {
  const navigate = useNavigate()
  const { complaints: cs, users, activity } = data
  const open = cs.filter((c) => !isClosed(c.status))
  const stats: [string, number][] = [
    ['Total complaints', cs.length],
    ['Needs assignment', cs.filter((c) => c.status === 'Pending').length],
    ['In progress', cs.filter((c) => c.status === 'Assigned' || c.status === 'In Review').length],
    ['Resolved', cs.filter((c) => c.status === 'Resolved').length],
    ['Overdue', cs.filter(isOverdue).length],
    ['Urgent (open)', open.filter((c) => c.priority === 'Urgent').length],
    ['Reassign requests', open.filter((c) => c.reassignRequested).length],
    ['Staff awaiting approval', users.filter((u) => u.role === 'staff' && u.status === 'pending').length],
  ]
  const who = (uid: string) => users.find((u) => u.uid === uid)?.name ?? 'Unknown student'

  return (
    <>
      <section className="ad-stats" aria-label="Summary">
        {stats.map(([label, n]) => (
          <div className="stat" key={label}><div><span className="stat-label">{label}</span><span className="stat-value">{n}</span></div></div>
        ))}
      </section>

      <div className="ad-grid2">
        <section className="card">
          <h2 style={{ fontSize: '1.1rem' }}>By status</h2>
          <Bars rows={STATUSES.map((s) => [s, cs.filter((c) => c.status === s).length] as [string, number])} />
        </section>
        <section className="card">
          <h2 style={{ fontSize: '1.1rem' }}>By category</h2>
          <Bars rows={CATEGORIES.map((k) => [k, cs.filter((c) => c.category === k).length] as [string, number])} />
        </section>
      </div>

      <div className="ad-grid2">
        <section className="card">
          <h2 style={{ fontSize: '1.1rem' }}>Latest complaints</h2>
          <ul className="stack">
            {cs.length === 0 && <li className="empty">No complaints yet.</li>}
            {cs.slice(0, 5).map((c) => (
              <li className="item" key={c.id}>
                <div className="row-item">
                  <div>
                    <div className="item-head"><h3>{c.category}</h3><StatusBadge status={c.status} /></div>
                    <p className="item-meta"><RefTag value={c.ref} /> &middot; {who(c.studentUid)} &middot; {fmtDate(c.createdAt)}</p>
                  </div>
                  <button type="button" className="btn btn-light btn-sm" onClick={() => navigate(`/admin/complaints?open=${c.id}`)}>Open</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 style={{ fontSize: '1.1rem' }}>Recent activity</h2>
          <ul className="stack">
            {activity.length === 0 && <li className="empty">No activity yet.</li>}
            {activity.slice(0, 6).map((a, i) => (
              <li className="item" key={`${a.at}${i}`}>
                <p style={{ margin: 0 }}><strong>{a.actor}</strong> &middot; {a.action}{a.target ? ` (${a.target})` : ''}</p>
                <p className="item-meta">{fmtDateTime(a.at)}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}