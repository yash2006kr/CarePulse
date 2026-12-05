import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4 p-6 text-center">
          <p className="text-3xl font-bold text-teal-700">404</p>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-slate-900">Page Not Found</h1>
            <p className="text-sm text-slate-600">
              The CarePulse route you requested does not exist or has moved.
            </p>
          </div>
          <Button asChild>
            <Link to="/">
              <ArrowLeft className="h-4 w-4" />
              Back to CarePulse Home
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
