import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { asyncWrapper } from '../utils/asyncWrapper';
import { requireAuth, requireOwner } from '../middleware/authMiddleware';

const router = Router();
router.use(requireAuth, requireOwner); // every route below is owner-only

router.get('/appointments', asyncWrapper(async (_req: Request, res: Response) => {
  const appointments = await prisma.appointment.findMany({
    include: {
      user: { select: { id: true, name: true, email: true } },
      service: { select: { id: true, name: true, duration: true } },
    },
    orderBy: { startTime: 'asc' },
  });
  res.json(appointments);
}));

router.patch('/appointments/:id', asyncWrapper(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' };
  if (!status) return res.status(400).json({ error: 'status is required' });
  const updated = await prisma.appointment.update({ where: { id }, data: { status } });
  res.json(updated);
}));

router.post('/services', asyncWrapper(async (req: Request, res: Response) => {
  const { name, description, duration, price } = req.body as {
    name?: string; description?: string; duration?: number; price?: number;
  };
  if (!name || !duration || price === undefined) {
    return res.status(400).json({ error: 'name, duration, and price are required' });
  }
  const service = await prisma.service.create({
    data: { name, description: description ?? null, duration, price },
  });
  res.status(201).json(service);
}));

router.put('/services/:id', asyncWrapper(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid service id' });
  }
  const { name, description, duration, price } = req.body as {
    name?: string;
    description?: string | null;
    duration?: number;
    price?: number;
  };
  const updated = await prisma.service.update({
    where: { id },
    data: {
      ...(name !== undefined && { name }),
      ...(description !== undefined && { description }),
      ...(duration !== undefined && { duration }),
      ...(price !== undefined && { price }),
    },
  });
  res.json(updated);
}));

router.delete('/services/:id', asyncWrapper(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid service id' });
  }

  // Refuse to delete if any appointment references it (past or future).
  // The DB enforces this with a FK constraint, but we return a clear message.
  const appointmentCount = await prisma.appointment.count({ where: { serviceId: id } });
  if (appointmentCount > 0) {
    return res.status(400).json({
      error: `Cannot delete: ${appointmentCount} appointment(s) reference this service. Archive it instead.`,
    });
  }

  await prisma.service.delete({ where: { id } });
  res.status(204).send();
}));

router.get('/availability', asyncWrapper(async (req: Request, res: Response) => {
  const availability = await prisma.availability.findMany({
    where: { ownerId: req.user!.id },
    orderBy: { dayOfWeek: 'asc' },
  });
  res.json(availability);
}));

router.put('/availability', asyncWrapper(async (req: Request, res: Response) => {
  const { blocks } = req.body as {
    blocks?: { dayOfWeek: number; startTime: string; endTime: string }[];
  };
  if (!Array.isArray(blocks)) {
    return res.status(400).json({ error: 'blocks must be an array' });
  }
  await prisma.availability.deleteMany({ where: { ownerId: req.user!.id } });
  await prisma.availability.createMany({
    data: blocks.map((b) => ({ ...b, ownerId: req.user!.id })),
  });
  const created = await prisma.availability.findMany({
    where: { ownerId: req.user!.id },
    orderBy: { dayOfWeek: 'asc' },
  });
  res.json(created);
}));

export default router;