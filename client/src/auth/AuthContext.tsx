import { useState, useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Compass } from 'lucide-react';
import { api, restore, forget, logout, settings, ApiError } from '../api/client';
import { visitor, demo as localApi, resetDemo } from '../api/demo';
import { read, write, message } from '../lib';
import type { User, Role } from '../types';
import { Dialog, Waiting } from '../components/Controls';
import { Context } from './session';
const demoOnly = import.meta.env.DEMO_ONLY;
const guide = [
  [
    'Start as a customer',
    'Pick a service, choose a date and request a time. The studio receives a pending request.',
  ],
  [
    'Review the request',
    'Switch to the owner view and open Appointments. Filter by Pending and confirm the visit.',
  ],
  [
    'Manage the calendar',
    'Check the week view, change working hours or block a date. Switch back to see how availability changes. Demo data stays in your browser.',
  ],
];
export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [role, setRole] = useState<Role | null>(() => read('role') as Role | null);
  const [user, setUser] = useState<User | null | undefined>(() =>
    role ? visitor(role) : !demoOnly && read('session') ? undefined : null,
  );
  const [studio, setStudio] = useState({ zone: 'UTC', accepting: true });
  const [error, setError] = useState('');
  const [notice, notify] = useState('');
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    if (user !== undefined) return;
    let active = true;
    restore()
      .then(async (u) => {
        const z = await settings();
        if (active) {
          setStudio(z);
          setUser(u);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          forget();
          setUser(null);
        } else setError('Unable to restore the studio session. The server may still be starting.');
      });
    return () => {
      active = false;
    };
  }, [user]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  function explore(value: Role, to?: string) {
    setRole(value);
    setUser(visitor(value));
    setStudio({ zone: 'UTC', accepting: true });
    write('role', value);
    setStep(null);
    navigate(to || (value === 'OWNER' ? '/owner' : '/book'));
  }
  async function login(account: User) {
    const z = await settings();
    setStudio(z);
    setRole(null);
    write('role', null);
    setUser(account);
    navigate(account.role === 'OWNER' ? '/owner' : '/book', { replace: true });
  }
  async function leave() {
    try {
      if (!role) await logout();
      setRole(null);
      write('role', null);
      setUser(null);
      navigate('/');
    } catch (e) {
      notify(message(e));
    }
  }
  if (user === undefined)
    return (
      <main className="container">
        <Waiting error={error} reload={() => location.reload()} />
      </main>
    );
  return (
    <Context.Provider
      value={{
        user,
        demo: !!role,
        ...studio,
        api: role ? localApi : api,
        login,
        leave,
        explore,
        notify,
        tour: () => setStep(0),
      }}
    >
      {role && (
        <div className="demo-strip row">
          <span>
            <Compass />
            Demo workspace
          </span>
          <button onClick={() => explore(role === 'OWNER' ? 'CLIENT' : 'OWNER')}>
            {role === 'OWNER' ? 'Customer view' : 'Owner view'}
          </button>
          <button onClick={() => setStep(0)}>Tour</button>
          <button onClick={() => setStep(-1)}>Reset</button>
          <button onClick={leave}>Exit demo</button>
        </div>
      )}
      <div key={role || user?.id || 'guest'}>{children}</div>
      {notice && (
        <div className="toast row" role="status">
          <CheckCircle />
          {notice}
        </div>
      )}
      {step === -1 ? (
        <Dialog title="Reset demo?" close={() => setStep(null)}>
          <p>Your sample appointments, hours and services will be replaced in this browser.</p>
          <div className="actions">
            <button className="secondary" onClick={() => setStep(null)}>
              Cancel
            </button>
            <button
              className="primary"
              onClick={() => {
                resetDemo();
                location.reload();
              }}
            >
              Reset demo
            </button>
          </div>
        </Dialog>
      ) : (
        step !== null && (
          <Dialog title="Bookly tour" close={() => setStep(null)}>
            <p className="eyebrow">Step {step + 1} of 3</p>
            <h3>{guide[step][0]}</h3>
            <p>{guide[step][1]}</p>
            <div className="actions">
              {step > 0 && (
                <button className="secondary" onClick={() => setStep(step - 1)}>
                  Back
                </button>
              )}
              {step < 2 ? (
                <button className="primary" onClick={() => setStep(step + 1)}>
                  Next
                </button>
              ) : (
                <button className="primary" onClick={() => explore('CLIENT')}>
                  Try booking
                </button>
              )}
            </div>
          </Dialog>
        )
      )}
    </Context.Provider>
  );
}
