import type { User, Service, Status, Summary, Hours, Page, Visit, Customer, Query } from '../types';
import { write } from '../lib';
let access = '';
let restoring: Promise<User> | null = null;
type Session = { accessToken: string; user: User };
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
async function request<T>(path: string, method = 'GET', body?: unknown, retry = true): Promise<T> {
  const headers: Record<string, string> = {};
  const token = access;
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch('/api' + path, {
    headers,
    method,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(70000),
  });
  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    try {
      if (token === access) await restore();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        forget();
        window.location.replace('/login');
      }
      throw err;
    }
    return request(path, method, body, false);
  }
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new ApiError(
      res.status,
      error?.error || 'Unable to reach the studio. Try again shortly.',
    );
  }
  return res.status === 204 ? (undefined as T) : res.json();
}
function accept(session: Session) {
  access = session.accessToken;
  write('session', '1');
  return session.user;
}
export function restore() {
  if (!restoring)
    restoring = request<Session>('/auth/refresh', 'POST')
      .then(accept)
      .finally(() => {
        restoring = null;
      });
  return restoring;
}
export const authenticate = (register: boolean, data: object) =>
  request<Session>(register ? '/auth/register' : '/auth/login', 'POST', data).then(accept);
export function forget() {
  access = '';
  write('session', null);
}
export async function logout() {
  if (restoring) await restoring.catch(() => {});
  await request('/auth/logout', 'POST');
  forget();
}
export const settings = () => request<{ zone: string; accepting: boolean }>('/config');
function params(query: Query) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) search.set(key, String(value));
  return '?' + search;
}
export const api = {
  services: (owner = false) => request<Service[]>(owner ? '/owner/services' : '/services'),
  saveService: (id: number | undefined, data: Partial<Service>) =>
    request<Service>('/owner/services' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', data),
  hours: () => request<Hours>('/owner/availability'),
  saveHours: (data: Hours) => request<Hours>('/owner/availability', 'PUT', data),
  appointments: (query: Query) => request<Page<Visit>>('/owner/appointments' + params(query)),
  customers: (query: Query) => request<Page<Customer>>('/owner/customers' + params(query)),
  summary: () => request<Summary>('/owner/summary'),
  mine: (page: number) => request<Visit[]>('/appointments/mine?page=' + page),
  slots: (id: number, date: string, move?: number) =>
    request<{ slots: string[] }>(
      move
        ? '/availability/reschedule/' + move + '?date=' + date
        : '/availability?serviceId=' + id + '&date=' + date,
    ).then((r) => r.slots),
  reserve: (serviceId: number, startTime: string, move?: number) =>
    move
      ? request<Visit>('/appointments/' + move + '/reschedule', 'PATCH', { startTime })
      : request<Visit>('/appointments', 'POST', { serviceId, startTime }),
  status: (id: number, status: Status, owner: boolean) =>
    owner
      ? request<Visit>('/owner/appointments/' + id, 'PATCH', { status })
      : request<Visit>('/appointments/' + id + '/cancel', 'PATCH'),
};
