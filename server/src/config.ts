import 'dotenv/config';
import { IANAZone } from 'luxon';
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 24) throw Error('Set JWT_SECRET to a long private value');
export const production = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
const zone = process.env.BUSINESS_TIMEZONE || 'UTC';
if (!IANAZone.isValidZone(zone)) throw Error('Invalid BUSINESS_TIMEZONE');
export const config = {
  secret,
  zone,
  origins: (
    process.env.CORS_ORIGIN ||
    (production
      ? 'https://appointment-booking-system-gamma-three.vercel.app'
      : 'http://localhost:5173')
  )
    .split(',')
    .map((x) => x.trim().replace(/\/$/, '')),
};
