import type { Status } from '../types'

const INDEX: Record<string, number> = { Pending: 0, Assigned: 1, 'In Review': 2, Resolved: 3, Rejected: 3 }

export default function Tracker({ status }: { status: Status }) {
  if (status === 'Withdrawn') return <p className="tracker-note">This complaint was withdrawn by the student.</p>
  const outcome = status === 'Resolved' || status === 'Rejected' ? status : 'Outcome'
  const steps = ['Pending', 'Assigned', 'In Review', outcome]
  const idx = INDEX[status] ?? 0
  return (
    <ol className="tracker" aria-label="Complaint progress">
      {steps.map((label, i) => {
        const cls = [i < idx ? 'is-done' : '', i === idx ? 'is-current' : '', i === 3 && status === 'Rejected' ? 'is-bad' : '']
          .filter(Boolean)
          .join(' ')
        return (
          <li key={label} className={cls} aria-current={i === idx ? 'step' : undefined}>
            <span className="dot" />
            <span className="lbl">{label}</span>
          </li>
        )
      })}
    </ol>
  )
}