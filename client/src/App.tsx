import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Book from './pages/Book';
import MyAppointments from './pages/MyAppointments';
import ProtectedRoute from './components/ProtectedRoute';
import OwnerLayout from './components/owner/OwnerLayout';
import OwnerOverview from './pages/owner/OwnerOverview';
import OwnerAppointments from './pages/owner/OwnerAppointments';
import OwnerServices from './pages/owner/OwnerServices';
import OwnerAvailability from './pages/owner/OwnerAvailability';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route
        path="/book"
        element={<ProtectedRoute role="CLIENT"><Book /></ProtectedRoute>}
      />
      <Route
        path="/my-appointments"
        element={<ProtectedRoute role="CLIENT"><MyAppointments /></ProtectedRoute>}
      />

      <Route
        path="/owner"
        element={
          <ProtectedRoute role="OWNER">
            <OwnerLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<OwnerOverview />} />
        <Route path="appointments" element={<OwnerAppointments />} />
        <Route path="services" element={<OwnerServices />} />
        <Route path="availability" element={<OwnerAvailability />} />
      </Route>

      <Route
        path="*"
        element={
          <div className="min-h-screen flex items-center justify-center bg-slate-50">
            <p className="text-slate-600">Page not found</p>
          </div>
        }
      />
    </Routes>
  );
}