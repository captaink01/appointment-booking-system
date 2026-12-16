import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { seedDatabase } from '../src/lib/seedDatabase';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  // Dev seed: wipe before re-seeding so local state is reproducible.
  await prisma.service.deleteMany({});
  await prisma.availability.deleteMany({});

  const result = await seedDatabase(prisma);
  console.log('Seeded:', result);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());