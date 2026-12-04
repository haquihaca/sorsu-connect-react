import { useEffect, useState } from 'react'
import { NavLink, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import DashboardHeader from '../components/DashboardHeader'
import NoticeBell from '../components/NoticeBell'
import { useAuth } from '../context/AuthContext'
import { subscribeToActivity, subscribeToAllComplaints, subscribeToDefaults, subscribeToUsers } from '../services/admin'
import type { ActivityEntry, Complaint, UserProfile } from '../types'
import type { AdminData } from './admin/adminUi'
import OverviewTab from './admin/OverviewTab'
import ComplaintsTab from './admin/ComplaintsTab'
import { StaffTab, StudentsTab } from './admin/PeopleTabs'
import ReportsTab from './admin/ReportsTab'
import ActivityTab from './admin/ActivityTab'
import AdminsTab from './admin/AdminsTab'

const TABS: [string, string][] = [
  ['overview', 'Overview'],
  ['complaints', 'Complaints'],
  ['students', 'Students'],
  ['staff', 'Staff'],
  ['reports', 'Reports'],
  ['activity', 'Activity log'],
  ['admins', 'Administrators'],
]

export default function AdminDashboard() {
  const { profile } = useAuth()
  const { tab } = useParams()
  const navigate = useNavigate()
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [users, setUsers] = useState<UserProfile[]>([])
  const [activity, setActivity] = useState<ActivityEntry[]>([])
  const [defaults, setDefaults] = useState<Record<string, string>>({})

  const uid = profile?.uid
  useEffect(() => {
    if (!uid) return
    const stops = [
      subscribeToAllComplaints(setComplaints),
      subscribeToUsers(setUsers),
      subscribeToActivity(setActivity),
      subscribeToDefaults(setDefaults),
    ]
    return () => stops.forEach((stop) => stop())
  }, [uid])

  if (!profile) return null
  if (!TABS.some(([key]) => key === tab)) return <Navigate to="/admin/overview" replace />

  const data: AdminData = { me: profile, complaints, users, activity, defaults }
  const waiting = users.filter((u) => u.role === 'staff' && u.status === 'pending').length

  return (
    <>
      <DashboardHeader
        icon={<ShieldCheck className="icon" />}
        title="Admin Dashboard"
        sub="Office of Student Affairs"
        name={profile.name}
        roleName="Administrator"
        onAccount={() => navigate('/admin/admins')}
        bell={
          <NoticeBell
            role="admin"
            uid={profile.uid}
            onSelect={(n) => {
              if (n.complaintId) navigate(`/admin/complaints?open=${n.complaintId}`)
              else if (/staff|account/i.test(n.text)) navigate('/admin/staff')
            }}
          />
        }
      />

      <main id="main" className="dash-main">
        <div className="container">
          <nav aria-label="Admin sections">
            <ul className="ad-tabs">
              {TABS.map(([key, label]) => (
                <li key={key}>
                  <NavLink to={`/admin/${key}`} className={({ isActive }) => (isActive ? 'active' : '')}>
                    {label}
                    {key === 'staff' && waiting > 0 && <span className="ad-count">{waiting}</span>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          {tab === 'overview' && <OverviewTab data={data} />}
          {tab === 'complaints' && <ComplaintsTab data={data} />}
          {tab === 'students' && <StudentsTab data={data} />}
          {tab === 'staff' && <StaffTab data={data} />}
          {tab === 'reports' && <ReportsTab data={data} />}
          {tab === 'activity' && <ActivityTab data={data} />}
          {tab === 'admins' && <AdminsTab data={data} />}
        </div>
      </main>
    </>
  )
}