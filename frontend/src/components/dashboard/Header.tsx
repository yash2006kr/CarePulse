import { useEffect, useState } from 'react'
import { Menu, Volume2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import {
  isSosAudioUnlocked,
  playTestRing,
  subscribeSosAudioUnlock,
} from '@/utils/sosAlarmAudio'
import { Breadcrumbs } from './Breadcrumbs'
import { NotificationsMenu } from './NotificationsMenu'
import { ProfileMenu } from './ProfileMenu'

export function Header({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const { user } = useAuth()
  const isResponder = user?.role === 'staff' || user?.role === 'admin'
  const [audioReady, setAudioReady] = useState(() => isSosAudioUnlocked())

  useEffect(() => {
    if (!isResponder) return
    return subscribeSosAudioUnlock(setAudioReady)
  }, [isResponder])

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-white/70 bg-white/55 px-3 backdrop-blur-xl shadow-[0_4px_20px_rgba(15,23,42,0.03)] sm:gap-4 sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation drawer"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <Breadcrumbs />
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        {isResponder && (
          <button
            type="button"
            onClick={() => void playTestRing()}
            title="Test & arm SOS high-risk phone ringtone"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
              audioReady
                ? 'border-emerald-200 bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100/80'
                : 'border-amber-300 bg-amber-50/90 text-amber-800 hover:bg-amber-100'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{audioReady ? 'SOS Ring Ready' : 'Enable Ring'}</span>
          </button>
        )}
        <NotificationsMenu />
        <ProfileMenu />
      </div>
    </header>
  )
}
