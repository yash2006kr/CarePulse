import { Link } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-2">
          <Logo />
          <p className="max-w-md text-xs leading-relaxed text-slate-500">
            CarePulse — AI-powered smart hospital ecosystem connecting patient care, monitoring, 3D
            wayfinding, and emergency coordination.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-sm text-slate-600">
          <a href="#home" className="hover:text-slate-900">
            Home
          </a>
          <a href="#about" className="hover:text-slate-900">
            About
          </a>
          <a href="#features" className="hover:text-slate-900">
            Features
          </a>
          <a href="#contact" className="hover:text-slate-900">
            Contact
          </a>
          <Link to="/login" className="font-medium text-teal-700 hover:text-teal-800">
            Login
          </Link>
        </div>
      </div>
    </footer>
  )
}
