import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, ShieldCheck, UserCheck, XCircle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { fetchPatientDirectory, verifyPatientAccount } from '@/services/dashboardService'
import {
  fetchDoctors,
  fetchHospitalDepartments,
  fetchHospitalRooms,
} from '@/services/hospitalService'
import type {
  DoctorProfile,
  HospitalDepartment,
  HospitalRoom3D,
  Patient,
  PatientVerificationStatus,
} from '@/types'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState } from '@/components/common/StateViews'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/input'

interface PatientVerificationCardProps {
  onVerified?: () => void | Promise<void>
}

export function PatientVerificationCard({ onVerified }: PatientVerificationCardProps) {
  const { token } = useAuth()
  const [patients, setPatients] = useState<Patient[]>([])
  const [departments, setDepartments] = useState<HospitalDepartment[]>([])
  const [doctors, setDoctors] = useState<DoctorProfile[]>([])
  const [rooms, setRooms] = useState<HospitalRoom3D[]>([])
  const [filterMode, setFilterMode] = useState<'pending_verification' | 'all'>('pending_verification')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null)
  const [targetStatus, setTargetStatus] = useState<PatientVerificationStatus>('verified')
  const [admissionStatus, setAdmissionStatus] = useState<'outpatient' | 'observation' | 'admitted'>('outpatient')
  const [selectedDeptId, setSelectedDeptId] = useState('')
  const [selectedDoctorId, setSelectedDoctorId] = useState('')
  const [selectedRoomId, setSelectedRoomId] = useState('')
  const [saving, setSaving] = useState(false)

  const loadDirectory = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError(null)
    try {
      const statusArg = filterMode === 'pending_verification' ? 'pending_verification' : undefined
      const [dirRes, deptRes, docRes, roomRes] = await Promise.all([
        fetchPatientDirectory(token, statusArg),
        fetchHospitalDepartments(token).catch(() => ({ departments: [] })),
        fetchDoctors(token).catch(() => ({ doctors: [] })),
        fetchHospitalRooms(token).catch(() => ({ rooms: [] })),
      ])
      setPatients(dirRes.patients)
      setDepartments(deptRes.departments)
      setDoctors(docRes.doctors)
      setRooms(roomRes.rooms)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load patient directory.')
    } finally {
      setLoading(false)
    }
  }, [token, filterMode])

  useEffect(() => {
    void loadDirectory()
  }, [loadDirectory])

  function openVerifyDialog(patient: Patient, presetStatus: PatientVerificationStatus = 'verified') {
    setSelectedPatient(patient)
    setTargetStatus(presetStatus)
    setAdmissionStatus(
      patient.admissionStatus === 'admitted' || patient.admissionStatus === 'observation'
        ? patient.admissionStatus
        : 'outpatient',
    )
    setSelectedDeptId(patient.departmentId || '')
    setSelectedDoctorId(patient.assignedDoctorId || '')
    setSelectedRoomId(patient.roomId || '')
    setError(null)
  }

  async function handleConfirmVerification() {
    if (!token || !selectedPatient) return
    setSaving(true)
    setError(null)
    setFeedback(null)
    try {
      const dept = departments.find((d) => d.departmentId === selectedDeptId)
      const doc = doctors.find((d) => d.doctorId === selectedDoctorId)
      const room = rooms.find((r) => r.roomId === selectedRoomId)

      const floorLabel = room
        ? room.floorNumber === 0
          ? 'Ground Floor'
          : `Floor ${room.floorNumber}`
        : undefined

      await verifyPatientAccount(token, selectedPatient.id, {
        verificationStatus: targetStatus,
        admissionStatus,
        departmentId: dept?.departmentId || (selectedDeptId || undefined),
        departmentName: dept?.departmentName || undefined,
        assignedDoctorId: doc?.doctorId || (selectedDoctorId || undefined),
        assignedDoctorName: doc?.name || undefined,
        roomId: room?.roomId || (selectedRoomId || undefined),
        roomNumber: room?.roomNumber || undefined,
        floor: floorLabel,
      })

      setFeedback(
        `${selectedPatient.fullName} (${selectedPatient.patientCode}) marked as ${
          targetStatus === 'verified' ? 'Verified' : targetStatus === 'rejected' ? 'Declined' : 'Pending'
        }.`,
      )
      setSelectedPatient(null)
      await loadDirectory()
      if (onVerified) await onVerified()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update patient verification status.')
    } finally {
      setSaving(false)
    }
  }

  const pendingCount = patients.filter((p) => p.verificationStatus === 'pending_verification').length

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4.5 w-4.5 text-teal-700" />
            Patient Account Verification &amp; Intake Assignment
          </CardTitle>
          <CardDescription>
            Review self-registered patient accounts and authorise room or clinician assignments.
          </CardDescription>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={filterMode === 'pending_verification' ? 'default' : 'outline'}
            onClick={() => setFilterMode('pending_verification')}
          >
            Pending {pendingCount > 0 ? `(${pendingCount})` : ''}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={filterMode === 'all' ? 'default' : 'outline'}
            onClick={() => setFilterMode('all')}
          >
            All Patients
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {feedback && (
          <Alert variant="success">
            <p className="text-xs font-medium">{feedback}</p>
          </Alert>
        )}
        {error && (
          <Alert variant="destructive">
            <p className="text-xs font-medium">{error}</p>
          </Alert>
        )}

        {loading ? (
          <div className="h-24 animate-pulse rounded-xl bg-slate-100/70" />
        ) : patients.length === 0 ? (
          <EmptyState
            title={
              filterMode === 'pending_verification'
                ? 'No patient accounts awaiting verification'
                : 'No registered patient accounts found'
            }
            description="Newly registered patients will appear here automatically for front-desk or staff verification."
          />
        ) : (
          <div className="space-y-2.5">
            {patients.slice(0, 8).map((patient) => (
              <div
                key={patient.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded px-1.5 py-0.5">
                      {patient.patientCode}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {patient.fullName}
                    </span>
                    <StatusBadge status={patient.verificationStatus || 'verified'} />
                  </div>
                  <p className="text-xs text-slate-600 truncate">
                    {patient.email} · {patient.phone}
                    {patient.age !== null ? ` · Age ${patient.age}` : ''}
                    {patient.gender ? ` · ${patient.gender}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {patient.departmentName || 'Unassigned Department'} ·{' '}
                    {patient.roomNumber ? `Room ${patient.roomNumber}` : 'No room assigned'} ·{' '}
                    {patient.assignedDoctorName || 'No clinician assigned'}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openVerifyDialog(patient, 'verified')}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    {patient.verificationStatus === 'pending_verification' ? 'Verify & Assign' : 'Manage'}
                  </Button>
                  {patient.verificationStatus === 'pending_verification' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openVerifyDialog(patient, 'rejected')}
                    >
                      <XCircle className="h-3.5 w-3.5 text-rose-600" />
                      Decline
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={Boolean(selectedPatient)} onOpenChange={(open) => !open && setSelectedPatient(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Verify Patient Account · {selectedPatient?.patientCode}
            </DialogTitle>
            <DialogDescription>
              Confirm identity verification and optionally assign a department, care clinician, and hospital room for{' '}
              <strong>{selectedPatient?.fullName}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="verify-status">Verification Decision</Label>
                <select
                  id="verify-status"
                  value={targetStatus}
                  onChange={(e) => setTargetStatus(e.target.value as PatientVerificationStatus)}
                  className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="verified">Verify Account</option>
                  <option value="pending_verification">Keep Pending Verification</option>
                  <option value="rejected">Decline Verification</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="verify-admission">Care Classification</Label>
                <select
                  id="verify-admission"
                  value={admissionStatus}
                  onChange={(e) =>
                    setAdmissionStatus(e.target.value as 'outpatient' | 'observation' | 'admitted')
                  }
                  className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="outpatient">Outpatient</option>
                  <option value="observation">Observation</option>
                  <option value="admitted">Admitted Inpatient</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="verify-dept">Assign Department (Optional)</Label>
              <select
                id="verify-dept"
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Leave Unassigned</option>
                {departments.map((dept) => (
                  <option key={dept.departmentId} value={dept.departmentId}>
                    {dept.departmentName} (Floor {dept.floorNumber})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="verify-doc">Assign Clinician (Optional)</Label>
              <select
                id="verify-doc"
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Leave Unassigned</option>
                {doctors.map((doc) => (
                  <option key={doc.doctorId} value={doc.doctorId}>
                    {doc.name} · {doc.departmentName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="verify-room">Assign Hospital Room (Optional)</Label>
              <select
                id="verify-room"
                value={selectedRoomId}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Leave Unassigned</option>
                {rooms.map((rm) => (
                  <option key={rm.roomId} value={rm.roomId}>
                    {rm.roomNumber} · {rm.roomName} ({rm.departmentName})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSelectedPatient(null)}>
                Cancel
              </Button>
              <Button type="button" disabled={saving} onClick={() => void handleConfirmVerification()}>
                <CheckCircle2 className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Verification'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
