import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { asyncWrapper } from '../utils/asyncWrapper';
import { seedDatabase } from '../lib/seedDatabase';

const router = Router();

router.post('/', asyncWrapper(async (req: Request, res: Response) => {
  const SEED_TOKEN = process.env.SEED_TOKEN;

  if (!SEED_TOKEN) {
    return res.status(403).json({ error: 'Seeding is not configured' });
  }
  if (req.headers['x-seed-token'] !== SEED_TOKEN) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const result = await seedDatabase(prisma);
  res.json({ ok: true, ...result });
}));

export default router;