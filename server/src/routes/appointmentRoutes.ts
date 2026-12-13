import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { asyncWrapper } from '../utils/asyncWrapper';
import { requireAuth } from '../middleware/authMiddleware';

const router = Router();

class SlotTakenError extends Error {
  constructor() { super('SLOT_TAKEN'); }
}

router.post('/', requireAuth, asyncWrapper(async (req: Request, res: Response) => {
  const { serviceId, startTime } = req.body as {
    serviceId?: number;
    startTime?: string;
  };

  if (!Number.isInteger(serviceId) || !startTime) {
    return res.status(400).json({ error: 'serviceId and startTime are required' });
  }

  const service = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!service) return res.status(404).json({ error: 'Service not found' });

  const start = new Date(startTime);
  if (isNaN(start.getTime())) {
    return res.status(400).json({ error: 'startTime must be a valid ISO date' });
  }
  if (start.getTime() <= Date.now()) {
    return res.status(400).json({ error: 'startTime must be in the future' });
  }

  const end = new Date(start.getTime() + service.duration * 60_000);

  // The requested slot must fit inside the owner's availability for that weekday
  const dayOfWeek = start.getUTCDay();
  const availability = await prisma.availability.findMany({ where: { dayOfWeek } });
  if (availability.length === 0) {
    return res.status(400).json({ error: 'Business is closed on this day' });
  }

  const startMinutes = start.getUTCHours() * 60 + start.getUTCMinutes();
  const endMinutes   = end.getUTCHours()   * 60 + end.getUTCMinutes();
  const fits = availability.some((a) => {
    const [sh, sm] = a.startTime.split(':').map(Number);
    const [eh, em] = a.endTime.split(':').map(Number);
    return startMinutes >= sh * 60 + sm && endMinutes <= eh * 60 + em;
  });
  if (!fits) {
    return res.status(400).json({ error: 'Requested time is outside working hours' });
  }

  // Transaction: read-then-write must be atomic or two clients can double-book
  try {
    const appointment = await prisma.$transaction(
      async (tx) => {
        const conflict = await tx.appointment.findFirst({
          where: {
            status: { in: ['PENDING', 'CONFIRMED'] },
            startTime: { lt: end },
            endTime:   { gt: start },
          },
        });
        if (conflict) throw new SlotTakenError();

        return tx.appointment.create({
          data: {
            userId: req.user!.id,
            serviceId: service.id,
            startTime: start,
            endTime: end,
            status: 'PENDING',
          },
          include: { service: { select: { id: true, name: true, duration: true } } },
        });
      },
      { isolationLevel: 'Serializable' },
    );

    return res.status(201).json(appointment);
  } catch (err) {
    if (err instanceof SlotTakenError) {
      return res.status(409).json({ error: 'That time slot is already booked' });
    }
    throw err;
  }
}));

router.get('/mine', requireAuth, asyncWrapper(async (req: Request, res: Response) => {
  const appointments = await prisma.appointment.findMany({
    where: { userId: req.user!.id },
    include: { service: { select: { id: true, name: true, duration: true } } },
    orderBy: { startTime: 'asc' },
  });
  res.json(appointments);
}));

router.patch('/:id/cancel', requireAuth, asyncWrapper(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid appointment id' });
  }

  const appointment = await prisma.appointment.findUnique({ where: { id } });
  if (!appointment) {
    return res.status(404).json({ error: 'Appointment not found' });
  }
  if (appointment.userId !== req.user!.id) {
    return res.status(403).json({ error: 'You can only cancel your own appointments' });
  }
  if (appointment.status === 'CANCELLED' || appointment.status === 'COMPLETED') {
    return res.status(400).json({ error: `Cannot cancel a ${appointment.status.toLowerCase()} appointment` });
  }
  if (appointment.startTime.getTime() <= Date.now()) {
    return res.status(400).json({ error: 'Cannot cancel a past appointment' });
  }

  const updated = await prisma.appointment.update({
    where: { id },
    data: { status: 'CANCELLED' },
    include: { service: { select: { id: true, name: true, duration: true } } },
  });
  res.json(updated);
}));

export default router;