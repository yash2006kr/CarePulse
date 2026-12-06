import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Header } from '@/components/dashboard/Header'
import { CarePulseAssistant } from '@/components/assistant/CarePulseAssistant'
import { StaffAdminSosRinger } from '@/components/emergency/StaffAdminSosRinger'

export function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="cp-ambient-shell flex min-h-screen text-slate-900">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 overflow-x-hidden p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      <CarePulseAssistant />
      <StaffAdminSosRinger />
    </div>
  )
}
