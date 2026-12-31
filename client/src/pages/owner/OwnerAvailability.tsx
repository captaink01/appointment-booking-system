import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { useLoad } from '../../api/useLoad';
import { useSession } from '../../auth/session';
import { Waiting } from '../../components/Controls';
import type { Hours, Block } from '../../types';
import { today, message } from '../../lib';
const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function Editor({ initial }: { initial: Hours }) {
  const { api, zone, notify } = useSession();
  const [blocks, set] = useState<Block[]>(
    initial.blocks.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })),
  );
  const [closures, close] = useState(initial.closures);
  const [date, choose] = useState('');
  const [busy, saving] = useState(false);
  const [error, fail] = useState('');
  function change(i: number, patch: Partial<Block>) {
    set(blocks.map((b, n) => (n === i ? { ...b, ...patch } : b)));
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    fail('');
    for (const [i, b] of blocks.entries()) {
      if (
        b.startTime >= b.endTime ||
        blocks
          .slice(i + 1)
          .some(
            (c) =>
              b.dayOfWeek === c.dayOfWeek && b.startTime < c.endTime && b.endTime > c.startTime,
          )
      ) {
        fail(
          'Check ' +
            names[b.dayOfWeek] +
            '. Each interval must end after it starts and hours cannot overlap.',
        );
        return;
      }
    }
    saving(true);
    try {
      await api.saveHours({ blocks, closures });
      notify('Studio hours saved');
    } catch (err) {
      fail(message(err));
    } finally {
      saving(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <p>
        Studio time · {zone}. Leave a gap between intervals for a break. Existing visits stay
        scheduled.
      </p>
      <fieldset disabled={busy}>
        {[1, 2, 3, 4, 5, 6, 0].map((day) => {
          const title = names[day];
          return (
            <section className="hours row" key={day}>
              <strong>{title}</strong>
              <div>
                {!blocks.some((b) => b.dayOfWeek === day) && <small>Closed</small>}
                {blocks.map((b, i) =>
                  b.dayOfWeek !== day ? null : (
                    <div className="row" key={i}>
                      <input
                        aria-label={title + ' start'}
                        type="time"
                        required
                        value={b.startTime}
                        onChange={(e) => change(i, { startTime: e.target.value })}
                      />
                      –
                      <input
                        aria-label={title + ' end'}
                        type="time"
                        required
                        value={b.endTime}
                        onChange={(e) => change(i, { endTime: e.target.value })}
                      />
                      <button
                        type="button"
                        className="icon"
                        aria-label={'Remove ' + title + ' interval'}
                        onClick={() => set(blocks.filter((_, n) => n !== i))}
                      >
                        <X />
                      </button>
                    </div>
                  ),
                )}
              </div>
              <button
                type="button"
                className="icon"
                aria-label={'Add ' + title + ' interval'}
                onClick={() =>
                  set([...blocks, { dayOfWeek: day, startTime: '09:00', endTime: '17:00' }])
                }
              >
                <Plus />
              </button>
            </section>
          );
        })}
        <h2>Blocked dates</h2>
        <div className="row">
          <input
            aria-label="Blocked date"
            type="date"
            min={today(zone).toISODate()!}
            value={date}
            onChange={(e) => choose(e.target.value)}
          />
          <button
            type="button"
            className="secondary"
            disabled={!date || closures.includes(date)}
            onClick={() => {
              close([...closures, date].sort());
              choose('');
            }}
          >
            Block date
          </button>
        </div>
        <div className="row buttons">
          {closures.map((d) => (
            <button
              type="button"
              className="secondary"
              key={d}
              onClick={() => close(closures.filter((v) => v !== d))}
            >
              {d}
              <X />
            </button>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button className="primary" disabled={busy}>
          Save hours
        </button>
      </div>
    </form>
  );
}
export default function OwnerAvailability() {
  const { api } = useSession();
  const hours = useLoad('hours', api.hours);
  return (
    <>
      <h1>Working hours</h1>
      {hours.data ? <Editor initial={hours.data} /> : <Waiting {...hours} />}
    </>
  );
}
