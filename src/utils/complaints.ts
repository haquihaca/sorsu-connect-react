import { CLOSED, SENSITIVE } from '../types'
import type { Complaint, Status } from '../types'
import { today } from './dates'

const REF_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const makeRef = () => {
  let code = ''
  for (let i = 0; i < 6; i++) code += REF_CHARS[Math.floor(Math.random() * REF_CHARS.length)]
  return `SC-${new Date().getFullYear()}-${code}`
}

export const isClosed = (status: Status) => CLOSED.includes(status)
export const isSensitive = (category: string) => (SENSITIVE as readonly string[]).includes(category)

export const isOverdue = (c: Pick<Complaint, 'dueDate' | 'status'>) =>
  Boolean(c.dueDate) && c.dueDate < today() && !isClosed(c.status)