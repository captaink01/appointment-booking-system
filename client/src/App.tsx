import { Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Book from './pages/Book';
import MyAppointments from './pages/MyAppointments';
import ProtectedRoute from './components/ProtectedRoute';
import OwnerLayout from './components/owner/OwnerLayout';
import OwnerOverview from './pages/owner/OwnerOverview';
import OwnerAppointments from './pages/owner/OwnerAppointments';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route
        path="/book"
        element={<ProtectedRoute><Book /></ProtectedRoute>}
      />
      <Route
        path="/my-appointments"
        element={<ProtectedRoute><MyAppointments /></ProtectedRoute>}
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
        {/* /owner/services and /owner/availability come in Part 2 */}
        <Route path="services" element={<div className="text-slate-500">Coming next…</div>} />
        <Route path="availability" element={<div className="text-slate-500">Coming next…</div>} />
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