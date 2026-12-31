import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { createApp } from './app';
import { prisma } from './lib/prisma';
import { production } from './config';
if (production)
  execFileSync(resolve('node_modules/.bin/prisma7'), ['migrate', 'deploy'], { stdio: 'inherit' });
const server = createApp().listen(process.env.PORT || 4000, () => console.log('Bookly ready'));
function stop() {
  server.close(() => void prisma.$disconnect());
  setTimeout(() => process.exit(1), 20000).unref();
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
