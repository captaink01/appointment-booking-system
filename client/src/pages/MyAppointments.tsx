import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import Header from '../components/Header';
import type { Appointment, AppointmentStatus } from '../types';

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  PENDING:   'bg-amber-50   text-amber-700   border-amber-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-rose-50    text-rose-700    border-rose-200',
  COMPLETED: 'bg-slate-100  text-slate-600   border-slate-200',
};

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString(undefined, {
      weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
    }),
    time: d.toLocaleTimeString(undefined, {
      hour: 'numeric', minute: '2-digit', timeZone: 'UTC',
    }),
  };
}

export default function MyAppointments() {
  const { token } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    api
      .myAppointments(token)
      .then(setAppointments)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Failed to load appointments')
      )
      .finally(() => setLoading(false));
  }, [token]);

  async function handleCancel(id: number) {
    if (!token) return;
    setCancellingId(id);
    try {
      const updated = await api.cancelAppointment(id, token);
      setAppointments((prev) => prev.map((a) => (a.id === id ? updated : a)));
      setConfirmingId(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cancel failed');
    } finally {
      setCancellingId(null);
    }
  }

  const now = Date.now();
  const upcoming = appointments
    .filter((a) => new Date(a.startTime).getTime() >= now && a.status !== 'CANCELLED')
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const past = appointments
    .filter((a) => new Date(a.startTime).getTime() < now || a.status === 'CANCELLED')
    .sort((a, b) => b.startTime.localeCompare(a.startTime));

  const canCancel = (a: Appointment) =>
    (a.status === 'PENDING' || a.status === 'CONFIRMED') &&
    new Date(a.startTime).getTime() > now;

  function Card({ appt }: { appt: Appointment }) {
    const { date, time } = formatDateTime(appt.startTime);
    return (
      <div className="p-5 rounded-2xl border border-slate-200 bg-white hover:shadow-md hover:border-slate-300 transition-all">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-2">
              <h3 className="font-semibold text-slate-900 truncate">
                {appt.service?.name ?? 'Appointment'}
              </h3>
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLES[appt.status]}`}
              >
                {appt.status.toLowerCase()}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="text-slate-400">📅</span>{date}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="text-slate-400">🕐</span>{time}
              </span>
              {appt.service?.duration && (
                <span className="flex items-center gap-1.5">
                  <span className="text-slate-400">⏱</span>{appt.service.duration} min
                </span>
              )}
            </div>
          </div>
          {canCancel(appt) && (
            <button
              onClick={() => setConfirmingId(appt.id)}
              className="shrink-0 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:border-rose-300 hover:text-rose-600 hover:bg-rose-50 transition"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />
      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="mb-8 animate-fade-in">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 mb-1">
            My appointments
          </h1>
          <p className="text-slate-600">Everything you've booked, past and upcoming.</p>
        </div>

        {error && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-rose-50 text-rose-700 text-sm border border-rose-100">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : appointments.length === 0 ? (
          <div className="text-center py-16 animate-fade-in">
            <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-slate-100 flex items-center justify-center text-2xl">
              📅
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mb-1">No appointments yet</h2>
            <p className="text-slate-600 mb-6">When you book something, it will show up here.</p>
            <Link
              to="/book"
              className="inline-block px-5 py-2.5 rounded-xl bg-slate-900 text-white font-medium hover:bg-slate-800 transition shadow-sm"
            >
              Book an appointment
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {upcoming.length > 0 && (
              <section className="animate-fade-in">
                <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                  Upcoming ({upcoming.length})
                </h2>
                <div className="space-y-3">
                  {upcoming.map((a) => <Card key={a.id} appt={a} />)}
                </div>
              </section>
            )}
            {past.length > 0 && (
              <section className="animate-fade-in">
                <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                  Past & cancelled ({past.length})
                </h2>
                <div className="space-y-3 opacity-80">
                  {past.map((a) => <Card key={a.id} appt={a} />)}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Cancel confirmation modal */}
      {confirmingId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 p-6 shadow-2xl animate-slide-up">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Cancel this appointment?</h3>
            <p className="text-sm text-slate-600 mb-6">
              The slot will be released and someone else can take it. This cannot be undone.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmingId(null)}
                disabled={cancellingId === confirmingId}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-50 transition"
              >
                Keep it
              </button>
              <button
                onClick={() => handleCancel(confirmingId)}
                disabled={cancellingId === confirmingId}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-medium hover:bg-rose-700 disabled:opacity-50 transition shadow-sm"
              >
                {cancellingId === confirmingId ? 'Cancelling…' : 'Yes, cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}