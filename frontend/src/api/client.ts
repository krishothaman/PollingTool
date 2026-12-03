export class ApiError extends Error {
  status: number
  fields?: Record<string, string>

  constructor(status: number, message: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }
}

export const sentence = (msg: string) => msg.charAt(0).toUpperCase() + msg.slice(1)

export function fieldMessage(label: string, msg: string | undefined): string | undefined {
  if (!msg) return undefined
  if (/^(is|must|only)\b/.test(msg)) return `${label} ${msg}`
  return sentence(msg)
}

export function generalMessage(err: unknown): string {
  if (err instanceof ApiError) return err.fields ? '' : sentence(err.message)
  return 'Something went wrong. Try again.'
}

const fallbackMessage = (status: number) =>
  status === 429
    ? 'Too many requests. Wait a moment and try again.'
    : status >= 500
      ? 'Something went wrong on our side. Try again.'
      : 'Request failed'

export async function apiRequest<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      credentials: 'include',
      headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.")
  }

  if (res.status === 204) return undefined as T

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? fallbackMessage(res.status), data?.fields)
  }
  return data as T
}
