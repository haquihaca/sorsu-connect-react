import { useState } from 'react'
import { fmtDateTime } from '../../utils/dates'
import type { AdminData } from './adminUi'

export default function ActivityTab({ data }: { data: AdminData }) {
  const [search, setSearch] = useState('')
  const q = search.trim().toLowerCase()
  const rows = data.activity.filter((a) => !q || [a.actor, a.action, a.target ?? '', a.role].some((v) => String(v).toLowerCase().includes(q)))

  return (
    <>
      <div className="filter-bar" role="search" aria-label="Filter activity">
        <div className="field"><label htmlFor="a-search">Search</label>
          <input id="a-search" type="search" placeholder="Person, action or reference" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="filter-actions"><p className="muted" style={{ margin: '0 0 8px' }}>Latest {rows.length} of up to 300 entries</p></div>
      </div>
      <div className="card ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th>When</th><th>Who</th><th>Role</th><th>Action</th><th>Target</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={5} className="muted">No activity yet.</td></tr>}
            {rows.map((a, i) => (
              <tr key={`${a.at}${i}`}>
                <td>{fmtDateTime(a.at)}</td><td>{a.actor}</td><td>{a.role}</td><td>{a.action}</td><td>{a.target}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}