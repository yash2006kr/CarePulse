import { BedDouble, Building2, Compass, Layers } from 'lucide-react'
import type { AssignedRoomInfo } from '@/types'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface RoomDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  patientName: string
  patientCode: string
  departmentName: string
  room: AssignedRoomInfo
}

export function RoomDetailDialog({
  open,
  onOpenChange,
  patientName,
  patientCode,
  departmentName,
  room,
}: RoomDetailDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BedDouble className="h-5 w-5 text-teal-700" />
            Authorised Hospital Room Details
          </DialogTitle>
          <DialogDescription>
            Linked room metadata prepared for Part 4 3D hospital highlighting.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <p className="text-slate-500">Patient Name</p>
              <p className="mt-0.5 font-semibold text-slate-900">{patientName}</p>
            </div>
            <div>
              <p className="text-slate-500">Patient ID</p>
              <p className="mt-0.5 font-semibold text-slate-900">{patientCode}</p>
            </div>
            <div>
              <p className="text-slate-500">Room Number</p>
              <p className="mt-0.5 text-sm font-bold text-teal-800">
                Room {room.roomNumber} {room.bedNumber ? `(${room.bedNumber})` : ''}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Floor</p>
              <p className="mt-0.5 font-semibold text-slate-900">{room.floor}</p>
            </div>
            <div className="col-span-2">
              <p className="text-slate-500 flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-slate-400" /> Department &amp; Wing
              </p>
              <p className="mt-0.5 font-semibold text-slate-900">
                {departmentName} {room.wing ? `· ${room.wing}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/60 p-3.5 text-slate-700">
            <div className="flex items-start gap-2">
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
              <div>
                <p className="font-semibold text-slate-900">3D Wayfinding Integration Ready</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                  Room ID <code className="rounded bg-white px-1">{room.roomId || room.roomNumber}</code> is
                  linked to this patient record. Interactive 3D floor highlighting will connect in Part 4.
                </p>
              </div>
            </div>
            <Badge variant="info" className="shrink-0">
              <Layers className="h-3 w-3" /> Part 4
            </Badge>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
