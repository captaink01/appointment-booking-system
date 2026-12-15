import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import type { Service } from '../../types';

type FormState = { name: string; description: string; duration: string; price: string };

const emptyForm: FormState = { name: '', description: '', duration: '30', price: '0' };

export default function OwnerServices() {
  const { token } = useAuth();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modal, setModal] = useState<
    { mode: 'create' } | { mode: 'edit'; service: Service } | null
  >(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Service | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api
      .listServices()
      .then(setServices)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Failed to load services'),
      )
      .finally(() => setLoading(false));
  }, [token]);

  function openCreate() {
    setForm(emptyForm);
    setModal({ mode: 'create' });
    setError(null);
  }

  function openEdit(service: Service) {
    setForm({
      name: service.name,
      description: service.description ?? '',
      duration: String(service.duration),
      price: String(service.price),
    });
    setModal({ mode: 'edit', service });
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token || !modal) return;

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      duration: Number(form.duration),
      price: Number(form.price),
    };

    if (!payload.name) { setError('Name is required'); return; }
    if (!Number.isFinite(payload.duration) || payload.duration <= 0) {
      setError('Duration must be a positive number');
      return;
    }
    if (!Number.isFinite(payload.price) || payload.price < 0) {
      setError('Price must be zero or positive');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (modal.mode === 'create') {
        const created = await api.createService(payload, token);
        setServices((prev) => [...prev, created]);
      } else {
        const updated = await api.updateService(modal.service.id, payload, token);
        setServices((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      }
      setModal(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!token || !deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteService(deleteTarget.id, token);
      setServices((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'Delete failed');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 mb-1">Services</h1>
          <p className="text-slate-600">What clients can book.</p>
        </div>
        <button
          onClick={openCreate}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition shadow-sm shrink-0"
        >
          + Add service
        </button>
      </div>

      {error && !modal && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 text-rose-700 text-sm border border-rose-100">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-slate-500">Loading…</p>
      ) : services.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed border-slate-300 text-center text-slate-500">
          No services yet. Add your first one above.
        </div>
      ) : (
        <div className="space-y-2">
          {services.map((s) => (
            <div
              key={s.id}
              className="p-5 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 mb-1">{s.name}</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                  <span>{s.duration} min</span>
                  <span>${s.price.toFixed(2)}</span>
                  {s.description && (
                    <span className="truncate max-w-xs">{s.description}</span>
                  )}
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => openEdit(s)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                  Edit
                </button>
                <button
                  onClick={() => {
                    setDeleteTarget(s);
                    setDeleteError(null);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-rose-600 hover:bg-rose-50 hover:border-rose-300 transition"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-2xl animate-slide-up"
          >
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              {modal.mode === 'create' ? 'Add service' : 'Edit service'}
            </h3>

            {error && (
              <div className="mb-4 px-3 py-2 rounded-lg bg-rose-50 text-rose-700 text-sm">
                {error}
              </div>
            )}

            <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
              className="w-full mb-4 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />

            <label className="block text-sm font-medium text-slate-700 mb-1">
              Description (optional)
            </label>
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={2}
              className="w-full mb-4 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
            />

            <div className="grid grid-cols-2 gap-3 mb-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.duration}
                  onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Price ($)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50 transition shadow-sm"
              >
                {saving ? 'Saving…' : modal.mode === 'create' ? 'Create' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 p-6 shadow-2xl animate-slide-up">
            <h3 className="text-lg font-bold text-slate-900 mb-2">
              Delete "{deleteTarget.name}"?
            </h3>
            <p className="text-sm text-slate-600 mb-4">
              This cannot be undone. Services with existing bookings cannot be deleted.
            </p>
            {deleteError && (
              <div className="mb-4 px-3 py-2 rounded-lg bg-rose-50 text-rose-700 text-sm">
                {deleteError}
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError(null);
                }}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-50 transition"
              >
                Keep it
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-medium hover:bg-rose-700 disabled:opacity-50 transition shadow-sm"
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}