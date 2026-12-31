import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { hashPassword } from '../utils/password';

// Run only from the operator CLI or an ephemeral test database.
// An existing client cannot be promoted by choosing the same email.
export async function seedDatabase(
  prisma: PrismaClient,
  ownerEmail: string,
  ownerPassword: string,
) {
  const email = z.email().parse(ownerEmail.trim().toLowerCase());
  if (['owner@example.com', 'client@example.com'].includes(email))
    throw Error('Choose a private email.');
  if (ownerPassword.length < 12 || Buffer.byteLength(ownerPassword) > 72)
    throw Error('Use 12 characters to 72 bytes.');
  const password = await hashPassword(ownerPassword);
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(692314)`;
    const prior = await tx.user.findFirst({ where: { role: 'OWNER' } });
    if (prior && prior.email !== 'owner@example.com') {
      if (prior.email !== email) throw Error('A private owner already exists.');
      return;
    }
    const data = { email, password, name: 'Studio owner', role: 'OWNER' as const };
    const owner = prior
      ? await tx.user.update({ where: { id: prior.id }, data })
      : await tx.user.create({ data });
    if (!(await tx.service.count()))
      await tx.service.createMany({
        data: [
          {
            name: 'Haircut',
            description: 'Consultation, precision cut and styling.',
            duration: 30,
            price: 25,
          },
          {
            name: 'Beard Trim',
            description: 'Shape, line-up and finish.',
            duration: 20,
            price: 15,
          },
          {
            name: 'Full Service',
            description: 'Haircut, wash and beard trim.',
            duration: 60,
            price: 50,
          },
        ],
      });
    if (!prior)
      await tx.availability.createMany({
        data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
          dayOfWeek,
          startTime: '09:00',
          endTime: '17:00',
          ownerId: owner.id,
        })),
      });
  });
}
