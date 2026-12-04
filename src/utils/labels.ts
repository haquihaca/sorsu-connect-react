import type { Role, Status } from '../types'

export const roleLabel = (role: Role | 'system') =>
  ({ student: 'Student', staff: 'Staff', admin: 'Administrator', system: 'System' })[role]

export const statusSlug = (status: Status) => status.toLowerCase().replace(/\s+/g, '-')