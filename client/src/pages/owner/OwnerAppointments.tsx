import { useEffect, useState } from 'react';
import { api, ApiError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import type { Appointment, AppointmentStatus } from '../../types';

const STATUS_TABS: { key: AppointmentStatus | 'ALL'; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  PENDING:   'bg-amber-50   text-amber-700   border-amber-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-rose-50    text-rose-700    border-rose-200',
  COMPLETED: 'bg-slate-100  text-slate-600   border-slate-200',
};

type Action = { next: AppointmentStatus; label: string; tone: 'primary' | 'danger' | 'neutral' };

function getActions(status: AppointmentStatus): Action[] {
  switch (status) {
    case 'PENDING':
      return [
        { next: 'CONFIRMED', label: 'Confirm', tone: 'primary' },
        { next: 'CANCELLED', label: 'Cancel', tone: 'danger' },
      ];
    case 'CONFIRMED':
      return [
        { next: 'COMPLETED', label: 'Mark complete', tone: 'primary' },
        { next: 'CANCELLED', label: 'Cancel', tone: 'danger' },
      ];
    default:
      return [];
  }
}

export default function OwnerAppointments() {
  const { token } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<AppointmentStatus | 'ALL'>('ALL');
  const [pendingCancel, setPendingCancel] = useState<Appointment | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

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

  async function changeStatus(appt: Appointment, next: AppointmentStatus) {
    if (!token) return;
    // Cancel needs the confirmation modal
    if (next === 'CANCELLED') {
      setPendingCancel(appt);
      return;
    }
    await applyStatus(appt, next);
  }

  async function applyStatus(appt: Appointment, next: AppointmentStatus) {
    if (!token) return;
    setUpdatingId(appt.id);
    setError(null);
    try {
      const updated = await api.updateAppointmentStatus(appt.id, next, token);
      setAppointments((prev) => prev.map((a) => (a.id === appt.id ? updated : a)));
      setPendingCancel(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Update failed');
    } finally {
      setUpdatingId(null);
    }
  }

  const filtered = tab === 'ALL' ? appointments : appointments.filter((a) => a.status === tab);
  const counts = {
    ALL: appointments.length,
    PENDING: appointments.filter((a) => a.status === 'PENDING').length,
    CONFIRMED: appointments.filter((a) => a.status === 'CONFIRMED').length,
    COMPLETED: appointments.filter((a) => a.status === 'COMPLETED').length,
    CANCELLED: appointments.filter((a) => a.status === 'CANCELLED').length,
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 mb-1">
          Appointments
        </h1>
        <p className="text-slate-600">Every booking, across all statuses.</p>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 text-rose-700 text-sm border border-rose-100">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STATUS_TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-400'
              }`}
            >
              {t.label}
              <span
                className={`ml-2 text-xs ${
                  active ? 'text-slate-300' : 'text-slate-400'
                }`}
              >
                {counts[t.key]}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="text-slate-500">Loading…</p>
      ) : filtered.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed border-slate-300 text-center text-slate-500">
          No appointments in this view.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => (
            <div
              key={a.id}
              className="p-5 rounded-2xl bg-white border border-slate-200"
            >
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <h3 className="font-semibold text-slate-900 truncate">
                      {a.service?.name ?? 'Appointment'}
                    </h3>
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLES[a.status]}`}
                    >
                      {a.status.toLowerCase()}
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm text-slate-600">
                    <div>
                      <span className="text-slate-400">Client:</span>{' '}
                      <span className="font-medium text-slate-700">
                        {a.user?.name ?? 'Unknown'}
                      </span>{' '}
                      <span className="text-slate-500">
                        ({a.user?.email ?? ''})
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">When:</span>{' '}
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
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {getActions(a.status).map((action) => {
                    const busy = updatingId === a.id;
                    const base =
                      'px-3 py-1.5 rounded-lg text-sm font-medium transition disabled:opacity-50';
                    const style =
                      action.tone === 'primary'
                        ? 'bg-slate-900 text-white hover:bg-slate-800'
                        : action.tone === 'danger'
                        ? 'border border-slate-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300'
                        : 'border border-slate-200 text-slate-700 hover:bg-slate-50';
                    return (
                      <button
                        key={action.next}
                        onClick={() => changeStatus(a, action.next)}
                        disabled={busy}
                        className={`${base} ${style}`}
                      >
                        {busy ? '…' : action.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Cancel confirmation modal */}
      {pendingCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 p-6 shadow-2xl animate-slide-up">
            <h3 className="text-lg font-bold text-slate-900 mb-2">
              Cancel this appointment?
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              {pendingCancel.user?.name} will lose their slot. The slot becomes available for others.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPendingCancel(null)}
                disabled={updatingId === pendingCancel.id}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-50 transition"
              >
                Keep it
              </button>
              <button
                onClick={() => applyStatus(pendingCancel, 'CANCELLED')}
                disabled={updatingId === pendingCancel.id}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-medium hover:bg-rose-700 disabled:opacity-50 transition shadow-sm"
              >
                {updatingId === pendingCancel.id ? 'Cancelling…' : 'Yes, cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}