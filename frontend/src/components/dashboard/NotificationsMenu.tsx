import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, Wifi, WifiOff } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/context/AuthContext'
import { useNotifications } from '@/context/NotificationContext'
import { useSocket } from '@/context/SocketContext'
import { cn } from '@/utils/cn'

export function NotificationsMenu() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { notificationsForRole, unreadCountForRole, markAsRead, markAllAsRead } = useNotifications()
  const { connectionState } = useSocket()

  if (!user) return null
  const items = notificationsForRole(user.role)
  const unread = unreadCountForRole(user.role)

  return (
    <div className="flex items-center gap-2">
      <span
        title={`Real-time status: ${connectionState}`}
        className={cn(
          'hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium sm:inline-flex',
          connectionState === 'connected'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
            : 'border-amber-200 bg-amber-50 text-amber-800',
        )}
      >
        {connectionState === 'connected' ? (
          <Wifi className="h-3 w-3" />
        ) : (
          <WifiOff className="h-3 w-3" />
        )}
        {connectionState === 'connected' ? 'Live' : 'Syncing'}
      </span>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            {unread > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                {unread}
              </span>
            )}
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-80 sm:w-96">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <DropdownMenuLabel className="p-0">Notifications ({unread} unread)</DropdownMenuLabel>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markAllAsRead(user.role)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                <CheckCheck className="h-3 w-3" />
                Mark all read
              </button>
            )}
          </div>
          <DropdownMenuSeparator />

          {items.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-slate-500">No notifications yet.</div>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-1">
              {items.map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  onSelect={() => {
                    markAsRead(item.id)
                    if (item.linkTo) navigate(item.linkTo)
                  }}
                  className={cn(
                    'flex-col items-start gap-1 rounded-lg px-2.5 py-2',
                    !item.read && 'bg-teal-50/50',
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-slate-900">{item.title}</span>
                    <Badge
                      variant={
                        item.severity === 'critical'
                          ? 'destructive'
                          : item.severity === 'warning'
                            ? 'warning'
                            : 'info'
                      }
                      className="shrink-0 px-1.5 py-0 text-[10px]"
                    >
                      {item.severity}
                    </Badge>
                  </div>
                  <p className="text-xs leading-snug text-slate-600">{item.description}</p>
                  <div className="flex w-full items-center justify-between text-[10px] text-slate-400">
                    <span>{item.timestamp}</span>
                    {item.linkTo && <span className="font-medium text-teal-700">Open details →</span>}
                  </div>
                </DropdownMenuItem>
              ))}
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
