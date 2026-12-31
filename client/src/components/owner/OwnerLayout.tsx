import { NavLink, Outlet } from 'react-router-dom';
import { CalendarDays, CalendarCheck, Contact, Clock, Scissors, LogOut } from 'lucide-react';
import { useSession } from '../../auth/session';
import Logo from '../Logo';
import { Theme } from '../Controls';
const links = [
  ['', 'Calendar', CalendarDays],
  ['appointments', 'Appointments', CalendarCheck],
  ['customers', 'Customers', Contact],
  ['services', 'Services', Scissors],
  ['availability', 'Hours', Clock],
] as const;
export default function OwnerLayout() {
  const { demo, user, leave, zone } = useSession();
  return (
    <div className="owner">
      <header className="row split">
        <Logo />
        <div className="row">
          <span className="identity">{user?.name}</span>
          <Theme />
          {!demo && (
            <button aria-label="Sign out" className="icon" onClick={leave}>
              <LogOut />
            </button>
          )}
        </div>
      </header>
      <div className="owner-body">
        <nav>
          {links.map(([path, name, Icon]) => (
            <NavLink key={path} end={!path} to={'/owner' + (path ? '/' + path : '')}>
              <Icon />
              {name}
            </NavLink>
          ))}
          <small>Studio time · {zone}</small>
        </nav>
        <main className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
