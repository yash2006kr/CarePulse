import { apiRequest } from './api'

export interface AiChatResponse {
  ok: boolean
  reply: string
  interactionId: string | null
  model: string
  createdAt: string
}

export interface AiStatusResponse {
  configured: boolean
  model: string
}

export function fetchAiStatus(token: string) {
  return apiRequest<AiStatusResponse>('/ai/status', {}, token)
}

export function sendAiChatMessage(
  token: string,
  payload: { message: string; previousInteractionId?: string | null },
) {
  return apiRequest<AiChatResponse>(
    '/ai/chat',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
}
