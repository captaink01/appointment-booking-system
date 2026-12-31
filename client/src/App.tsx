import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSession } from './auth/session';
import Home from './pages/Home';
import Book from './pages/Book';
import Auth from './pages/Auth';
import Header from './components/Header';
import MyAppointments from './pages/MyAppointments';
import OwnerLayout from './components/owner/OwnerLayout';
import OwnerOverview from './pages/owner/OwnerOverview';
import OwnerAppointments from './pages/owner/OwnerAppointments';
import OwnerServices from './pages/owner/OwnerServices';
import OwnerAvailability from './pages/owner/OwnerAvailability';
export default function App() {
  const { user } = useSession();
  const location = useLocation();
  const owner = user?.role === 'OWNER';
  const home = owner ? '/owner' : user ? '/book' : '/';
  const redirect = <Navigate to={home} replace />;
  const login = user || import.meta.env.DEMO_ONLY ? redirect : <Auth />;
  return (
    <Routes>
      <Route path="/" element={user ? redirect : <Home />} />
      <Route path="/login" element={login} />
      <Route
        path="/register"
        element={user || import.meta.env.DEMO_ONLY ? redirect : <Auth key="register" register />}
      />
      <Route
        element={
          user && !owner ? (
            <>
              <Header />
              <Outlet />
            </>
          ) : (
            redirect
          )
        }
      >
        <Route path="/book" element={<Book key={location.key} />} />
        <Route path="/my-appointments" element={<MyAppointments />} />
      </Route>
      <Route path="/owner" element={owner ? <OwnerLayout /> : redirect}>
        <Route index element={<OwnerOverview />} />
        <Route path="appointments" element={<OwnerAppointments key="visits" />} />
        <Route path="customers" element={<OwnerAppointments key="people" customers />} />
        <Route path="services" element={<OwnerServices />} />
        <Route path="availability" element={<OwnerAvailability />} />
      </Route>
      <Route path="*" element={redirect} />
    </Routes>
  );
}
