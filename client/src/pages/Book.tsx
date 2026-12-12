import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { Service, Appointment } from '../types';

// Utility: build "YYYY-MM-DD" from a Date using LOCAL time (not toISOString,
// which uses UTC and can be off by a day depending on the user's timezone).
function toYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Utility: render an ISO slot string as "HH:MM" UTC (matches what the
// backend generates; see the "timezone" note at the end).
function formatSlot(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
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

  // Build the next 14 days once, on mount
  const [days] = useState(() => {
    const out: { value: string; weekday: string; label: string }[] = [];
    const today = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      out.push({
        value: toYMD(d),
        weekday: d.toLocaleDateString(undefined, { weekday: 'short' }),
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      });
    }
    return out;
  });

  // 1. Load services once
  useEffect(() => {
    api
      .listServices()
      .then(setServices)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Failed to load services'),
      )
      .finally(() => setLoadingServices(false));
  }, []);

  // 2. Load slots whenever service or date changes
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
        setError(err instanceof ApiError ? err.message : 'Failed to load slots'),
      )
      .finally(() => setLoadingSlots(false));
  }, [selectedService, selectedDate]);

  // 3. Confirm booking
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

  // ---------- Success screen ----------
  if (confirmed) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-white rounded-lg border border-gray-200 p-8 shadow-sm text-center">
          <div className="text-4xl mb-3">✓</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">You're booked!</h1>
          <p className="text-gray-600 mb-6">
            {confirmed.service?.name ?? 'Appointment'} on{' '}
            <strong>{new Date(confirmed.startTime).toLocaleString(undefined, { timeZone: 'UTC' })}</strong>
          </p>
          <button
            onClick={() => navigate('/my-appointments')}
            className="w-full mb-2 py-2 rounded-md bg-gray-900 text-white font-medium hover:bg-gray-800 transition"
          >
            View my appointments
          </button>
          <button
            onClick={() => {
              setConfirmed(null);
              setSelectedService(null);
              setSelectedDate('');
              setSelectedSlot(null);
            }}
            className="w-full py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 transition"
          >
            Book another
          </button>
        </div>
      </div>
    );
  }

  // ---------- Booking form ----------
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Book an appointment</h1>
        <p className="text-gray-600 mb-8">
          Choose a service, pick a date, then pick a time.
        </p>

        {error && (
          <div className="mb-6 px-3 py-2 rounded-md bg-red-50 text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* STEP 1: service */}
        <section className="mb-10">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">1. Service</h2>
          {loadingServices ? (
            <p className="text-gray-500">Loading services…</p>
          ) : (
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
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
                    className={`text-left p-4 rounded-lg border transition ${
                      active
                        ? 'border-gray-900 bg-gray-900 text-white'
                        : 'border-gray-200 bg-white hover:border-gray-400'
                    }`}
                  >
                    <div className="font-semibold">{s.name}</div>
                    <div className={`text-sm ${active ? 'text-gray-200' : 'text-gray-500'}`}>
                      {s.duration} min · ${s.price}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* STEP 2: date */}
        {selectedService && (
          <section className="mb-10">
            <h2 className="text-lg font-semibold text-gray-900 mb-3">2. Date</h2>
            <div className="flex gap-2 overflow-x-auto pb-2">
              {days.map((d) => {
                const active = selectedDate === d.value;
                return (
                  <button
                    key={d.value}
                    onClick={() => setSelectedDate(d.value)}
                    className={`flex-shrink-0 w-20 py-3 rounded-lg border text-sm transition ${
                      active
                        ? 'border-gray-900 bg-gray-900 text-white'
                        : 'border-gray-200 bg-white hover:border-gray-400'
                    }`}
                  >
                    <div className={active ? 'text-gray-300' : 'text-gray-500'}>
                      {d.weekday}
                    </div>
                    <div className="font-semibold">{d.label}</div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* STEP 3: slots */}
        {selectedService && selectedDate && (
          <section className="mb-10">
            <h2 className="text-lg font-semibold text-gray-900 mb-3">3. Time</h2>
            {loadingSlots ? (
              <p className="text-gray-500">Loading times…</p>
            ) : slots.length === 0 ? (
              <p className="text-gray-500">
                No times available on this day. Try another date.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {slots.map((slot) => {
                  const active = selectedSlot === slot;
                  return (
                    <button
                      key={slot}
                      onClick={() => setSelectedSlot(slot)}
                      className={`py-2 rounded-md border text-sm font-medium transition ${
                        active
                          ? 'border-gray-900 bg-gray-900 text-white'
                          : 'border-gray-200 bg-white hover:border-gray-400'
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

        {/* STEP 4: confirm */}
        {selectedSlot && (
          <section className="mb-6 p-4 rounded-lg bg-white border border-gray-200">
            <p className="text-gray-700 mb-3">
              Booking <strong>{selectedService?.name}</strong> on{' '}
              <strong>{selectedDate}</strong> at <strong>{formatSlot(selectedSlot)}</strong>.
            </p>
            <button
              onClick={handleBook}
              disabled={booking}
              className="px-5 py-2 rounded-md bg-gray-900 text-white font-medium hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {booking ? 'Booking…' : 'Confirm booking'}
            </button>
          </section>
        )}
      </div>
    </div>
  );
}