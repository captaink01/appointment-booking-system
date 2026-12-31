import { Router } from 'express';
import { z } from 'zod';
import { DateTime } from 'luxon';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { requireAuth, requireOwner } from '../middleware/authMiddleware';
import { edit, localDay, transition } from '../services/scheduling';
import { hours, param, service } from '../services/validation';
import { Problem } from '../middleware/errorHandler';

const router = Router();
router.use(requireAuth, requireOwner);
const status = z.enum(['CONFIRMED', 'COMPLETED', 'CANCELLED']);
const search = z.object({ q: z.string().trim().max(100).default(''), page: param.default(1) });
const filters = search.extend({
  date: z.iso.date().optional(),
  days: z.coerce.number().int().min(1).max(7).default(1),
  status: z.enum(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED']).optional(),
  customer: param.optional(),
});
const user = { select: { id: true, email: true, name: true } };
const contains = (q: string) => ({ contains: q, mode: 'insensitive' as const });
router.get('/appointments', async (req, res) => {
  const { date, days, q, status, page, customer } = filters.parse(req.query);
  const day = date ? localDay(date) : null;
  const where: Prisma.AppointmentWhereInput = {
    status,
    userId: customer,
    startTime: day ? { gte: day.toJSDate(), lt: day.plus({ days }).toJSDate() } : undefined,
    OR: q
      ? [
          { user: { name: contains(q) } },
          { user: { email: contains(q) } },
          { bookedName: contains(q) },
        ]
      : undefined,
  };
  const take = date ? 100 : 20;
  const [items, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      include: { user },
      orderBy: [{ startTime: date ? 'asc' : 'desc' }, { id: 'asc' }],
      skip: (page - 1) * take,
      take,
    }),
    prisma.appointment.count({ where }),
  ]);
  res.json({ items, total, take });
});
router.get('/summary', async (_req, res) => {
  const today = DateTime.now().setZone(config.zone).startOf('day');
  const [pending, visits, revenue, customers] = await Promise.all([
    prisma.appointment.count({ where: { status: 'PENDING' } }),
    prisma.appointment.count({
      where: {
        status: { not: 'CANCELLED' },
        startTime: { gte: today.toJSDate(), lt: today.plus({ days: 1 }).toJSDate() },
      },
    }),
    prisma.appointment.aggregate({ where: { status: 'COMPLETED' }, _sum: { bookedPrice: true } }),
    prisma.user.count({ where: { role: 'CLIENT', appointments: { some: {} } } }),
  ]);
  res.json({ pending, visits, customers, revenue: revenue._sum.bookedPrice ?? 0 });
});
router.get('/customers', async (req, res) => {
  const { page, q } = search.parse(req.query);
  const where: Prisma.UserWhereInput = {
    role: 'CLIENT',
    appointments: { some: {} },
    OR: q ? [{ name: contains(q) }, { email: contains(q) }] : undefined,
  };
  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: { ...user.select, _count: { select: { appointments: true } } },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 20,
      skip: (page - 1) * 20,
    }),
    prisma.user.count({ where }),
  ]);
  res.json({ items, total, take: 20 });
});
router.patch('/appointments/:id', async (req, res) => {
  const data = z.strictObject({ status }).parse(req.body);
  res.json(await transition(param.parse(req.params.id), data.status));
});
router.get('/services', async (_req, res) =>
  res.json(await prisma.service.findMany({ orderBy: { id: 'asc' } })),
);
router.post('/services', async (req, res) => {
  const data = service.parse(req.body);
  res.status(201).json(await edit((tx) => tx.service.create({ data })));
});
router.put('/services/:id', async (req, res) => {
  const id = param.parse(req.params.id);
  const data = service
    .extend({ archived: z.boolean() })
    .partial()
    .refine((v) => Object.keys(v).length > 0)
    .parse(req.body);
  res.json(await edit((tx) => tx.service.update({ where: { id }, data })));
});
router.delete('/services/:id', async (req, res) => {
  const id = param.parse(req.params.id);
  await edit(async (tx) => {
    if (await tx.appointment.count({ where: { serviceId: id } }))
      throw new Problem(409, 'Archive this service to preserve appointment history.');
    return tx.service.delete({ where: { id } });
  });
  res.sendStatus(204);
});
async function schedule(tx: Prisma.TransactionClient, ownerId: number) {
  const blocks = await tx.availability.findMany({
    where: { ownerId },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });
  const closures = await tx.closure.findMany({ orderBy: { date: 'asc' } });
  return { blocks, closures: closures.map((c) => c.date) };
}
router.get('/availability', async (req, res) => res.json(await schedule(prisma, req.user!.id)));
router.put('/availability', async (req, res) => {
  const ownerId = req.user!.id;
  const { blocks, closures } = hours.parse(req.body);
  res.json(
    await edit(async (tx) => {
      await tx.availability.deleteMany({ where: { ownerId } });
      if (blocks.length)
        await tx.availability.createMany({ data: blocks.map((b) => ({ ...b, ownerId })) });
      if (closures) {
        await tx.closure.deleteMany();
        if (closures.length)
          await tx.closure.createMany({ data: [...new Set(closures)].map((date) => ({ date })) });
      }
      return schedule(tx, ownerId);
    }),
  );
});
export default router;
