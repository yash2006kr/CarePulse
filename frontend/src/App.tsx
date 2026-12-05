import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { InitialPreloader } from '@/components/common/InitialPreloader'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { NotificationProvider } from '@/context/NotificationContext'
import { SocketProvider } from '@/context/SocketContext'
import { PublicLayout } from '@/layouts/PublicLayout'
import { DashboardLayout } from '@/layouts/DashboardLayout'
import { ProtectedRoute } from '@/components/dashboard/ProtectedRoute'
import { LandingPage } from '@/pages/landing/LandingPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { PatientRegisterPage } from '@/pages/auth/PatientRegisterPage'
import { PatientDashboard } from '@/pages/patient/PatientDashboard'
import { PatientRespiratoryPage } from '@/pages/patient/PatientRespiratoryPage'
import { PatientAppointmentsPage } from '@/pages/patient/PatientAppointmentsPage'
import { PatientSettingsPage } from '@/pages/patient/PatientSettingsPage'
import { StaffDashboard } from '@/pages/staff/StaffDashboard'
import { StaffRespiratoryPage } from '@/pages/staff/StaffRespiratoryPage'
import { StaffCrowdPage } from '@/pages/staff/StaffCrowdPage'
import { StaffAppointmentsPage } from '@/pages/staff/StaffAppointmentsPage'
import { StaffEmergencyAlertsPage } from '@/pages/staff/StaffEmergencyAlertsPage'
import { PatientMonitoringDetailPage } from '@/pages/staff/PatientMonitoringDetailPage'
import { AdminDashboard } from '@/pages/admin/AdminDashboard'
import { AdminCrowdPage } from '@/pages/admin/AdminCrowdPage'
import { AdminAppointmentsPage } from '@/pages/admin/AdminAppointmentsPage'
import { AdminHospitalLayoutPage } from '@/pages/admin/AdminHospitalLayoutPage'
import { AdminEmergencySimulatorPage } from '@/pages/admin/AdminEmergencySimulatorPage'
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage'
import { Hospital3DMapPage } from '@/pages/hospital/Hospital3DMapPage'
import { VisitorNavigationPage } from '@/pages/hospital/VisitorNavigationPage'
import { UpcomingModulePage } from '@/pages/modules/UpcomingModulePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

function HospitalMapShell() {
  const { isAuthenticated } = useAuth()
  if (isAuthenticated) {
    return <DashboardLayout />
  }
  return <PublicLayout />
}

export default function App() {
  return (
    <InitialPreloader>
      <AuthProvider>
        <NotificationProvider>
          <SocketProvider>
            <BrowserRouter>
            <Routes>
              {/* Public Landing */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<LandingPage />} />
              </Route>

              {/* Public Visitor Room Finder (Token-secured, no hospital login required) */}
              <Route path="/visitor/navigate/:token" element={<VisitorNavigationPage />} />

              {/* Full-Page 3D Hospital Digital Twin */}
              <Route element={<HospitalMapShell />}>
                <Route
                  path="/hospital/3d-map"
                  element={
                    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
                      <Hospital3DMapPage />
                    </div>
                  }
                />
              </Route>

              {/* Auth */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register/patient" element={<PatientRegisterPage />} />

              {/* Patient / Visitor Portal */}
              <Route element={<ProtectedRoute allowedRoles={['patient']} />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/patient" element={<Navigate to="/patient/dashboard" replace />} />
                  <Route path="/patient/dashboard" element={<PatientDashboard />} />
                  <Route path="/patient/appointments" element={<PatientAppointmentsPage />} />
                  <Route path="/patient/respiratory-monitoring" element={<PatientRespiratoryPage />} />
                  <Route path="/patient/emergency-guidance" element={<Navigate to="/patient/dashboard" replace />} />
                  <Route path="/patient/settings" element={<PatientSettingsPage />} />
                  <Route path="/patient/modules/:moduleSlug" element={<UpcomingModulePage />} />
                </Route>
              </Route>

              {/* Medical Staff Portal */}
              <Route element={<ProtectedRoute allowedRoles={['staff']} />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/staff" element={<Navigate to="/staff/dashboard" replace />} />
                  <Route path="/staff/dashboard" element={<StaffDashboard />} />
                  <Route path="/staff/appointments" element={<StaffAppointmentsPage />} />
                  <Route path="/staff/respiratory-monitoring" element={<StaffRespiratoryPage />} />
                  <Route
                    path="/staff/respiratory-monitoring/:patientId"
                    element={<PatientMonitoringDetailPage />}
                  />
                  <Route path="/staff/crowd-monitoring" element={<StaffCrowdPage />} />
                  <Route path="/staff/emergency-alerts" element={<StaffEmergencyAlertsPage />} />
                  <Route path="/staff/modules/:moduleSlug" element={<UpcomingModulePage />} />
                </Route>
              </Route>

              {/* Hospital Administrator Portal */}
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route element={<DashboardLayout />}>
                  <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                  <Route path="/admin/dashboard" element={<AdminDashboard />} />
                  <Route path="/admin/emergency-management" element={<Navigate to="/admin/emergency-simulation" replace />} />
                  <Route path="/admin/emergency-simulation" element={<AdminEmergencySimulatorPage mode="simulation" />} />
                  <Route path="/admin/appointments" element={<AdminAppointmentsPage />} />
                  <Route path="/admin/hospital-layout" element={<AdminHospitalLayoutPage />} />
                  <Route path="/admin/respiratory-monitoring" element={<Navigate to="/admin/dashboard" replace />} />
                  <Route path="/admin/crowd-management" element={<AdminCrowdPage />} />
                  <Route path="/admin/settings" element={<AdminSettingsPage />} />
                  <Route path="/admin/modules/:moduleSlug" element={<UpcomingModulePage />} />
                </Route>
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </SocketProvider>
      </NotificationProvider>
    </AuthProvider>
    </InitialPreloader>
  )
}
