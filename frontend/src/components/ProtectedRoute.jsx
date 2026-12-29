import { useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useMatch } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchUser, logout } from '../store/authSlice';
import { accountGarage } from '../garage';
import { createGuestGarage } from '../guestGarage';

function GuestGarage() {
  // One in-memory garage for this visit, shared across the nested tool routes.
  const [garage] = useState(createGuestGarage);
  return (
    <>
      <aside aria-label="Guest mode" className="guest-notice">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
          <strong>Guest mode</strong>
          <p className="mr-auto max-sm:order-last max-sm:w-full">Sample data resets when you leave or reload.</p>
          <Link to="/register">Create account</Link>
        </div>
      </aside>
      <Outlet context={garage} />
    </>
  );
}

export default function ProtectedRoute({ allowGuest = false }) {
  const { user, loading, error } = useSelector(state => state.auth);
  const location = useLocation();
  const discussion = useMatch('/forum/:id');
  const dispatch = useDispatch();

  if (loading) return <p role="status" className="p-12 text-center">Loading your garage…</p>;
  if (!user && error) return (
    <section className="p-10 text-center">
      <p role="alert" className="mb-6">{error}</p>
      <button className="action accent" onClick={() => dispatch(fetchUser())}>Try again</button>
      <button className="action ml-3" onClick={() => dispatch(logout())}>Log out</button>
    </section>
  );
  const sample = discussion?.params.id.startsWith('sample-');
  if (user) return sample ? <Navigate to="/forum" replace /> : <Outlet context={accountGarage} />;
  if (allowGuest && (!discussion || sample)) return <GuestGarage />;
  return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}
