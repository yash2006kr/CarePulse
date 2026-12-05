export const API_BASE =
  (
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    (import.meta.env.VITE_API_URL as string | undefined)
  )
    ?.trim()
    .replace(/\/$/, '') || '/api'

export const SOCKET_URL =
  (import.meta.env.VITE_SOCKET_URL as string | undefined)?.trim().replace(/\/$/, '') ||
  (API_BASE.startsWith('http') ? API_BASE.replace(/\/api$/, '') : '')

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.error || `Request failed with status ${response.status}`)
  }

  return response.json() as Promise<T>
}
