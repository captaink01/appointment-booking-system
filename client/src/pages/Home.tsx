import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="text-xl font-semibold text-gray-900">
            Appointment Booking
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            {user ? (
              <>
                <Link to="/book" className="text-gray-600 hover:text-gray-900">
                  Book
                </Link>
                <Link to="/my-appointments" className="text-gray-600 hover:text-gray-900">
                  My appointments
                </Link>
                <span className="text-gray-600">
                  {user.name} <span className="text-gray-400">({user.role})</span>
                </span>
              </>
            ) : (
              <>
                <Link to="/login" className="text-gray-600 hover:text-gray-900">
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="px-3 py-1.5 rounded-md bg-gray-900 text-white hover:bg-gray-800 transition"
                >
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-20">
        <h1 className="text-5xl font-bold text-gray-900 mb-4 max-w-2xl leading-tight">
          Book your appointment in seconds.
        </h1>
        <p className="text-lg text-gray-600 mb-8 max-w-xl">
          Pick a service, choose a time that works, and we will see you then.
        </p>
        <Link
          to="/book"
          className="inline-block px-6 py-3 rounded-md bg-gray-900 text-white font-medium hover:bg-gray-800 transition"
        >
          Book now
        </Link>
      </main>
    </div>
  );
}