import { useEffect, useMemo, useRef, useState } from 'react'
import { Bot, MessageSquare, RotateCcw, Send, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/AuthContext'
import { sendAiChatMessage } from '@/services/aiService'
import type { UserRole } from '@/types'
import { cn } from '@/utils/cn'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'error'
  text: string
  timestamp: string
}

const ROLE_PROMPTS: Record<UserRole, string[]> = {
  patient: [
    'Where is Cardiology located?',
    'Are waiting areas crowded right now?',
    'Explain my simulated respiratory status',
  ],
  staff: [
    'Summarize active respiratory alerts',
    'Which hospital zones are crowded?',
    'List available emergency exits',
  ],
  admin: [
    'Which zones currently exceed capacity?',
    'Summarize hospital floors & departments',
    'List 3D evacuation emergency exits',
  ],
}

function getWelcomeMessage(role: UserRole): ChatMessage {
  const intro =
    role === 'patient'
      ? 'Hello! I am CarePulse AI. Ask me about hospital rooms, appointments, less crowded waiting areas, or your simulated respiratory monitoring.'
      : role === 'staff'
        ? 'Hello! I am CarePulse AI. Ask me to summarize active respiratory triage alerts, ward locations, crowd congestion, or emergency exits.'
        : 'Hello! I am CarePulse AI. Ask me about hospital occupancy, crowd congestion zones, department locations, or 3D fire evacuation readiness.'
  return {
    id: 'welcome-msg',
    role: 'assistant',
    text: intro,
    timestamp: 'Ready',
  }
}

export function CarePulseAssistant() {
  const { user, token } = useAuth()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [interactionId, setInteractionId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    user ? [getWelcomeMessage(user.role)] : [],
  )
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const quickPrompts = useMemo(
    () => (user ? ROLE_PROMPTS[user.role] : []),
    [user],
  )

  useEffect(() => {
    if (user) {
      setMessages([getWelcomeMessage(user.role)])
      setInteractionId(null)
    }
  }, [user])

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, open, sending])

  if (!user || !token) return null

  const handleReset = () => {
    setInteractionId(null)
    setMessages([getWelcomeMessage(user.role)])
  }

  const submitMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim()
    if (!trimmed || sending) return

    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: nowLabel,
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setSending(true)

    try {
      const res = await sendAiChatMessage(token, {
        message: trimmed,
        previousInteractionId: interactionId,
      })
      if (res.interactionId) {
        setInteractionId(res.interactionId)
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          timestamp: new Date(res.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach CarePulse AI right now. Please try again.',
          timestamp: 'Error',
        },
      ])
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3 sm:bottom-5 sm:right-5">
      {open && (
        <section
          aria-label="CarePulse AI Chat Assistant"
          className="cp-glass flex h-[32rem] max-h-[75vh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl shadow-xl sm:w-96"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">CarePulse AI Assistant</h2>
                <p className="text-[11px] text-slate-500">Gemini · Non-diagnostic hospital support</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="Start new conversation"
                aria-label="Reset conversation"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Assistant"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-3.5">
            {messages.map((m) => (
              <div
                key={m.id}
                className={cn(
                  'flex flex-col gap-1',
                  m.role === 'user' ? 'items-end' : 'items-start',
                )}
              >
                <div
                  className={cn(
                    'max-w-[85%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-xs leading-relaxed',
                    m.role === 'user'
                      ? 'bg-teal-600 text-white'
                      : m.role === 'error'
                        ? 'border border-rose-200 bg-rose-50 text-rose-800'
                        : 'border border-slate-200 bg-white text-slate-800',
                  )}
                >
                  {m.text}
                </div>
                <span className="px-1 text-[10px] text-slate-400">{m.timestamp}</span>
              </div>
            ))}

            {sending && (
              <div className="flex items-start">
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500">
                  CarePulse AI is thinking...
                </div>
              </div>
            )}

            {messages.length <= 1 && !sending && quickPrompts.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-slate-500">Suggested questions</p>
                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void submitMessage(prompt)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-800 cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void submitMessage(input)
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask CarePulse AI..."
              disabled={sending}
              aria-label="Message CarePulse AI"
              className="h-9 text-xs"
            />
            <Button
              type="submit"
              size="sm"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="h-9 px-3 shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </section>
      )}

      {/* Floating Toggle Pill */}
      <Button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Minimize CarePulse AI' : 'Open CarePulse AI Assistant'}
        className="h-11 rounded-full px-4 shadow-lg"
      >
        {open ? <X className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
        <span className="text-xs font-semibold">{open ? 'Close AI' : 'Ask CarePulse AI'}</span>
        {!open && <MessageSquare className="h-3.5 w-3.5 opacity-80" />}
      </Button>
    </div>
  )
}
