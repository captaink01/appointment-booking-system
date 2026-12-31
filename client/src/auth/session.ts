import { createContext, useContext } from 'react';
import type { api } from '../api/client';
import type { User, Role } from '../types';
export const Context = createContext<{
  user: User | null;
  demo: boolean;
  zone: string;
  accepting: boolean;
  api: typeof api;
  explore: (role: Role, to?: string) => void;
  login: (user: User) => Promise<void>;
  leave: () => Promise<void>;
  tour: () => void;
  notify: (text: string) => void;
} | null>(null);
export function useSession() {
  return useContext(Context)!;
}
