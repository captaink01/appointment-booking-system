import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import Header from '../components/Header';
import type { Service, Appointment } from '../types';

function toYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatSlot(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  });
}

function Stepper({ current }: { current: number }) {
  const steps = ['Service', 'Date', 'Time'];
  return (
    <div className="flex items-center gap-2 mb-10">
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <div key={label} className="flex items-center gap-3 flex-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 transition-all ${
                  done
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                    : active
                    ? 'border-2 border-slate-900 text-slate-900'
                    : 'border-2 border-slate-200 text-slate-400'
                }`}
              >
                {done ? '✓' : i + 1}
              </div>
              <span
                className={`text-sm font-medium truncate ${
                  active ? 'text-slate-900' : done ? 'text-indigo-600' : 'text-slate-400'
                }`}
              >
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={`flex-1 h-0.5 rounded transition-colors ${
                  done ? 'bg-indigo-600' : 'bg-slate-200'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function Book() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [services, setServices] = useState<Service[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [days] = useState(() => {
    const out: { value: string; weekday: string; dayNum: string; month: string }[] = [];
    const today = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      out.push({
        value: toYMD(d),
        weekday: d.toLocaleDateString(undefined, { weekday: 'short' }),
        dayNum: String(d.getDate()),
        month: d.toLocaleDateString(undefined, { month: 'short' }),
      });
    }
    return out;
  });

  useEffect(() => {
    api
      .listServices()
      .then(setServices)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Failed to load services')
      )
      .finally(() => setLoadingServices(false));
  }, []);

  useEffect(() => {
    if (!selectedService || !selectedDate) {
      setSlots([]);
      setSelectedSlot(null);
      return;
    }
    setLoadingSlots(true);
    setSelectedSlot(null);
    setError(null);
    api
      .listAvailability(selectedService.id, selectedDate)
      .then((res) => setSlots(res.slots))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Failed to load slots')
      )
      .finally(() => setLoadingSlots(false));
  }, [selectedService, selectedDate]);

  function resetAll() {
    setSelectedService(null);
    setSelectedDate('');
    setSelectedSlot(null);
    setSlots([]);
    setError(null);
  }

  async function handleBook() {
    if (!selectedService || !selectedSlot || !token) return;
    setBooking(true);
    setError(null);
    try {
      const appt = await api.book(selectedService.id, selectedSlot, token);
      setConfirmed(appt);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Booking failed');
    } finally {
      setBooking(false);
    }
  }

  const step = !selectedService ? 0 : !selectedDate ? 1 : !selectedSlot ? 2 : 3;

  // ---------- Success screen ----------
  if (confirmed) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Header />
        <div className="max-w-md mx-auto px-6 py-16 animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
            <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-emerald-50 flex items-center justify-center">
              <span className="text-3xl">✓</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mb-2">You're booked</h1>
            <p className="text-slate-600 mb-8 leading-relaxed">
              {confirmed.service?.name ?? 'Appointment'} on{' '}
              <strong className="text-slate-900">
                {new Date(confirmed.startTime).toLocaleString(undefined, {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                  timeZone: 'UTC',
                })}
              </strong>
            </p>
            <button
              onClick={() => navigate('/my-appointments')}
              className="w-full mb-2 py-2.5 rounded-xl bg-slate-900 text-white font-medium hover:bg-slate-800 transition shadow-sm"
            >
              View my appointments
            </button>
            <button
              onClick={() => {
                setConfirmed(null);
                resetAll();
              }}
              className="w-full py-2.5 rounded-xl border border-slate-200 text-slate-700 font-medium hover:bg-slate-50 transition"
            >
              Book another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />
      <div className={`max-w-5xl mx-auto px-6 pt-10 ${selectedSlot ? 'pb-40' : 'pb-16'}`}>
        <div className="mb-8 animate-fade-in">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 mb-2">
            Book an appointment
          </h1>
          <p className="text-slate-600">Three quick steps and you're done.</p>
        </div>

        <Stepper current={step} />

        {error && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-rose-50 text-rose-700 text-sm border border-rose-100 animate-fade-in">
            {error}
          </div>
        )}

        {/* STEP 1: Services */}
        <section className="mb-12 animate-fade-in">
          <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
            Step 1 — Choose a service
          </h2>
          {loadingServices ? (
            <p className="text-slate-500">Loading services…</p>
          ) : services.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center text-slate-500">
              No services available yet.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
              {services.map((s) => {
                const active = selectedService?.id === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      setSelectedService(s);
                      setSelectedDate('');
                      setSelectedSlot(null);
                    }}
                    className={`group relative text-left p-5 rounded-2xl border transition-all ${
                      active
                        ? 'border-indigo-600 bg-white ring-2 ring-indigo-600/10 shadow-lg shadow-indigo-500/10'
                        : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-md'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 mb-4 rounded-xl flex items-center justify-center font-bold ${
                        active
                          ? 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white'
                          : 'bg-slate-100 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600'
                      } transition`}
                    >
                      {s.name.charAt(0)}
                    </div>
                    <div className="font-semibold text-slate-900 mb-1">{s.name}</div>
                    <div className="flex items-center gap-3 text-sm text-slate-500">
                      <span>{s.duration} min</span>
                      <span className="w-1 h-1 rounded-full bg-slate-300" />
                      <span>${s.price}</span>
                    </div>
                    {active && (
                      <div className="absolute top-4 right-4 w-6 h-6 rounded-full bg-indigo-600 text-white text-xs flex items-center justify-center font-bold">
                        ✓
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* STEP 2: Date */}
        {selectedService && (
          <section className="mb-12 animate-fade-in">
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
              Step 2 — Choose a date
            </h2>
            <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
              {days.map((d) => {
                const active = selectedDate === d.value;
                return (
                  <button
                    key={d.value}
                    onClick={() => setSelectedDate(d.value)}
                    className={`flex-shrink-0 w-20 py-3 rounded-xl border text-center transition-all ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white shadow-lg shadow-slate-900/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <div
                      className={`text-xs uppercase tracking-wider mb-1 ${
                        active ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {d.weekday}
                    </div>
                    <div className="text-xl font-bold leading-none">{d.dayNum}</div>
                    <div
                      className={`text-xs mt-1 ${
                        active ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {d.month}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* STEP 3: Time */}
        {selectedService && selectedDate && (
          <section className="animate-fade-in">
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
              Step 3 — Choose a time
            </h2>
            {loadingSlots ? (
              <p className="text-slate-500">Loading times…</p>
            ) : slots.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center text-slate-500">
                No times available on this day. Try another date.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {slots.map((slot) => {
                  const active = selectedSlot === slot;
                  return (
                    <button
                      key={slot}
                      onClick={() => setSelectedSlot(slot)}
                      className={`py-2.5 rounded-xl border text-sm font-semibold transition-all ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-600'
                      }`}
                    >
                      {formatSlot(slot)}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Sticky confirm bar */}
      {selectedSlot && selectedService && (
        <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/90 backdrop-blur-md border-t border-slate-200 shadow-2xl animate-slide-up">
          <div className="max-w-5xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-0.5">
                Confirm your booking
              </div>
              <div className="text-sm font-medium text-slate-900 truncate">
                {selectedService.name} · {new Date(selectedSlot).toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  timeZone: 'UTC',
                })}{' '}
                · {formatSlot(selectedSlot)}
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                onClick={resetAll}
                disabled={booking}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleBook}
                disabled={booking}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 transition shadow-md shadow-slate-900/10"
              >
                {booking ? 'Booking…' : 'Confirm booking'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}