import { Router, type Response } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config, production } from '../config';
import { prisma } from '../lib/prisma';
import { hashPassword, verifyPassword } from '../utils/password';
import { publicUser, unauthorized } from '../middleware/authMiddleware';
import { Problem } from '../middleware/errorHandler';
const router = Router();
const login = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(256),
});
const signup = login.extend({
  name: z.string().trim().min(1).max(80),
  password: z
    .string()
    .min(8)
    .refine((p) => Buffer.byteLength(p) <= 72),
});
const retired = new Set(['owner@example.com', 'client@example.com']);
const cookie = { httpOnly: true, secure: production, sameSite: 'lax' as const, path: '/api/auth' };
const week = 7 * 86400000;
function newToken() {
  return randomBytes(32).toString('base64url');
}
function digest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
function respond(res: Response, session: { id: string; user: object }, token: string) {
  const accessToken = jwt.sign({ sid: session.id }, config.secret, {
    expiresIn: '15m',
    issuer: 'bookly',
  });
  res
    .cookie('bookly_refresh', token, { ...cookie, maxAge: week })
    .json({ user: session.user, accessToken });
}
async function start(res: Response, userId: number) {
  const token = newToken();
  await prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  const session = await prisma.session.create({
    data: { userId, digest: digest(token), expiresAt: new Date(Date.now() + week) },
    include: { user: { select: publicUser } },
  });
  respond(res, session, token);
}
router.post('/register', async (req, res) => {
  const { name, email, password } = signup.parse(req.body);
  if (retired.has(email)) throw new Problem(409, 'Choose a different email.');
  const user = await prisma.user.create({
    data: { name, email, password: await hashPassword(password) },
  });
  await start(res.status(201), user.id);
});
router.post('/login', async (req, res) => {
  const { email, password } = login.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || retired.has(email) || !(await verifyPassword(password, user.password)))
    throw new Problem(401, 'Invalid email or password.');
  await start(res, user.id);
});
router.post('/refresh', async (req, res) => {
  const prior = req.cookies.bookly_refresh;
  if (typeof prior !== 'string') throw unauthorized();
  const token = newToken();
  const session = await prisma.$transaction(async (tx) => {
    // A conditional update consumes each previous digest at most once.
    const updated = await tx.session.updateMany({
      where: { digest: digest(prior), expiresAt: { gt: new Date() } },
      data: { digest: digest(token), expiresAt: new Date(Date.now() + week) },
    });
    if (!updated.count) throw unauthorized();
    return tx.session.findUniqueOrThrow({
      where: { digest: digest(token) },
      include: { user: { select: publicUser } },
    });
  });
  respond(res, session, token);
});
router.post('/logout', async (req, res) => {
  if (typeof req.cookies.bookly_refresh === 'string')
    await prisma.session.deleteMany({ where: { digest: digest(req.cookies.bookly_refresh) } });
  res.clearCookie('bookly_refresh', cookie).sendStatus(204);
});
export default router;
