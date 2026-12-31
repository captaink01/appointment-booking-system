import { DateTime } from 'luxon';
export const money = (n: number | string) =>
  Number(n).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: Number(n) % 1 === 0 ? 0 : 2,
  });
export const local = (value: string, zone: string) =>
  DateTime.fromISO(value, { zone }).setLocale('en-US');
export const today = (zone: string) =>
  DateTime.now().setZone(zone).setLocale('en-US').startOf('day');
export const format = (iso: string, zone: string, pattern = 'ccc, LLL d · h:mm a') =>
  local(iso, zone).toFormat(pattern);
export const message = (err: unknown) =>
  err instanceof Error ? err.message : 'Something went wrong. Please try again.';
export const read = (key: string) => {
  try {
    return localStorage.getItem('bookly.' + key);
  } catch {
    return null;
  }
};
export function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem('bookly.' + key);
    else localStorage.setItem('bookly.' + key, value);
    return true;
  } catch {
    return false;
  }
}
