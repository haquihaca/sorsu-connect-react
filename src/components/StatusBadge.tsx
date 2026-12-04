import type { Status } from '../types'
import { statusSlug } from '../utils/labels'

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge badge-${statusSlug(status)}`}>{status}</span>
}

export function RefTag({ value }: { value: string }) {
  return <span className="ref">{value}</span>
}