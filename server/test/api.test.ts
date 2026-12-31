import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { DateTime } from 'luxon';
import request from 'supertest';
import { database } from './database';
import { generateSlots } from '../src/lib/timeSlots';
let db: Awaited<ReturnType<typeof database>>,
  api: ReturnType<typeof request>,
  owner: string,
  a: string,
  b: string;
const day = DateTime.utc().plus({ weeks: 2 }).startOf('week');
const date = day.toISODate()!;
const time = (hhmm: string) => date + 'T' + hhmm + ':00.000Z';
const auth = (token: string) => 'Bearer ' + token;
const mine = (token: string) => api.get('/api/appointments/mine').set('Authorization', auth(token));
const book = (token: string, start: string, serviceId = 1) =>
  api
    .post('/api/appointments')
    .set('Authorization', auth(token))
    .send({ serviceId, startTime: time(start) });
const update = (id: number, status: string) =>
  api
    .patch('/api/owner/appointments/' + id)
    .set('Authorization', auth(owner))
    .send({ status });
async function register(name: string) {
  const { body } = await api
    .post('/api/auth/register')
    .send({ name, email: name + '@example.test', password: 'testing-1234' })
    .expect(201);
  return body.accessToken;
}
before(async () => {
  db = await database(55436, true);
  api = request(db.app);
  owner = (await api.post('/api/auth/login').send(db.owner).expect(200)).body.accessToken;
  a = await register('ada');
  b = await register('ben');
});
after(async () => db?.close());
test('migrations rerun safely and readiness reaches Postgres', async () => {
  db.migrate();
  const old = await db.prisma.appointment.findFirstOrThrow({ where: { id: 1 } });
  assert.equal(old.bookedName, 'Haircut');
  assert.equal(old.bookedPrice.toString(), '25.5');
  assert.equal(
    (await db.prisma.user.findUniqueOrThrow({ where: { id: 1 } })).email,
    db.owner.email,
  );
  await api.get('/health').expect(200, { status: 'ready' });
  assert.equal((await api.get('/api/services')).body.length, 3);
});
test('authorization separates clients, owner and retired demo accounts', async () => {
  await api.get('/api/owner/appointments').expect(401);
  await api.get('/api/owner/appointments').set('Authorization', auth(a)).expect(403);
  await mine(owner).expect(403);
  await api
    .post('/api/auth/register')
    .send({ ...db.owner, name: 'Ada', role: 'OWNER' })
    .expect(400);
  await api
    .post('/api/auth/register')
    .send({ ...db.owner, email: 'owner@example.com', name: 'Owner' })
    .expect(409);
  await api.post('/api/auth/login').set('Origin', 'https://example.org').send(db.owner).expect(403);
  await api.post('/api/seed').expect(404);
});
test('refresh rotates once and logout also revokes the access token', async () => {
  const login = await api.post('/api/auth/login').send(db.owner);
  const cookie = login.headers['set-cookie'][0];
  assert.match(cookie, /HttpOnly/);
  const refresh = () => api.post('/api/auth/refresh').set('Cookie', cookie.split(';')[0]);
  const pair = await Promise.all([refresh(), refresh()]);
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 401]);
  const renewed = pair.find((r) => r.status === 200)!;
  await api
    .post('/api/auth/logout')
    .set('Cookie', renewed.headers['set-cookie'][0].split(';')[0])
    .expect(204);
  await api
    .get('/api/owner/appointments')
    .set('Authorization', auth(renewed.body.accessToken))
    .expect(401);
});
test('only displayed slots are bookable, including midnight rollover', async () => {
  const slots = (await api.get('/api/availability').query({ date, serviceId: 1 }).expect(200)).body
    .slots;
  assert.equal(slots.length, 16);
  assert.equal(slots.at(-1), time('16:30'));
  for (const value of ['09:10', '16:45', '23:45']) await book(a, value).expect(409);
  await api.get('/api/availability').query({ date: '2030-02-31', serviceId: 1 }).expect(400);
});
test('different service lengths cannot overlap even under concurrency', async () => {
  const both = await Promise.all([book(a, '09:00'), book(b, '09:00', 3)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
  await book(a, '10:00').expect(201);
  const row = both.find((r) => r.status === 201)!.body;
  await assert.rejects(
    db.prisma.appointment.create({
      data: {
        userId: row.userId,
        serviceId: 1,
        bookedPrice: 25,
        bookedName: 'Haircut',
        startTime: time('09:05'),
        endTime: time('09:15'),
      },
    }),
  );
});
test('rescheduling is atomic, scoped and requires fresh approval', async () => {
  const { body } = await book(a, '11:00').expect(201);
  const path = '/api/appointments/' + body.id;
  await update(body.id, 'CONFIRMED').expect(200);
  await api
    .patch(path + '/cancel')
    .set('Authorization', auth(b))
    .expect(404);
  const move = (t: string) =>
    api
      .patch(path + '/reschedule')
      .set('Authorization', auth(a))
      .send({ startTime: time(t) });
  await move('10:00').expect(409);
  assert.equal(
    (await mine(a)).body.find((r: { id: number }) => r.id === body.id).startTime,
    time('11:00'),
  );
  assert.equal((await move('11:30').expect(200)).body.status, 'PENDING');
  await update(body.id, 'COMPLETED').expect(409);
  await update(body.id, 'CANCELLED').expect(200);
  await book(b, '11:30').expect(201);
  await update(body.id, 'CONFIRMED').expect(409);
});
test('completed visits use the booked price and retain the customer', async () => {
  const user = await db.prisma.user.findFirstOrThrow({ where: { role: 'CLIENT' } });
  const row = await db.prisma.appointment.create({
    data: {
      userId: user.id,
      serviceId: 1,
      startTime: new Date(0),
      endTime: new Date(1800000),
      bookedPrice: '22.50',
      bookedName: 'Cut',
      status: 'CONFIRMED',
    },
  });
  const done = await update(row.id, 'COMPLETED').expect(200);
  assert.equal(done.body.user.email, user.email);
  const stats = await api.get('/api/owner/summary').set('Authorization', auth(owner)).expect(200);
  assert.equal(Number(stats.body.revenue), 22.5);
  await update(row.id, 'CANCELLED').expect(409);
});
test('invalid hours preserve existing windows, breaks and closures remove slots', async () => {
  const save = (data: object) =>
    api.put('/api/owner/availability').set('Authorization', auth(owner)).send(data);
  const blocks = [
    { dayOfWeek: 1, startTime: '09:00', endTime: '12:00' },
    { dayOfWeek: 1, startTime: '13:00', endTime: '17:00' },
  ];
  await save({ blocks: [blocks[0], blocks[0]] }).expect(400);
  assert.equal(await db.prisma.availability.count(), 5);
  await save({ blocks }).expect(200);
  await book(a, '12:00').expect(409);
  await save({ blocks, closures: [date] }).expect(200);
  await book(a, '14:00').expect(409);
});
test('archiving preserves visit history and rejects new bookings', async () => {
  const change = (data: object) =>
    api.put('/api/owner/services/1').set('Authorization', auth(owner)).send(data);
  await change({ duration: 0 }).expect(400);
  await change({ price: -5 }).expect(400);
  await change({ archived: true }).expect(200);
  await book(a, '14:00').expect(404);
  assert.ok((await mine(a)).body.length);
});
test('local hours follow daylight saving and adjacent slots stay available', () => {
  const start = DateTime.fromISO('2035-03-11', { zone: 'America/New_York' });
  const block = { startTime: '09:00', endTime: '10:00' };
  const generate = (d: DateTime) => generateSlots([block, block], [], d, 30, 0);
  assert.equal(generate(start.minus({ days: 1 }))[0].slice(11, 16), '14:00');
  assert.equal(generate(start)[0].slice(11, 16), '13:00');
  assert.equal(generate(start).length, 2);
});
