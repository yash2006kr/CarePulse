import { useState, type FormEvent } from 'react'
import { Mail, MapPin, Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { SuccessBanner } from '@/components/common/StateViews'

export function ContactSection() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [submitted, setSubmitted] = useState(false)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !email.trim() || !message.trim()) return
    setSubmitted(true)
    setName('')
    setEmail('')
    setMessage('')
  }

  return (
    <section id="contact" className="bg-white py-16 sm:py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Contact &amp; Onboarding</p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Bring CarePulse to Your Healthcare Facility
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Have questions about CarePulse deployment, department integration, or upcoming safety
            modules? Send a note to our hospital systems team.
          </p>

          <div className="space-y-3 pt-2 text-sm text-slate-600">
            <div className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-teal-700" />
              <span>carepulse-support@hospital-demo.org</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 text-teal-700" />
              <span>+91 80 4100 2200 (Demo Desk)</span>
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 text-teal-700" />
              <span>Smart Hospital Command Center · Bengaluru</span>
            </div>
          </div>
        </div>

        <Card className="lg:col-span-7">
          <CardContent className="p-6">
            {submitted && (
              <div className="mb-4">
                <SuccessBanner message="Inquiry recorded in demo mode. Our clinical onboarding team will follow up." />
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="contact-name">Full Name</Label>
                  <Input
                    id="contact-name"
                    placeholder="Dr. Ananya Verma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-email">Work Email</Label>
                  <Input
                    id="contact-email"
                    type="email"
                    placeholder="name@hospital.org"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-msg">Message</Label>
                <textarea
                  id="contact-msg"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                  placeholder="Tell us about your hospital wards, occupancy, or safety goals..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                />
              </div>
              <Button type="submit">Send Inquiry</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
