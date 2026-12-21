import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchUser, logout } from '../store/authSlice';

export default function ProtectedRoute() {
  const { user, loading, error } = useSelector(state => state.auth);
  const location = useLocation();
  const dispatch = useDispatch();

  if (loading) return <p role="status" className="p-12 text-center">Loading your garage…</p>;
  if (!user && error) return (
    <section className="p-10 text-center">
      <p role="alert" className="mb-6">{error}</p>
      <button className="action accent" onClick={() => dispatch(fetchUser())}>Try again</button>
      <button className="action ml-3" onClick={() => dispatch(logout())}>Log out</button>
    </section>
  );
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}
