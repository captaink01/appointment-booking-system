import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useLoad } from '../../api/useLoad';
import { useSession } from '../../auth/session';
import { Dialog, Waiting } from '../../components/Controls';
import type { Service } from '../../types';
import { message, money } from '../../lib';
export default function OwnerServices() {
  const { api, notify } = useSession();
  const list = useLoad('all', () => api.services(true));
  const [target, open] = useState<Partial<Service> | null>(null);
  const [error, fail] = useState('');
  const [busy, set] = useState(false);
  async function save(id: number | undefined, data: Partial<Service>) {
    set(true);
    fail('');
    try {
      await api.saveService(id, data);
      open(null);
      list.reload();
      notify('Service updated');
    } catch (err) {
      fail(message(err));
    } finally {
      set(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    save(target?.id, {
      name: String(values.get('name')).trim(),
      description: String(values.get('description')).trim(),
      price: Number(values.get('price')),
      duration: Number(values.get('duration')),
    });
  }
  return (
    <>
      <div className="row split">
        <h1>Services</h1>
        <button
          className="primary"
          onClick={() => {
            fail('');
            open({});
          }}
        >
          <Plus />
          New service
        </button>
      </div>
      <p>Archived services stay in your appointment history.</p>
      {error && !target && <p role="alert">{error}</p>}
      {!list.data ? (
        <Waiting {...list} />
      ) : (
        list.data.map((s) => (
          <article className="panel row split service-row" key={s.id}>
            <div>
              <strong>
                {s.name}
                {s.archived ? ' · Archived' : ''}
              </strong>
              <p>
                {s.duration} min · {money(s.price)}
              </p>
              <small>{s.description}</small>
            </div>
            <div className="row">
              <button
                className="secondary"
                onClick={() => {
                  fail('');
                  open(s);
                }}
              >
                Edit
              </button>
              <button
                className="link"
                disabled={busy}
                onClick={() => save(s.id, { archived: !s.archived })}
              >
                {s.archived ? 'Restore' : 'Archive'}
              </button>
            </div>
          </article>
        ))
      )}
      {target && (
        <Dialog title={target.id ? 'Edit service' : 'New service'} close={() => open(null)}>
          <form onSubmit={submit}>
            <label>
              Service name
              <input
                name="name"
                required
                pattern=".*\S.*"
                maxLength={100}
                defaultValue={target.name}
              />
            </label>
            <label>
              Description
              <textarea
                name="description"
                maxLength={600}
                defaultValue={target.description || ''}
              />
            </label>
            <div className="row">
              <label>
                Duration (min)
                <input
                  type="number"
                  name="duration"
                  min={1}
                  max={1440}
                  required
                  defaultValue={target.duration || 30}
                />
              </label>
              <label>
                Price ($)
                <input
                  type="number"
                  name="price"
                  required
                  min={0}
                  max={99999999}
                  step=".01"
                  defaultValue={target.price}
                />
              </label>
            </div>
            {error && <p role="alert">{error}</p>}
            <div className="actions">
              <button className="primary" disabled={busy}>
                Save service
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
