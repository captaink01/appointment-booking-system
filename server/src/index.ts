import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { seedDatabase } from './lib/seedDatabase';
import { createApp } from './app';
import { prisma } from './lib/prisma';
import { production } from './config';
if (production)
  execFileSync(resolve('node_modules/.bin/prisma7'), ['migrate', 'deploy'], { stdio: 'inherit' });
async function start() {
  if (process.env.OWNER_EMAIL && process.env.OWNER_PASSWORD)
    await seedDatabase(prisma, process.env.OWNER_EMAIL, process.env.OWNER_PASSWORD);
  const server = createApp().listen(process.env.PORT || 4000, () => console.log('Bookly ready'));
  function stop() {
    server.close(() => void prisma.$disconnect());
    setTimeout(() => process.exit(1), 20000).unref();
  }
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
start().catch(() => {
  console.error('Check database connectivity and owner provisioning.');
  process.exit(1);
});
