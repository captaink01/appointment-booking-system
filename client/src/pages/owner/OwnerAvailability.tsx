import { useEffect, useState } from 'react';
import { api, ApiError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';

const DAYS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

type DayState = { enabled: boolean; startTime: string; endTime: string };

function emptyWeek(): Record<number, DayState> {
  const out: Record<number, DayState> = {};
  for (const d of DAYS) {
    out[d.value] = { enabled: false, startTime: '09:00', endTime: '17:00' };
  }
  return out;
}

// <input type="time"> returns "HH:MM" per spec, but some browsers add seconds.
// Normalize to 5 chars so backend comparisons and DB storage stay consistent.
function normalizeTime(t: string): string {
  return t.length >= 5 ? t.slice(0, 5) : t;
}

export default function OwnerAvailability() {
  const { token } = useAuth();
  const [days, setDays] = useState<Record<number, DayState>>(emptyWeek());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!token) return;
    api
      .ownerAvailability(token)
      .then((blocks) => {
        const next = emptyWeek();
        for (const b of blocks) {
          next[b.dayOfWeek] = {
            enabled: true,
            startTime: normalizeTime(b.startTime),
            endTime: normalizeTime(b.endTime),
          };
        }
        setDays(next);
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Failed to load availability'),
      )
      .finally(() => setLoading(false));
  }, [token]);

  function updateDay(day: number, patch: Partial<DayState>) {
    setDays((prev) => ({ ...prev, [day]: { ...prev[day], ...patch } }));
    setSaved(false);
    setError(null);
  }

  async function handleSave() {
    if (!token) return;
    setSaving(true);
    setError(null);
    setSaved(false);

    // Validate and build the payload
    const blocks: { dayOfWeek: number; startTime: string; endTime: string }[] = [];
    for (const d of DAYS) {
      const state = days[d.value];
      if (!state.enabled) continue;
      if (state.startTime >= state.endTime) {
        setError(`${d.label}: end time must be after start time`);
        setSaving(false);
        return;
      }
      blocks.push({
        dayOfWeek: d.value,
        startTime: state.startTime,
        endTime: state.endTime,
      });
    }

    try {
      const result = await api.replaceOwnerAvailability(blocks, token);
      const next = emptyWeek();
      for (const b of result) {
        next[b.dayOfWeek] = {
          enabled: true,
          startTime: normalizeTime(b.startTime),
          endTime: normalizeTime(b.endTime),
        };
      }
      setDays(next);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 mb-1">Availability</h1>
        <p className="text-slate-600">
          Set your weekly working hours. Times are interpreted as UTC.
        </p>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 text-rose-700 text-sm border border-rose-100">
          {error}
        </div>
      )}
      {saved && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 text-emerald-700 text-sm border border-emerald-100">
          ✓ Availability saved
        </div>
      )}

      {loading ? (
        <p className="text-slate-500">Loading…</p>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {DAYS.map((d, i) => {
            const state = days[d.value];
            return (
              <div
                key={d.value}
                className={`p-4 flex flex-col sm:flex-row sm:items-center gap-4 ${
                  i > 0 ? 'border-t border-slate-100' : ''
                }`}
              >
                <label className="flex items-center gap-3 sm:w-40 shrink-0 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={state.enabled}
                    onChange={(e) => updateDay(d.value, { enabled: e.target.checked })}
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span
                    className={`font-medium ${
                      state.enabled ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {d.label}
                  </span>
                </label>

                {state.enabled ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="time"
                      value={state.startTime}
                      onChange={(e) =>
                        updateDay(d.value, { startTime: normalizeTime(e.target.value) })
                      }
                      className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                    <span className="text-slate-400">to</span>
                    <input
                      type="time"
                      value={state.endTime}
                      onChange={(e) =>
                        updateDay(d.value, { endTime: normalizeTime(e.target.value) })
                      }
                      className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                ) : (
                  <span className="text-sm text-slate-400">Closed</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving || loading}
          className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50 transition shadow-sm"
        >
          {saving ? 'Saving…' : 'Save availability'}
        </button>
      </div>
    </div>
  );
}