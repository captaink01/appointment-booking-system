import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import Header from '../components/Header';

export default function Home() {
  const { user } = useAuth();

  const steps = [
    { num: '01', title: 'Pick a service', body: 'Choose what you need from the list of offerings.' },
    { num: '02', title: 'Choose a time', body: 'Pick a date and see only the slots that are actually free.' },
    { num: '03', title: "You're booked", body: 'Get instant confirmation. Show up and skip the wait.' },
  ];

  if (user?.role === 'OWNER') return <Navigate to="/owner" replace />;

  return (
    <div className="min-h-screen bg-white cursor-default">
      <Header />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-indigo-50/60 via-white to-white" />
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[80rem] h-[40rem] rounded-full opacity-30 blur-3xl -z-10"
          style={{ background: 'radial-gradient(circle, #a5b4fc 0%, transparent 70%)' }}
        />
        <div className="max-w-5xl mx-auto px-6 pt-24 pb-20 text-center animate-fade-in">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-medium mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
            Now booking no phone calls needed
          </div>
          <h1 className="text-5xl sm:text-6xl font-bold tracking-tight text-slate-900 mb-6 leading-[1.05]">
            Book your next visit
            <br />
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">
              in under a minute.
            </span>
          </h1>
          <p className="text-lg text-slate-600 max-w-xl mx-auto mb-10">
            See real availability, pick a slot that fits your day, and get instant confirmation all from your browser.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              to={user ? '/book' : '/register'}
              className="px-6 py-3 rounded-xl bg-slate-900 text-white font-medium hover:bg-slate-800 transition shadow-lg shadow-slate-900/10 hover:shadow-slate-900/25"
            >
              {user ? 'Book now' : 'Get started'}
            </Link>
            {!user && (
              <Link
                to="/login"
                className="px-6 py-3 rounded-xl border border-slate-200 text-slate-700 font-medium hover:bg-slate-50 transition"
              >
                Log in
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-5xl mx-auto px-6 py-20">
        <div className="grid md:grid-cols-3 gap-6">
          {steps.map((s) => (
            <div
              key={s.num}
              className="p-6 rounded-2xl border border-slate-200 bg-white hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/5 transition"
            >
              <div className="text-xs font-semibold text-indigo-600 mb-3 tracking-widest">
                {s.num}
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">{s.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">
        Bookly appointment booking made simple.
      </footer>
    </div>
  );
}