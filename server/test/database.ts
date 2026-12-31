import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import EmbeddedPostgres from 'embedded-postgres';

export async function database(port: number) {
  const dir = mkdtempSync(join(tmpdir(), 'bookly-'));
  const password = randomBytes(22).toString('hex');
  const db = new EmbeddedPostgres({
    port,
    databaseDir: dir,
    user: 'postgres',
    password,
    persistent: false,
    autoRehydrateSymlinks: true,
    postgresFlags: ['-k', dir, '-c', 'listen_addresses=127.0.0.1'],
    onLog: () => {},
  });
  await db.initialise();
  await db.start();
  try {
    Object.assign(process.env, {
      DATABASE_URL:
        'postgresql://postgres:' + password + '@127.0.0.1:' + port + '/postgres?sslmode=disable',
      JWT_SECRET: randomBytes(32).toString('hex'),
      BUSINESS_TIMEZONE: 'UTC',
      CORS_ORIGIN: 'http://localhost:5173,http://127.0.0.1:4173',
      NODE_ENV: 'test',
      RENDER: 'false',
    });
    const migrate = () =>
      execFileSync('node_modules/.bin/prisma7', ['migrate', 'deploy'], { stdio: 'inherit' });
    migrate();
    const { prisma } = await import('../src/lib/prisma');
    const { createApp } = await import('../src/app');
    const { seedDatabase } = await import('../src/lib/seedDatabase');
    const owner = { email: 'studio@example.test', password: 'ephemeral-studio' };
    await seedDatabase(prisma, owner.email, owner.password);
    return {
      prisma,
      owner,
      app: createApp(),
      migrate,
      close: async () => {
        await prisma.$disconnect();
        await db.stop();
      },
    };
  } catch (err) {
    await db.stop();
    throw err;
  }
}
