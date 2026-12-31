import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react';
import { useLoad } from '../../api/useLoad';
import { useSession } from '../../auth/session';
import { Waiting, Pager } from '../../components/Controls';
import VisitCard from '../../components/VisitCard';
import { today, money, format } from '../../lib';
export default function OwnerOverview() {
  const { api, zone } = useSession();
  const [day, setDay] = useState(() => today(zone));
  const [week, toggle] = useState(false);
  const [page, setPage] = useState(1);
  const first = week ? day.startOf('week') : day;
  const date = first.toISODate()!;
  const stats = useLoad('summary', () => api.summary());
  const list = useLoad(date + week + page, () =>
    api.appointments({ date, days: week ? 7 : 1, page }),
  );
  function change(d: typeof day, w = week) {
    setDay(d);
    toggle(w);
    setPage(1);
  }
  const s = stats.data;
  return (
    <>
      <div className="row split">
        <h1>Calendar</h1>
        <Link className="link" to="/owner/appointments">
          All visits <ArrowUpRight />
        </Link>
      </div>
      {s ? (
        <div className="stats">
          {[
            ['Today', s.visits],
            ['Pending', s.pending],
            ['Customers', s.customers],
            ['Completed value', money(s.revenue)],
          ].map(([label, n]) => (
            <div className="panel" key={label}>
              <small>{label}</small>
              <strong>{n}</strong>
            </div>
          ))}
        </div>
      ) : (
        <Waiting {...stats} />
      )}
      <div className="row split calendar-tools">
        <div className="row">
          <button
            aria-label="Previous"
            className="icon"
            onClick={() => change(day.minus({ days: week ? 7 : 1 }))}
          >
            <ChevronLeft />
          </button>
          <strong>
            {week
              ? first.toFormat('LLL d') + ' – ' + first.plus({ days: 6 }).toFormat('LLL d, yyyy')
              : day.toFormat('ccc, LLL d yyyy')}
          </strong>
          <button
            aria-label="Next"
            className="icon"
            onClick={() => change(day.plus({ days: week ? 7 : 1 }))}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="row">
          <button className="link" onClick={() => change(today(zone))}>
            Today
          </button>
          <button className="secondary" aria-pressed={!week} onClick={() => change(day, false)}>
            Day
          </button>
          <button className="secondary" aria-pressed={week} onClick={() => change(day, true)}>
            Week
          </button>
        </div>
      </div>
      {!list.data ? (
        <Waiting {...list} />
      ) : (
        <>
          {week ? (
            <div className="week">
              {Array.from({ length: 7 }, (_, i) => {
                const d = first.plus({ days: i });
                return (
                  <div key={i}>
                    <button onClick={() => change(d, false)}>{d.toFormat('ccc d')}</button>
                    {list
                      .data!.items.filter(
                        (v) => format(v.startTime, zone, 'yyyy-MM-dd') === d.toISODate(),
                      )
                      .map((v) => (
                        <button
                          className={'block ' + v.status}
                          key={v.id}
                          onClick={() => change(d, false)}
                        >
                          {format(v.startTime, zone, 'h:mm a')}
                          <strong>{v.user?.name}</strong>
                          {v.bookedName}
                          <small>{v.status.toLowerCase()}</small>
                        </button>
                      ))}
                  </div>
                );
              })}
            </div>
          ) : (
            list.data.items.map((v) => (
              <VisitCard
                key={v.id}
                visit={v}
                owner
                reload={() => {
                  stats.reload();
                  list.reload();
                }}
              />
            ))
          )}
          {!list.data.total && <p className="empty">No appointments scheduled.</p>}
          <Pager page={page} set={setPage} more={list.data.total > page * list.data.take} />
        </>
      )}
    </>
  );
}
