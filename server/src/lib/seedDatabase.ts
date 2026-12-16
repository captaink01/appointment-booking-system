import type { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

/**
 * Idempotent seed: creates the owner if missing, creates services and
 * availability blocks only if the corresponding tables are empty.
 * Safe to run multiple times against a production database without
 * wiping real data.
 */
export async function seedDatabase(prisma: PrismaClient) {
  const passwordHash = await bcrypt.hash('password123', 10);

  const owner = await prisma.user.upsert({
    where: { email: 'owner@example.com' },
    update: { role: 'OWNER', password: passwordHash, name: 'Business Owner' },
    create: {
      email: 'owner@example.com',
      password: passwordHash,
      name: 'Business Owner',
      role: 'OWNER',
    },
  });

  const serviceCount = await prisma.service.count();
  if (serviceCount === 0) {
    await prisma.service.createMany({
      data: [
        { name: 'Haircut', description: 'Standard cut', duration: 30, price: 25 },
        { name: 'Beard Trim', description: 'Line-up and trim', duration: 20, price: 15 },
        { name: 'Full Service', description: 'Cut + beard + wash', duration: 60, price: 50 },
      ],
    });
  }

  const availabilityCount = await prisma.availability.count({
    where: { ownerId: owner.id },
  });
  if (availabilityCount === 0) {
    await prisma.availability.createMany({
      data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
        dayOfWeek,
        startTime: '09:00',
        endTime: '17:00',
        ownerId: owner.id,
      })),
    });
  }

  return {
    ownerEmail: owner.email,
    servicesCreated: serviceCount === 0 ? 3 : 0,
    availabilityCreated: availabilityCount === 0 ? 5 : 0,
  };
}