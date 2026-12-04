export const STATUSES = ['Pending', 'Assigned', 'In Review', 'Resolved', 'Rejected', 'Withdrawn'] as const
export type Status = (typeof STATUSES)[number]
export const CLOSED: readonly Status[] = ['Resolved', 'Rejected', 'Withdrawn']

export const CATEGORIES = [
  'Academic Concern',
  'Faculty / Staff Conduct',
  'Facilities & Maintenance',
  'Enrollment & Registrar',
  'Student Services',
  'Harassment or Bullying',
  'Safety & Security',
  'Others',
] as const
export type Category = (typeof CATEGORIES)[number]

export const SENSITIVE: readonly Category[] = ['Harassment or Bullying', 'Faculty / Staff Conduct']

export const HINTS: Record<Category, string> = {
  'Academic Concern': 'Grades, classes, schedules, or other academic matters.',
  'Faculty / Staff Conduct': 'Behavior of a faculty or staff member. Sensitive: your name is hidden from staff.',
  'Facilities & Maintenance': 'Classrooms, comfort rooms, equipment, water, power, or repairs.',
  'Enrollment & Registrar': 'Enrollment, documents, records, and registration concerns.',
  'Student Services': 'Scholarships, guidance, library, clinic, and other services.',
  'Harassment or Bullying': 'Harassment, bullying, or discrimination. Sensitive: your name is hidden from staff.',
  'Safety & Security': 'Safety hazards, security, theft, or emergencies on campus.',
  Others: 'Anything that does not fit the other categories.',
}

export type Role = 'student' | 'staff' | 'admin'
export type AccountStatus = 'active' | 'pending' | 'rejected' | 'blocked' | 'deactivated' | 'removed'
export type Priority = 'Normal' | 'Urgent'

export interface UserProfile {
  uid: string
  role: Role
  status: AccountStatus
  name: string
  email: string
  studentNumber?: string
  employeeId?: string
  requested?: Category[] 
  categories?: Category[] 
  blockedReason?: string
  createdAt: string
  lastLogin?: string | null
}

export interface TimelineEntry {
  at: string
  role: Role | 'system'
  text: string
}

export interface Attachment {
  url: string
  kind: 'image' | 'video'
  name: string
}

export interface Complaint {
  id: string
  ref: string
  studentUid: string
  category: Category
  description: string
  status: Status
  priority: Priority
  assignedTo: string | null
  dueDate: string 
  response: string
  attachment: Attachment | null
  reassignRequested: boolean
  createdAt: string
  updatedAt: string
  lastResponseAt: string | null
  studentSeenAt: string | null
  staffOpenedAt: string | null
  timeline: TimelineEntry[]
}

export interface Identity {
  studentName: string
  studentNumber: string
}

export interface InternalEntry {
  id: string
  kind: 'note' | 'log' | 'assign' | 'reassign'
  at: string
  by: string
  role: Role | 'system'
  text: string
}

export interface Notice {
  id: string
  toRole: Role
  toUid: string | null 
  text: string
  complaintId: string
  at: string
  readBy: string[]
}

export interface ActivityEntry {
  id: string
  at: string
  actorUid: string
  actor: string
  role: Role | 'system'
  action: string
  target: string
}

export interface Settings {
  defaultStaff: Partial<Record<Category, string>>
}