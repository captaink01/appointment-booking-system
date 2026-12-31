import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useLoad } from '../../api/useLoad';
import { useSession } from '../../auth/session';
import { Waiting, Pager } from '../../components/Controls';
import VisitCard from '../../components/VisitCard';
export default function OwnerAppointments({ customers = false }: { customers?: boolean }) {
  const { api } = useSession();
  const [params] = useSearchParams();
  const customer = Number(params.get('customer')) || undefined;
  const [q, search] = useState('');
  const [status, filter] = useState('');
  const [page, set] = useState(1);
  const list = useLoad(JSON.stringify([customers, q, status, page, customer]), async () =>
    customers
      ? { ...(await api.customers({ page, q })), kind: 'people' as const }
      : { ...(await api.appointments({ page, q, status, customer })), kind: 'visits' as const },
  );
  const data = list.data;
  return (
    <>
      <h1>{customers ? 'Customers' : customer ? 'Customer appointments' : 'Appointments'}</h1>
      {customer && (
        <Link className="link" to="/owner/customers">
          Back to customers
        </Link>
      )}
      <div className="row filters">
        <input
          type="search"
          maxLength={100}
          aria-label="Search"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            set(1);
          }}
          placeholder={customers ? 'Search name or email' : 'Search customer or service'}
        />
        {!customers && (
          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => {
              filter(e.target.value);
              set(1);
            }}
          >
            <option value="">All statuses</option>
            {['Pending', 'Confirmed', 'Completed', 'Cancelled'].map((s) => (
              <option key={s} value={s.toUpperCase()}>
                {s}
              </option>
            ))}
          </select>
        )}
      </div>
      {!data ? (
        <Waiting {...list} />
      ) : (
        <>
          {!data.total && <p className="empty">No results found.</p>}
          {data.kind === 'people'
            ? data.items.map((p) => (
                <Link
                  className="panel row customer"
                  key={p.id}
                  to={'/owner/appointments?customer=' + p.id}
                >
                  <span>
                    <strong>{p.name}</strong>
                    <small>{p.email}</small>
                  </span>
                  <span>{p._count.appointments} visits</span>
                  <ArrowUpRight />
                </Link>
              ))
            : data.items.map((v) => <VisitCard key={v.id} visit={v} owner reload={list.reload} />)}
          <Pager page={page} set={set} more={data.total > page * data.take} />
        </>
      )}
    </>
  );
}
