import { Download, Printer } from 'lucide-react'
import { CATEGORIES, STATUSES } from '../../types'
import { isClosed, isOverdue } from '../../utils/complaints'
import { localDate } from '../../utils/dates'
import { Bars, downloadCsv } from './adminUi'
import type { AdminData } from './adminUi'

function lastMonths(n: number) {
  const now = new Date()
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1)
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleString('en-PH', { month: 'short', year: 'numeric' }),
    }
  })
}

export default function ReportsTab({ data }: { data: AdminData }) {
  const { complaints: cs, users } = data
  const resolved = cs.filter((c) => c.status === 'Resolved')
  const days = resolved.map((c) => (Date.parse(c.updatedAt) - Date.parse(c.createdAt)) / 86400000)
  const avg = days.length ? (days.reduce((a, b) => a + b, 0) / days.length).toFixed(1) : '0'
  const rate = cs.length ? Math.round((resolved.length / cs.length) * 100) : 0
  const months = lastMonths(6)
  const staff = users.filter((u) => u.role === 'staff' && u.status !== 'pending')

  const byCategory = CATEGORIES.map((k) => {
    const list = cs.filter((c) => c.category === k)
    return [k, list.length, list.filter((c) => !isClosed(c.status)).length, list.filter((c) => c.status === 'Resolved').length] as const
  })
  const byMonth = months.map((m) => [
    m.label,
    cs.filter((c) => localDate(c.createdAt).startsWith(m.key)).length,
    resolved.filter((c) => localDate(c.updatedAt).startsWith(m.key)).length,
  ] as const)
  const workload = staff.map((u) => {
    const mine = cs.filter((c) => c.assignedTo === u.uid)
    return [u.name, mine.length, mine.filter((c) => !isClosed(c.status)).length, mine.filter((c) => c.status === 'Resolved').length, mine.filter(isOverdue).length] as const
  })

  const exportCsv = () =>
    downloadCsv('sorsu-report.csv', [
      ['Summary'], ['Total complaints', cs.length], ['Resolved', resolved.length], ['Resolution rate %', rate], ['Average days to resolve', avg], [],
      ['Category', 'Total', 'Open', 'Resolved'], ...byCategory.map((r) => [...r]), [],
      ['Month', 'Filed', 'Resolved'], ...byMonth.map((r) => [...r]), [],
      ['Staff', 'Assigned', 'Open', 'Resolved', 'Overdue'], ...workload.map((r) => [...r]),
    ])

  return (
    <>
      <div className="ad-toolbar no-print">
        <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Reports</h2>
        <div className="ad-actions">
          <button type="button" className="btn btn-light btn-sm" onClick={exportCsv}><Download className="icon" /> Export CSV</button>
          <button type="button" className="btn btn-light btn-sm" onClick={() => window.print()}><Printer className="icon" /> Print</button>
        </div>
      </div>

      <section className="ad-stats">
        <div className="stat"><div><span className="stat-label">Total complaints</span><span className="stat-value">{cs.length}</span></div></div>
        <div className="stat"><div><span className="stat-label">Resolved</span><span className="stat-value">{resolved.length}</span></div></div>
        <div className="stat"><div><span className="stat-label">Resolution rate</span><span className="stat-value">{rate}%</span></div></div>
        <div className="stat"><div><span className="stat-label">Avg. days to resolve</span><span className="stat-value">{avg}</span></div></div>
      </section>

      <div className="ad-grid2">
        <section className="card">
          <h3>By status</h3>
          <Bars rows={STATUSES.map((s) => [s, cs.filter((c) => c.status === s).length] as [string, number])} />
        </section>
        <section className="card ad-table-wrap">
          <h3>Filed and resolved, last 6 months</h3>
          <table className="ad-table">
            <thead><tr><th>Month</th><th>Filed</th><th>Resolved</th></tr></thead>
            <tbody>{byMonth.map((r) => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody>
          </table>
        </section>
      </div>

      <section className="card ad-table-wrap ad-section">
        <h3>By category</h3>
        <table className="ad-table">
          <thead><tr><th>Category</th><th>Total</th><th>Open</th><th>Resolved</th></tr></thead>
          <tbody>{byCategory.map((r) => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td></tr>)}</tbody>
        </table>
      </section>

      <section className="card ad-table-wrap ad-section">
        <h3>Staff workload</h3>
        <table className="ad-table">
          <thead><tr><th>Staff</th><th>Assigned</th><th>Open</th><th>Resolved</th><th>Overdue</th></tr></thead>
          <tbody>
            {workload.length === 0 && <tr><td colSpan={5} className="muted">No staff yet.</td></tr>}
            {workload.map((r) => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td><td>{r[4]}</td></tr>)}
          </tbody>
        </table>
      </section>
    </>
  )
}