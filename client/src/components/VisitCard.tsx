import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { Visit, Status } from '../types';
import { useSession } from '../auth/session';
import { format, message, money } from '../lib';
import { Dialog } from './Controls';
export default function VisitCard({
  visit: v,
  reload,
  owner = false,
}: {
  visit: Visit;
  reload: () => void;
  owner?: boolean;
}) {
  const { zone, api, notify } = useSession();
  const [cancel, confirm] = useState(false);
  const [busy, set] = useState(false);
  const [err, fail] = useState('');
  const active = v.status === 'PENDING' || v.status === 'CONFIRMED';
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const future = Date.parse(v.startTime) > now;
  async function update(status: Status) {
    set(true);
    fail('');
    try {
      await api.status(v.id, status, owner);
      notify('Visit ' + status.toLowerCase());
      reload();
    } catch (e) {
      fail(message(e));
    } finally {
      set(false);
      confirm(false);
    }
  }
  return (
    <article className="visit panel">
      <div className="row split">
        <strong>{v.bookedName}</strong>
        <span className={'badge ' + v.status}>{v.status.toLowerCase()}</span>
      </div>
      <p>
        {format(v.startTime, zone, 'ccc, LLL d yyyy · h:mm a')} ({zone}) · {money(v.bookedPrice)}
      </p>
      {owner && (
        <p>
          {v.user?.name} · {v.user?.email}
        </p>
      )}
      {err && <p role="alert">{err}</p>}
      {active && (
        <div className="row buttons">
          {!owner && future && (
            <Link
              className="secondary"
              to={
                '/book?service=' +
                v.serviceId +
                '&move=' +
                v.id +
                '&date=' +
                format(v.startTime, zone, 'yyyy-MM-dd')
              }
            >
              Reschedule
            </Link>
          )}
          {owner && future && v.status === 'PENDING' && (
            <button className="primary" disabled={busy} onClick={() => update('CONFIRMED')}>
              Confirm
            </button>
          )}
          {owner && v.status === 'CONFIRMED' && Date.parse(v.endTime) <= now && (
            <button className="primary" disabled={busy} onClick={() => update('COMPLETED')}>
              Mark complete
            </button>
          )}
          {(future || owner) && (
            <button className="danger-link" disabled={busy} onClick={() => confirm(true)}>
              Cancel visit
            </button>
          )}
        </div>
      )}
      {cancel && (
        <Dialog title="Cancel visit?" close={() => confirm(false)}>
          <p>
            {v.bookedName} · {format(v.startTime, zone)} ({zone}). The time will become available to
            other customers.
          </p>
          <div className="actions">
            <button className="secondary" onClick={() => confirm(false)}>
              Keep visit
            </button>
            <button className="danger" disabled={busy} onClick={() => update('CANCELLED')}>
              Yes, cancel
            </button>
          </div>
        </Dialog>
      )}
    </article>
  );
}
