import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLoad } from '../api/useLoad';
import { useSession } from '../auth/session';
import { Waiting, Pager } from '../components/Controls';
import VisitCard from '../components/VisitCard';
export default function MyAppointments() {
  const { api } = useSession();
  const [page, set] = useState(1);
  const visits = useLoad(String(page), () => api.mine(page));
  return (
    <main className="container page narrow">
      <div className="row split">
        <h1>My appointments</h1>
        <Link className="primary" to="/book">
          Book a visit
        </Link>
      </div>
      {!visits.data ? (
        <Waiting {...visits} />
      ) : (
        <>
          {!visits.data.length && <p className="empty">No appointments on this page.</p>}
          {visits.data.map((v) => (
            <VisitCard key={v.id} visit={v} reload={visits.reload} />
          ))}
          <Pager page={page} set={set} more={visits.data.length === 20} />
        </>
      )}
    </main>
  );
}
