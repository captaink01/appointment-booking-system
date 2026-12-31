import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../lib/prisma';
import { Problem } from './errorHandler';
export const publicUser = { id: true, name: true, email: true, role: true } as const;
export const unauthorized = () => new Problem(401, 'Please sign in again.');
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = req.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) throw unauthorized();
  let payload;
  try {
    payload = jwt.verify(token, config.secret, { algorithms: ['HS256'], issuer: 'bookly' });
  } catch {
    throw unauthorized();
  }
  if (typeof payload === 'string' || typeof payload.sid !== 'string') throw unauthorized();
  // Re-read the role and revocation state, including for unexpired access tokens.
  const session = await prisma.session.findUnique({
    where: { id: payload.sid },
    include: { user: { select: publicUser } },
  });
  if (!session || session.expiresAt <= new Date()) throw unauthorized();
  req.user = session.user;
  next();
};
export const requireOwner: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'OWNER') throw new Problem(403, 'Owner access required');
  next();
};
export const requireClient: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'CLIENT') throw new Problem(403, 'Client access required');
  next();
};
