import type {
  ApiClient,
  ApiErrorResponse,
  ConfirmHoldsResponse,
  CreateHoldsResponse,
  Event,
  GetEventSeatsResponse,
  User,
} from '../types/api'

type HttpMethod = 'GET' | 'POST' | 'DELETE'

type RequestOptions = {
  method?: HttpMethod
  body?: unknown
  expectNoContent?: boolean
}

export class FetchApiClient implements ApiClient {
  private readonly baseUrl: string

  constructor(baseUrl = import.meta.env.VITE_API_BASE_URL ?? '') {
    this.baseUrl = baseUrl.replace(/\/+$/, '')
  }

  getUsers(): Promise<User[]> {
    return this.request<User[]>(this.endpoint('users'))
  }

  getEvents(): Promise<Event[]> {
    return this.request<Event[]>(this.endpoint('events'))
  }

  getEvent(eventId: number): Promise<Event> {
    return this.request<Event>(this.endpoint('events', eventId))
  }

  getEventSeats(eventId: number): Promise<GetEventSeatsResponse> {
    return this.request<GetEventSeatsResponse>(this.endpoint('events', eventId, 'seats'))
  }

  createHolds(eventId: number, payload: { user_id: string; seat_ids: number[] }): Promise<CreateHoldsResponse> {
    return this.request<CreateHoldsResponse>(this.endpoint('events', eventId, 'holds'), {
      method: 'POST',
      body: payload,
    })
  }

  confirmHolds(payload: { user_id: string; hold_ids: number[] }): Promise<ConfirmHoldsResponse> {
    return this.request<ConfirmHoldsResponse>(this.endpoint('holds', 'confirm'), {
      method: 'POST',
      body: payload,
    })
  }

  releaseHold(holdId: number): Promise<void> {
    return this.request<void>(this.endpoint('holds', holdId), {
      method: 'DELETE',
      expectNoContent: true,
    })
  }

  private endpoint(...parts: Array<string | number>): string {
    return `/${parts.map((part) => encodeURIComponent(String(part))).join('/')}`
  }

  private url(path: string): string {
    return `${this.baseUrl}${path}`
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const response = await fetch(this.url(path), {
      method: options.method ?? 'GET',
      headers: this.headers(options.body),
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })

    if (!response.ok) {
      throw await this.readApiError(response)
    }

    if (options.expectNoContent || response.status === 204) {
      return undefined as T
    }

    return response.json() as Promise<T>
  }

  private headers(body: unknown): HeadersInit {
    if (body === undefined) {
      return {
        Accept: 'application/json',
      }
    }

    return {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    }
  }

  private async readApiError(response: Response): Promise<ApiErrorResponse> {
    const payload = await this.readJsonSafely(response)
    if (isApiErrorResponse(payload)) {
      return payload
    }

    return {
      detail: {
        code: `HTTP_${response.status}`,
        message: `La API respondio con HTTP ${response.status} sin el formato de error esperado.`,
      },
    }
  }

  private async readJsonSafely(response: Response): Promise<unknown> {
    try {
      return await response.json()
    } catch {
      return null
    }
  }
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (!isRecord(value) || !isRecord(value.detail)) {
    return false
  }

  const { code, message, seat_ids, hold_ids } = value.detail

  return (
    typeof code === 'string' &&
    typeof message === 'string' &&
    isOptionalNumberArray(seat_ids) &&
    isOptionalNumberArray(hold_ids)
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isOptionalNumberArray(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((item) => typeof item === 'number'))
}
