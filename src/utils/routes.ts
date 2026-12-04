import type { Role } from '../types'

export const homeFor = (role: Role) => ({ admin: '/admin/overview', staff: '/staff', student: '/student' })[role]