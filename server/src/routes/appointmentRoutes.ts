import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth, requireClient } from '../middleware/authMiddleware';
import { reserve, transition } from '../services/scheduling';
import { param, id, time } from '../services/validation';
const router = Router();
router.use(requireAuth, requireClient);
router.post('/', async (req, res) => {
  const { serviceId, startTime } = z
    .strictObject({ serviceId: id, startTime: time })
    .parse(req.body);
  res.status(201).json(await reserve(req.user!.id, startTime, serviceId));
});
router.get('/mine', async (req, res) => {
  const page = param.default(1).parse(req.query.page);
  res.json(
    await prisma.appointment.findMany({
      where: { userId: req.user!.id },
      orderBy: [{ startTime: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * 20,
      take: 20,
    }),
  );
});
router.patch('/:id/cancel', async (req, res) =>
  res.json(await transition(param.parse(req.params.id), 'CANCELLED', req.user!.id)),
);
router.patch('/:id/reschedule', async (req, res) => {
  const { startTime } = z.strictObject({ startTime: time }).parse(req.body);
  res.json(await reserve(req.user!.id, startTime, undefined, param.parse(req.params.id)));
});
export default router;
