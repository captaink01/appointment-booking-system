import express from 'express';
import { randomUUID } from 'node:crypto';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { config, production } from './config';
import { prisma } from './lib/prisma';
import { Problem, errorHandler } from './middleware/errorHandler';
import auth from './routes/authRoutes';
import owner from './routes/ownerRoutes';
import availability from './routes/availabilityRoutes';
import appointments from './routes/appointmentRoutes';
export function createApp() {
  const app = express();
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? (production ? 1 : 0)));
  app.use(helmet(), cors({ origin: config.origins, credentials: true }));
  app.use((req, res, next) => {
    res.set({ 'X-Request-Id': randomUUID(), 'Cache-Control': 'no-store' });
    const origin = req.get('Origin');
    if (
      origin &&
      !config.origins.includes(origin) &&
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method)
    )
      throw new Problem(403, 'Origin not allowed');
    next();
  });
  app.use(express.json({ limit: '32kb' }), cookieParser());
  const limit = (n: number) =>
    rateLimit({
      limit: n,
      windowMs: 60000,
      legacyHeaders: false,
      standardHeaders: 'draft-8',
      message: { error: 'Please wait a minute before trying again.' },
    });
  app.use('/api', limit(300));
  app.post(['/api/auth/register', '/api/auth/login'], limit(20));
  app.get(['/health', '/api/health'], async (_req, res) => {
    try {
      await prisma.session.findFirst({ select: { id: true } });
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'unavailable' });
    }
  });
  app.get('/api/services', async (_req, res) => {
    res.json(await prisma.service.findMany({ where: { archived: false }, orderBy: { id: 'asc' } }));
  });
  app.get('/api/config', async (_req, res) => {
    const privateOwner = await prisma.user.findFirst({
      where: { role: 'OWNER', email: { not: 'owner@example.com' } },
      select: { id: true },
    });
    res.json({ zone: config.zone, accepting: !!privateOwner });
  });
  app.use('/api/auth', auth);
  app.use('/api/owner', owner);
  app.use('/api/availability', availability);
  app.use('/api/appointments', appointments);
  app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));
  app.use(errorHandler);
  return app;
}
