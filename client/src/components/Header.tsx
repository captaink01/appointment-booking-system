import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import Logo from './Logo';

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navLink = (isActive: boolean) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition ${
      isActive
        ? 'text-indigo-600 bg-indigo-50'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/70 backdrop-blur-md border-b border-slate-200/70">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Logo />

        <nav className="flex items-center gap-1 sm:gap-2">
          {user ? (
            <>
              <NavLink to="/book" className={({ isActive }) => navLink(isActive)}>
                Book
              </NavLink>
              <NavLink to="/my-appointments" className={({ isActive }) => navLink(isActive)}>
                My appointments
              </NavLink>
              {user.role === 'OWNER' && (
                <NavLink to="/owner" className={({ isActive }) => navLink(isActive)}>
                  Dashboard
                </NavLink>
              )}

              <div className="flex items-center gap-3 pl-3 ml-2 border-l border-slate-200">
                <div className="hidden sm:block text-right leading-tight">
                  <div className="text-sm font-medium text-slate-900">{user.name}</div>
                  <div className="text-xs text-slate-500 capitalize">
                    {user.role.toLowerCase()}
                  </div>
                </div>
                <button
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  className="text-sm font-medium text-slate-600 hover:text-rose-600 transition-colors"
                >
                  Log out
                </button>
              </div>
            </>
          ) : (
            <>
              <NavLink to="/login" className={({ isActive }) => navLink(isActive)}>
                Log in
              </NavLink>
              <Link
                to="/register"
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition shadow-sm hover:shadow-md"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}