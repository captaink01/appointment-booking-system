import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CalendarCheck2,
  Clock3,
  Check,
} from 'lucide-react';
import { useSession } from '../auth/session';
import { useLoad } from '../api/useLoad';
import { Waiting } from '../components/Controls';
import { today, local, money, format, message } from '../lib';
import type { Service, Visit } from '../types';
export default function Book() {
  const { api, zone, demo, accepting } = useSession();
  const [params] = useSearchParams();
  const [id, select] = useState(Number(params.get('service')));
  const [done, finish] = useState<Visit | null>(null);
  const move = Number(params.get('move')) || undefined;
  const catalog = useLoad('services', () => api.services());
  const service = catalog.data?.find((s) => s.id === id);
  if (done)
    return (
      <main className="container result">
        <CalendarCheck2 />
        <h1>Request received</h1>
        <p>
          {done.bookedName} · {format(done.startTime, zone)} ({zone})
        </p>
        <p>{move ? 'Your visit has moved. ' : ''}The studio still needs to confirm your time.</p>
        <Link className="primary" to="/my-appointments">
          My appointments <ArrowRight />
        </Link>
      </main>
    );
  return (
    <main className="container page">
      <p className="eyebrow">
        {demo ? 'Sample studio' : 'Studio appointments'} · {zone}
      </p>
      <h1>{move ? 'Reschedule visit' : 'Book a visit'}</h1>
      {!accepting ? (
        <section className="panel">
          <h2>Online booking is paused</h2>
          <p>
            The studio is not accepting requests yet. You can still manage your existing visits or
            sign out to try the sample studio.
          </p>
        </section>
      ) : !catalog.data ? (
        <Waiting {...catalog} />
      ) : !service ? (
        <section className="panel choose">
          <h2>Choose a service</h2>
          {move ? (
            <p>
              This service is unavailable. Your original visit is unchanged.{' '}
              <Link className="link" to="/my-appointments">
                Go back
              </Link>
            </p>
          ) : (
            catalog.data.map((s) => (
              <button key={s.id} className="option row" onClick={() => select(s.id)}>
                <span>
                  <strong>{s.name}</strong>
                  <small>{s.description}</small>
                </span>
                <span>{s.duration} min</span>
                <b>{money(s.price)}</b>
                <ChevronRight />
              </button>
            ))
          )}
          {!catalog.data.length && <p>No services are currently available.</p>}
        </section>
      ) : (
        <Pick
          key={service.id}
          service={service}
          move={move}
          initial={params.get('date')}
          back={() => select(0)}
          finish={finish}
        />
      )}
    </main>
  );
}
function Pick({
  service,
  move,
  initial,
  back,
  finish,
}: {
  service: Service;
  move?: number;
  initial: string | null;
  back: () => void;
  finish: (v: Visit) => void;
}) {
  const { zone, api } = useSession();
  const start = today(zone);
  const [date, choose] = useState(
    initial && /^\d{4}-\d{2}-\d{2}$/.test(initial) && local(initial, zone) >= start
      ? initial
      : start.toISODate()!,
  );
  const [slot, setSlot] = useState('');
  const [busy, set] = useState(false);
  const [error, fail] = useState('');
  const options = useLoad(date, () => api.slots(service.id, date, move));
  const selected = local(date, zone);
  const month = selected.startOf('month');
  const grid = month.startOf('week');
  const length = Math.ceil((month.weekday - 1 + month.daysInMonth!) / 7) * 7;
  function change(next: string) {
    choose(next);
    setSlot('');
    fail('');
  }
  async function submit() {
    set(true);
    fail('');
    try {
      finish(await api.reserve(service.id, slot, move));
    } catch (err) {
      fail(message(err));
      setSlot('');
      options.reload();
    } finally {
      set(false);
    }
  }
  return (
    <div className="booking-grid">
      <section className="panel">
        <div className="row split">
          <h2>{month.toFormat('LLLL yyyy')}</h2>
          <div className="row">
            <button
              className="icon"
              aria-label="Previous month"
              disabled={busy || month <= start}
              onClick={() => {
                const d = month.minus({ months: 1 });
                change((d < start ? start : d).toISODate()!);
              }}
            >
              <ChevronLeft />
            </button>
            <button
              className="icon"
              aria-label="Next month"
              disabled={busy}
              onClick={() => change(month.plus({ months: 1 }).toISODate()!)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="month">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
            <small key={d}>{d}</small>
          ))}
          {Array.from({ length }, (_, i) => {
            const d = grid.plus({ days: i });
            const key = d.toISODate()!;
            return d.month !== month.month ? (
              <span key={key} />
            ) : (
              <button
                disabled={busy || d < start}
                aria-label={key}
                aria-pressed={date === key}
                key={key}
                onClick={() => change(key)}
              >
                {d.day}
              </button>
            );
          })}
        </div>
        <button
          disabled={busy}
          className="link"
          onClick={() => change(selected.plus({ days: 1 }).toISODate()!)}
        >
          Next day <ArrowRight />
        </button>
      </section>
      <section className="panel">
        <h2>{selected.toFormat('cccc, LLL d')}</h2>
        <p className="row">
          <Clock3 />
          {zone} · {service.duration} min
        </p>
        {!options.data ? (
          <Waiting {...options} />
        ) : options.data.length ? (
          <div className="slots">
            {options.data.map((t) => (
              <button key={t} disabled={busy} aria-pressed={t === slot} onClick={() => setSlot(t)}>
                {format(t, zone, zone === 'UTC' ? 'h:mm a' : 'h:mm a ZZZZ')}
              </button>
            ))}
          </div>
        ) : (
          <p>No times available. Try another day.</p>
        )}
      </section>
      <section className="panel recap">
        <h2>Your visit</h2>
        <h3>{service.name}</h3>
        <p>
          {service.duration} min · {money(service.price)}
        </p>
        {move ? (
          <Link className="link" to="/my-appointments">
            Keep original visit
          </Link>
        ) : (
          <button disabled={busy} className="link" onClick={back}>
            <ArrowLeft />
            Change service
          </button>
        )}
        <hr />
        <p>{slot ? format(slot, zone) + ' (' + zone + ')' : 'Choose a time to continue.'}</p>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || !slot} onClick={submit}>
          {busy ? 'Saving…' : move ? 'Request new time' : 'Request visit'} <Check />
        </button>
        <small>
          {move ? 'Your old slot will be released after saving. ' : ''}Subject to studio
          confirmation.
        </small>
      </section>
    </div>
  );
}
