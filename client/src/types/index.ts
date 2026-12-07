export type Role = 'CLIENT' | 'OWNER';
export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface Service {
  id: number;
  name: string;
  description: string | null;
  duration: number;
  price: number;
  createdAt: string;
}

export interface AvailabilityBlock {
  id: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  ownerId: number;
}

export interface Appointment {
  id: number;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  userId: number;
  serviceId: number;
  createdAt: string;
  service?: { id: number; name: string; duration: number };
  user?: { id: number; name: string; email: string };
}

export interface AvailabilityResponse {
  date: string;
  serviceId: number;
  serviceName: string;
  duration: number;
  slots: string[];
}