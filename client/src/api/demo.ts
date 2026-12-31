import type { api } from './client';
import type { Person, Service, Visit, Hours, Role, Page, Query } from '../types';
import { read, write, today, local } from '../lib';

export const examples: Service[] = [
  {
    id: 1,
    name: 'Classic haircut',
    description: 'A tailored cut, washed and styled.',
    duration: 30,
    price: 25,
    archived: false,
  },
  {
    id: 2,
    name: 'Beard trim',
    description: 'Precision shaping and a clean line-up.',
    duration: 20,
    price: 15,
    archived: false,
  },
  {
    id: 3,
    name: 'Cut & beard',
    description: 'The complete cut, trim and hot towel.',
    duration: 60,
    price: 50,
    archived: false,
  },
];
const people = ['Alex Morgan', 'Jordan Lee', 'Sam Wilson', 'Noah Hayes', 'Theo Brooks'].map(
  (name, i) => ({ name, id: i + 1, email: name.split(' ')[0].toLowerCase() + '@example.test' }),
);
export function visitor(role: Role) {
  return {
    ...(role === 'OWNER'
      ? { id: 9, name: 'Studio owner', email: 'studio@example.test' }
      : people[0]),
    role,
  };
}
type State = { visits: Visit[]; services: Service[]; hours: Hours };
function makeVisit(
  id: number,
  service: Service,
  user: Person,
  startTime: string,
  status: Visit['status'],
): Visit {
  return {
    id,
    serviceId: service.id,
    userId: user.id,
    user,
    bookedName: service.name,
    bookedPrice: service.price,
    startTime,
    endTime: new Date(Date.parse(startTime) + service.duration * 60000).toISOString(),
    status,
  };
}
function seed(): State {
  const visits: Visit[] = [];
  const day = today('UTC');
  for (let d = -3; d < 7; d++) {
    for (let i = 0; i < 3; i++) {
      const start = day.plus({ days: d, hours: [10, 13, 15][i] });
      const person = people[(d + 3 + i) % 5];
      visits.push(
        makeVisit(
          visits.length + 1,
          examples[i],
          person,
          start.toJSDate().toISOString(),
          start.toMillis() + 3600000 <= Date.now()
            ? 'COMPLETED'
            : i === 1
              ? 'PENDING'
              : 'CONFIRMED',
        ),
      );
    }
  }
  return {
    visits,
    services: structuredClone(examples),
    hours: {
      blocks: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        startTime: '09:00',
        endTime: '18:00',
      })),
      closures: [],
    },
  };
}
let memory: State | undefined;
function load() {
  if (!memory) {
    try {
      memory = JSON.parse(read('sample') || 'null') ?? seed();
    } catch {
      memory = seed();
    }
    save();
  }
  return memory!;
}
function save() {
  write('sample', JSON.stringify(memory));
}
export function resetDemo() {
  memory = seed();
  save();
}
function page<T>(items: T[], n: number, take = 20): Page<T> {
  return { items: items.slice((n - 1) * take, n * take), total: items.length, take };
}
function matches(person: Person, q: string) {
  return (person.name + ' ' + person.email).toLowerCase().includes(q);
}
function appointments({ q = '', customer, date, days = 1, status, page: n }: Query) {
  const first = date ? local(date, 'UTC') : null;
  const items = load()
    .visits.filter((v) => {
      const start = Date.parse(v.startTime);
      return (
        (!customer || customer === v.userId) &&
        (!status || v.status === status) &&
        (!first || (start >= first.toMillis() && start < first.plus({ days }).toMillis())) &&
        (matches(v.user!, q.toLowerCase()) || v.bookedName.toLowerCase().includes(q.toLowerCase()))
      );
    })
    .sort((a, b) => (date ? 1 : -1) * a.startTime.localeCompare(b.startTime));
  return page(items, n, date ? 100 : 20);
}
function free(id: number, date: string, move?: number) {
  const { services, visits, hours } = load();
  const s = services.find((s) => s.id === id && !s.archived);
  if (!s || hours.closures.includes(date) || s.duration < 1) return [];
  const times: string[] = [];
  const step = s.duration * 60000;
  for (const block of hours.blocks.filter((b) => b.dayOfWeek === local(date, 'UTC').weekday % 7)) {
    const end = Date.parse(date + 'T' + block.endTime + 'Z');
    for (let t = Date.parse(date + 'T' + block.startTime + 'Z'); t + step <= end; t += step) {
      if (
        t <= Date.now() ||
        visits.some((v) =>
          v.id === move
            ? Date.parse(v.startTime) === t
            : ['PENDING', 'CONFIRMED'].includes(v.status) &&
              t < Date.parse(v.endTime) &&
              t + step > Date.parse(v.startTime),
        )
      )
        continue;
      times.push(new Date(t).toISOString());
    }
  }
  return [...new Set(times)].sort();
}
// This adapter never sends sample names, appointments or credentials to the server.
export const demo: typeof api = {
  services: async (owner) => load().services.filter((s) => owner || !s.archived),
  saveService: async (id, data) => {
    const { services } = load();
    const item = id
      ? services.find((s) => s.id === id)!
      : { ...examples[0], id: services.length + 1 };
    const result = { ...item, ...data };
    if (id) services[services.indexOf(item)] = result;
    else services.push(result);
    save();
    return result;
  },
  hours: async () => structuredClone(load().hours),
  saveHours: async (data) => {
    load().hours = structuredClone(data);
    save();
    return data;
  },
  appointments: async (query) => appointments(query),
  customers: async ({ q = '', page: n }) =>
    page(
      people
        .filter((p) => matches(p, q.toLowerCase()))
        .map((p) => ({
          ...p,
          _count: { appointments: load().visits.filter((v) => v.userId === p.id).length },
        })),
      n,
    ),
  summary: async () => {
    const visits = load().visits;
    return {
      pending: visits.filter((v) => v.status === 'PENDING').length,
      customers: people.length,
      visits: visits.filter(
        (v) => v.startTime.startsWith(today('UTC').toISODate()!) && v.status !== 'CANCELLED',
      ).length,
      revenue: visits.reduce(
        (sum, v) => sum + (v.status === 'COMPLETED' ? Number(v.bookedPrice) : 0),
        0,
      ),
    };
  },
  mine: async (n) => appointments({ customer: 1, page: n }).items,
  slots: async (id, date, move) => free(id, date, move),
  reserve: async (id, start, move) => {
    const { visits, services } = load();
    if (!free(id, start.slice(0, 10), move).includes(start))
      throw Error('That time is unavailable. Choose another slot.');
    const visit = makeVisit(
      move || visits.length + 1,
      services.find((s) => s.id === id)!,
      people[0],
      start,
      'PENDING',
    );
    if (move) visits[visits.findIndex((v) => v.id === move)] = visit;
    else visits.push(visit);
    save();
    return visit;
  },
  status: async (id, status) => {
    const list = load().visits;
    const i = list.findIndex((v) => v.id === id);
    list[i] = { ...list[i], status };
    save();
    return list[i];
  },
};
