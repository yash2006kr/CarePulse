import { AlertCircle, CheckCircle2, Inbox, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Alert } from '@/components/ui/alert'

export function LoadingState({ message = 'Loading clinical workspace...' }: { message?: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-teal-700" />
        <p className="text-sm font-medium text-slate-600">{message}</p>
      </CardContent>
    </Card>
  )
}

export function EmptyState({
  title = 'No records available',
  description = 'There are currently no items to display in this section.',
}: {
  title?: string
  description?: string
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-10 text-center">
      <Inbox className="mb-2.5 h-8 w-8 text-slate-400" />
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
    </div>
  )
}

export function ErrorState({
  message = 'Unable to load dashboard data.',
  onRetry,
}: {
  message?: string
  onRetry?: () => void
}) {
  return (
    <Alert variant="destructive" className="items-center justify-between">
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <div>
          <p className="font-semibold text-rose-900">Data Load Error</p>
          <p className="text-xs text-rose-700">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} className="border-rose-200 bg-white text-rose-700">
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </Button>
      )}
    </Alert>
  )
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <Alert variant="success" className="items-center">
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
      <p className="text-sm font-medium text-emerald-900">{message}</p>
    </Alert>
  )
}
