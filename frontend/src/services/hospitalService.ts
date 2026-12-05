import type {
  DoctorProfile,
  HospitalAppointment,
  HospitalDepartment,
  HospitalFloor,
  HospitalRoom3D,
  IndoorRouteResponse,
  NavigationNode,
  PublicVisitorPassPayload,
  VisitorShareSummary,
} from '@/types'
import { apiRequest } from './api'

// ---------- Hospital Layout ----------
export function fetchHospitalFloors(token?: string | null) {
  return apiRequest<{ floors: HospitalFloor[] }>('/hospital/floors', {}, token)
}

export function fetchHospitalDepartments(token?: string | null) {
  return apiRequest<{ departments: HospitalDepartment[] }>('/hospital/departments', {}, token)
}

export function upsertHospitalDepartment(token: string, payload: Partial<HospitalDepartment>) {
  return apiRequest<{ ok: boolean; department: HospitalDepartment }>(
    '/hospital/departments',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function fetchHospitalRooms(token?: string | null, floorId?: string) {
  const qs = floorId ? `?floorId=${encodeURIComponent(floorId)}` : ''
  return apiRequest<{ rooms: HospitalRoom3D[] }>(`/hospital/rooms${qs}`, {}, token)
}

export function createHospitalRoom(token: string, payload: Partial<HospitalRoom3D>) {
  return apiRequest<{ ok: boolean; room: HospitalRoom3D }>(
    '/hospital/rooms',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function updateHospitalRoom(token: string, roomId: string, payload: Partial<HospitalRoom3D>) {
  return apiRequest<{ ok: boolean; room: HospitalRoom3D }>(
    `/hospital/rooms/${roomId}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    token,
  )
}

// ---------- Doctors ----------
export function fetchDoctors(token?: string | null, departmentId?: string) {
  const qs = departmentId ? `?departmentId=${encodeURIComponent(departmentId)}` : ''
  return apiRequest<{ doctors: DoctorProfile[] }>(`/doctors${qs}`, {}, token)
}

export function createDoctor(token: string, payload: Partial<DoctorProfile>) {
  return apiRequest<{ ok: boolean; doctor: DoctorProfile }>(
    '/doctors',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function updateDoctor(token: string, doctorId: string, payload: Partial<DoctorProfile>) {
  return apiRequest<{ ok: boolean; doctor: DoctorProfile }>(
    `/doctors/${doctorId}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    token,
  )
}

// ---------- Appointments ----------
export function fetchDoctorAvailability(token: string, doctorId: string, date: string) {
  return apiRequest<{
    doctorId: string
    date: string
    isDemoSchedule: boolean
    slots: { startTime: string; endTime: string; available: boolean }[]
  }>(
    `/appointments/availability?doctorId=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(date)}`,
    {},
    token,
  )
}

export function bookAppointment(
  token: string,
  payload: { doctorId: string; appointmentDate: string; startTime: string; reason: string },
) {
  return apiRequest<{ ok: boolean; appointment: HospitalAppointment }>(
    '/appointments',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function fetchMyAppointments(token: string) {
  return apiRequest<{ appointments: HospitalAppointment[] }>('/appointments/my-appointments', {}, token)
}

export function fetchAllAppointments(
  token: string,
  filters?: { doctorId?: string; departmentId?: string; date?: string },
) {
  const qs = new URLSearchParams()
  if (filters?.doctorId) qs.set('doctorId', filters.doctorId)
  if (filters?.departmentId) qs.set('departmentId', filters.departmentId)
  if (filters?.date) qs.set('date', filters.date)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return apiRequest<{ appointments: HospitalAppointment[] }>(`/appointments${suffix}`, {}, token)
}

export function updateAppointmentStatus(
  token: string,
  appointmentId: string,
  status: HospitalAppointment['status'],
) {
  return apiRequest<{ ok: boolean; appointment: HospitalAppointment }>(
    `/appointments/${appointmentId}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    token,
  )
}

// ---------- Indoor Navigation ----------
export function fetchNavigationNodes() {
  return apiRequest<{ nodes: NavigationNode[] }>('/navigation/nodes')
}

export function fetchNavigationDestinations() {
  return apiRequest<{ destinations: HospitalRoom3D[] }>('/navigation/destinations')
}

export function fetchIndoorRoute(params: {
  from?: string
  to: string
  accessible?: boolean
  crowdAware?: boolean
}) {
  const qs = new URLSearchParams()
  if (params.from) qs.set('from', params.from)
  qs.set('to', params.to)
  qs.set('accessible', String(Boolean(params.accessible)))
  qs.set('crowdAware', String(params.crowdAware !== false))
  return apiRequest<IndoorRouteResponse>(`/navigation/route?${qs.toString()}`)
}

// ---------- Visitor Location Sharing & QR Checkpoints ----------
export function createVisitorShareLink(
  token: string,
  payload: { expiresInHours: number; roomId?: string },
) {
  return apiRequest<{
    ok: boolean
    token: string
    shareId: string
    sharePath: string
    roomNumber: string
    roomName: string
    floorName: string
    expiresAt: string
  }>('/visitor-sharing/create', { method: 'POST', body: JSON.stringify(payload) }, token)
}

export function fetchMyVisitorLinks(token: string) {
  return apiRequest<{ shares: VisitorShareSummary[] }>('/visitor-sharing/my-links', {}, token)
}

export function revokeVisitorShareById(token: string, shareId: string) {
  return apiRequest<{ ok: boolean }>(
    '/visitor-sharing/revoke-by-id',
    { method: 'POST', body: JSON.stringify({ shareId }) },
    token,
  )
}

export function fetchPublicVisitorPass(shareToken: string) {
  return apiRequest<PublicVisitorPassPayload>(`/visitor-sharing/${encodeURIComponent(shareToken)}`)
}

export function submitVisitorCheckpoint(
  shareToken: string,
  payload: {
    checkpointId: string
    checkpointLabel: string
    floorId: string
    sharingStatus: 'active' | 'paused'
  },
) {
  return apiRequest<{ ok: boolean }>(
    `/visitor-sharing/${encodeURIComponent(shareToken)}/checkpoint`,
    { method: 'POST', body: JSON.stringify(payload) },
  )
}
