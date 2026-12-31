import { Link, NavLink } from 'react-router-dom';
import { useState } from 'react';
import { ArrowUpRight, Menu, X, LogOut } from 'lucide-react';
import Logo from './Logo';
import { Theme } from './Controls';
import { useSession } from '../auth/session';
export default function Header() {
  const { user, explore, demo, leave } = useSession();
  const [open, set] = useState(false);
  return (
    <header className="site-header">
      <div className="container row split">
        <Logo />
        <nav className={open ? 'open' : ''} onClick={() => set(false)}>
          {user ? (
            <>
              <NavLink to="/book">Book a visit</NavLink>
              <NavLink to="/my-appointments">My appointments</NavLink>
            </>
          ) : (
            <>
              <a href="#services">Services</a>
              <a href="#how">How it works</a>
              <button onClick={() => explore('OWNER')}>
                Owner demo <ArrowUpRight />
              </button>
            </>
          )}
        </nav>
        <div className="row top-actions">
          <Theme />
          {user ? (
            <>
              <span className="identity">{user.name}</span>
              {!demo && (
                <button className="icon" aria-label="Sign out" onClick={leave}>
                  <LogOut />
                </button>
              )}
            </>
          ) : (
            <>
              {!import.meta.env.DEMO_ONLY && <Link to="/login">Log in</Link>}
              <button className="primary" onClick={() => explore('CLIENT')}>
                Book now <ArrowUpRight />
              </button>
            </>
          )}
          <button
            className="icon mobile"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => set(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
