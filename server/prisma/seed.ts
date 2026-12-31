import { prisma } from '../src/lib/prisma';
import { seedDatabase } from '../src/lib/seedDatabase';
seedDatabase(prisma, process.env.OWNER_EMAIL || '', process.env.OWNER_PASSWORD || '')
  .then(() => console.log('Owner provisioned.'))
  .catch(() => {
    console.error(
      'Provisioning failed. Check owner credentials, existing accounts and migrations.',
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
