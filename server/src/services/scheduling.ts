import { DateTime } from 'luxon';
import { Prisma, type AppointmentStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { Problem } from '../middleware/errorHandler';
import { generateSlots } from '../lib/timeSlots';
export const active: AppointmentStatus[] = ['PENDING', 'CONFIRMED'];
export const localDay = (date: string) =>
  DateTime.fromISO(date, { zone: config.zone }).startOf('day');
type Tx = Prisma.TransactionClient;
// One business and one calendar. All schedule writes take the same short lock,
// including edits to hours and services. PostgreSQL also checks the range constraint.
export function edit<T>(work: (tx: Tx) => Promise<T>) {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(692314)`;
      return work(tx);
    },
    { isolationLevel: 'ReadCommitted', timeout: 12000, maxWait: 8000 },
  );
}
export async function slotsFor(tx: Tx, serviceId: number, date: string, exclude?: number) {
  const day = localDay(date);
  if (!day.isValid || day.toISODate() !== date) throw new Problem(400, 'Invalid calendar date');
  const [service, closed, windows, busy] = await Promise.all([
    tx.service.findFirst({ where: { id: serviceId, archived: false } }),
    tx.closure.findUnique({ where: { date } }),
    tx.availability.findMany({
      where: {
        dayOfWeek: day.weekday % 7,
        owner: { role: 'OWNER', email: { not: 'owner@example.com' } },
      },
    }),
    tx.appointment.findMany({
      where: {
        id: exclude ? { not: exclude } : undefined,
        status: { in: active },
        startTime: { lt: day.plus({ days: 1 }).toJSDate() },
        endTime: { gt: day.toJSDate() },
      },
      select: { startTime: true, endTime: true },
    }),
  ]);
  if (!service) throw new Problem(404, 'Service unavailable');
  return { service, slots: closed ? [] : generateSlots(windows, busy, day, service.duration) };
}
export async function editable(tx: Tx, id: number, userId?: number) {
  const appt = await tx.appointment.findFirst({ where: { id, userId } });
  if (!appt) throw new Problem(404, 'Appointment not found');
  if (!active.includes(appt.status)) throw new Problem(409, 'This appointment is already closed.');
  if (userId !== undefined && appt.startTime <= new Date())
    throw new Problem(409, 'The appointment has started.');
  return appt;
}
export function reserve(userId: number, startTime: string, serviceId?: number, id?: number) {
  return edit(async (tx) => {
    const old = id ? await editable(tx, id, userId) : null;
    const start = DateTime.fromISO(startTime, { zone: config.zone });
    if (!start.isValid || start.toMillis() <= Date.now())
      throw new Problem(400, 'Choose a future time.');
    const { service, slots } = await slotsFor(
      tx,
      old?.serviceId ?? serviceId!,
      start.toISODate()!,
      id,
    );
    if (old?.startTime.getTime() === start.toMillis())
      throw new Problem(409, 'Choose a different time.');
    if (!slots.includes(start.toJSDate().toISOString()))
      throw new Problem(409, 'That time is unavailable. Please choose another slot.');
    const data = {
      userId,
      serviceId: service.id,
      startTime: start.toJSDate(),
      endTime: start.plus({ minutes: service.duration }).toJSDate(),
      bookedName: service.name,
      bookedPrice: service.price,
      status: 'PENDING' as const,
    };
    return old ? tx.appointment.update({ where: { id }, data }) : tx.appointment.create({ data });
  });
}
export function transition(id: number, status: AppointmentStatus, userId?: number) {
  return edit(async (tx) => {
    const appt = await editable(tx, id, userId);
    if (status === 'CONFIRMED' && (appt.status !== 'PENDING' || appt.startTime <= new Date()))
      throw new Problem(409, 'Only a future request can be confirmed.');
    if (status === 'COMPLETED' && (appt.status !== 'CONFIRMED' || appt.endTime > new Date()))
      throw new Problem(409, 'Only finished, confirmed visits can be completed.');
    if (status === 'PENDING' || (userId !== undefined && status !== 'CANCELLED'))
      throw new Problem(409, 'Invalid status change.');
    return tx.appointment.update({
      where: { id },
      data: { status },
      include:
        userId === undefined
          ? { user: { select: { id: true, email: true, name: true } } }
          : undefined,
    });
  });
}
