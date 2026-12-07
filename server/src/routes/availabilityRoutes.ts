import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { asyncWrapper } from '../utils/asyncWrapper';
import { generateSlots } from '../lib/timeSlots';

const router = Router();

router.get('/', asyncWrapper(async (req: Request, res: Response) => {
  const serviceId = Number(req.query.serviceId);
  const dateStr = String(req.query.date ?? '');

  if (!Number.isInteger(serviceId) || serviceId <= 0) {
    return res.status(400).json({ error: 'serviceId must be a positive integer' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return res.status(400).json({ error: 'date must be in YYYY-MM-DD format' });
  }

  const service = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!service) return res.status(404).json({ error: 'Service not found' });

  const targetDate = new Date(`${dateStr}T00:00:00.000Z`);
  if (isNaN(targetDate.getTime())) {
    return res.status(400).json({ error: 'Invalid date' });
  }

  const dayStart = targetDate;
  const dayEnd = new Date(targetDate.getTime() + 24 * 60 * 60 * 1000);
  const dayOfWeek = targetDate.getUTCDay();

  const [availability, booked] = await Promise.all([
    prisma.availability.findMany({ where: { dayOfWeek } }),
    prisma.appointment.findMany({
      where: {
        status: { in: ['PENDING', 'CONFIRMED'] },
        startTime: { lt: dayEnd },
        endTime: { gt: dayStart },
      },
      select: { startTime: true, endTime: true },
    }),
  ]);

  const slots = generateSlots(availability, booked, targetDate, service.duration);
  const now = Date.now();
  const futureSlots = slots.filter((s) => s.getTime() > now);

  res.json({
    date: dateStr,
    serviceId: service.id,
    serviceName: service.name,
    duration: service.duration,
    slots: futureSlots.map((s) => s.toISOString()),
  });
}));

export default router;