import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import type { Appointment } from '../../types';

export default function OwnerOverview() {
  const { token } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api
      .ownerAppointments(token)
      .then(setAppointments)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Failed to load'),
      )
      .finally(() => setLoading(false));
  }, [token]);

  const now = Date.now();
  const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(); endOfDay.setHours(23, 59, 59, 999);
  const weekEnd = new Date(now + 7 * 24 * 60 * 60 * 1000);

  const pending = appointments.filter((a) => a.status === 'PENDING');
  const today = appointments.filter(
    (a) =>
      new Date(a.startTime).getTime() >= startOfDay.getTime() &&
      new Date(a.startTime).getTime() <= endOfDay.getTime() &&
      a.status !== 'CANCELLED',
  );
  const upcoming = appointments
    .filter(
      (a) =>
        new Date(a.startTime).getTime() > now &&
        new Date(a.startTime).getTime() <= weekEnd.getTime() &&
        a.status !== 'CANCELLED',
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const stats = [
    { label: 'Pending', value: pending.length, accent: 'text-amber-600' },
    { label: "Today's appointments", value: today.length, accent: 'text-indigo-600' },
    { label: 'Next 7 days', value: upcoming.length, accent: 'text-slate-900' },
    { label: 'Total (all time)', value: appointments.length, accent: 'text-slate-900' },
  ];

  if (loading) {
    return <p className="text-slate-500">Loading…</p>;
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 mb-1">
          Overview
        </h1>
        <p className="text-slate-600">A quick look at your business today.</p>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 text-rose-700 text-sm border border-rose-100">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="p-5 rounded-2xl bg-white border border-slate-200"
          >
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              {s.label}
            </div>
            <div className={`text-3xl font-bold ${s.accent}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Upcoming (next 7 days)</h2>
          <Link
            to="/owner/appointments"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            View all →
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center text-slate-500">
            Nothing booked in the next 7 days.
          </div>
        ) : (
          <div className="space-y-2">
            {upcoming.slice(0, 5).map((a) => (
              <div
                key={a.id}
                className="p-4 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 truncate">
                    {a.service?.name} — {a.user?.name ?? 'Client'}
                  </div>
                  <div className="text-sm text-slate-500">
                    {new Date(a.startTime).toLocaleString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                      timeZone: 'UTC',
                    })}
                  </div>
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 capitalize shrink-0">
                  {a.status.toLowerCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}