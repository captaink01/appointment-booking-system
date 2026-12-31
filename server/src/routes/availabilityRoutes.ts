import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { param } from '../services/validation';
import { slotsFor, editable } from '../services/scheduling';
import { requireAuth, requireClient } from '../middleware/authMiddleware';
const router = Router();
router.get('/', async (req, res) => {
  const { serviceId, date } = z
    .strictObject({ serviceId: param, date: z.iso.date() })
    .parse(req.query);
  const { service, slots } = await slotsFor(prisma, serviceId, date);
  res.json({ serviceId, date, serviceName: service.name, duration: service.duration, slots });
});
router.get('/reschedule/:id', requireAuth, requireClient, async (req, res) => {
  const old = await editable(prisma, param.parse(req.params.id), req.user!.id);
  const { slots } = await slotsFor(
    prisma,
    old.serviceId,
    z.iso.date().parse(req.query.date),
    old.id,
  );
  res.json({ slots: slots.filter((s) => s !== old.startTime.toISOString()) });
});
export default router;
