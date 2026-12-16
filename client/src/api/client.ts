import type {
  AuthResponse,
  User,
  Service,
  Appointment,
  AvailabilityResponse,
  AvailabilityBlock,
  AppointmentStatus,
} from '../types';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (!res.ok) {
    let message = `Request failed with ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      /* response had no JSON body */
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  register: (email: string, password: string, name: string) =>
    request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    }),

  login: (email: string, password: string) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  listServices: () => request<Service[]>('/api/services'),

  listAvailability: (serviceId: number, date: string) =>
    request<AvailabilityResponse>(
      `/api/availability?serviceId=${serviceId}&date=${date}`,
    ),

  book: (serviceId: number, startTime: string, token: string) =>
    request<Appointment>(
      '/api/appointments',
      { method: 'POST', body: JSON.stringify({ serviceId, startTime }) },
      token,
    ),

  myAppointments: (token: string) =>
    request<Appointment[]>('/api/appointments/mine', {}, token),
 
 
  cancelAppointment: (id: number, token: string) =>
  request<Appointment>(
    `/api/appointments/${id}/cancel`,
    { method: 'PATCH' },
    token,
  ),

  ownerAppointments: (token: string) =>
    request<Appointment[]>('/api/owner/appointments', {}, token),

  updateAppointmentStatus: (id: number, status: AppointmentStatus, token: string) =>
    request<Appointment>(
      `/api/owner/appointments/${id}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token,
    ),

  ownerAvailability: (token: string) =>
    request<AvailabilityBlock[]>('/api/owner/availability', {}, token),

  replaceOwnerAvailability: (
    blocks: { dayOfWeek: number; startTime: string; endTime: string }[],
    token: string,
  ) =>
    request<AvailabilityBlock[]>(
      '/api/owner/availability',
      { method: 'PUT', body: JSON.stringify({ blocks }) },
      token,
    ),

    createService: (
  data: { name: string; description?: string | null; duration: number; price: number },
  token: string,
) =>
  request<Service>(
    '/api/owner/services',
    { method: 'POST', body: JSON.stringify(data) },
    token,
  ),
  
    updateService: (
  id: number,
  data: { name?: string; description?: string | null; duration?: number; price?: number },
  token: string,
) =>
  request<Service>(
    `/api/owner/services/${id}`,
    { method: 'PUT', body: JSON.stringify(data) },
    token,
  ),

deleteService: (id: number, token: string) =>
  request<void>(`/api/owner/services/${id}`, { method: 'DELETE' }, token),
};

export type { User };