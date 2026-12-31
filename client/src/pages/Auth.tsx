import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useSession } from '../auth/session';
import { authenticate } from '../api/client';
import { message } from '../lib';
import Logo from '../components/Logo';
import { Theme } from '../components/Controls';
export default function Auth({ register = false }: { register?: boolean }) {
  const { login } = useSession();
  const [busy, set] = useState(false);
  const [error, fail] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    set(true);
    fail('');
    try {
      await login(await authenticate(register, Object.fromEntries(new FormData(e.currentTarget))));
    } catch (err) {
      fail(message(err));
    } finally {
      set(false);
    }
  }
  return (
    <main className="auth container">
      <div className="row split">
        <Logo />
        <Theme />
      </div>
      <form className="panel" onSubmit={submit}>
        <h1>{register ? 'Create account' : 'Welcome back'}</h1>
        <p>
          {register ? 'Create a private client account.' : 'Log in to manage studio appointments.'}
        </p>
        {register && (
          <label>
            Full name
            <input name="name" autoComplete="name" maxLength={80} required />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={register ? 8 : 1}
            autoComplete={register ? 'new-password' : 'current-password'}
            required
            placeholder={register ? 'At least 8 characters' : ''}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          {busy ? 'Connecting…' : register ? 'Create account' : 'Log in'} <ArrowRight />
        </button>
        <Link className="link" to={register ? '/login' : '/register'}>
          {register ? 'Already registered? Log in' : 'Create an account'}
        </Link>
      </form>
    </main>
  );
}
