export type Role = 'CLIENT' | 'OWNER';
export type Person = { id: number; name: string; email: string };
export type User = Person & { role: Role };
export type Service = {
  id: number;
  name: string;
  description: string | null;
  duration: number;
  price: string | number;
  archived: boolean;
};
export type Status = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
export type Visit = {
  id: number;
  serviceId: number;
  userId: number;
  bookedName: string;
  bookedPrice: string | number;
  startTime: string;
  endTime: string;
  status: Status;
  user?: Person;
};
export type Block = { dayOfWeek: number; startTime: string; endTime: string };
export type Hours = { blocks: Block[]; closures: string[] };
export type Page<T> = { items: T[]; total: number; take: number };
export type Summary = {
  visits: number;
  customers: number;
  pending: number;
  revenue: number | string;
};
export type Customer = Person & { _count: { appointments: number } };
export type Query = {
  page: number;
  date?: string;
  days?: number;
  q?: string;
  status?: string;
  customer?: number;
};
