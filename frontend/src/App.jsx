import { createElement, lazy, Suspense, useEffect } from 'react';
import { Link, matchPath, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Navbar from './components/Navbar';
import ConnectionStatus from './components/ConnectionStatus';
import api, { apiOrigin } from './api';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import { fetchUser, logout } from './store/authSlice';

const Account = lazy(() => import('./pages/Account'));
const Profile = lazy(() => import('./pages/Profile'));
const pages = {
  dashboard: lazy(() => import('./pages/Dashboard')),
  'my-cars': lazy(() => import('./pages/MyCars')),
  documents: lazy(() => import('./pages/Documents')),
  recommend: lazy(() => import('./pages/Recommendation')),
  location: lazy(() => import('./pages/LocationFinder')),
  chatbot: lazy(() => import('./pages/Chatbot')),
  payments: lazy(() => import('./pages/PaymentTracker')),
  forum: lazy(() => import('./pages/Forum')),
  'forum/:id': lazy(() => import('./pages/DiscussionDetail')),
};

function App() {
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const inGarage = Object.keys(pages).some(path => matchPath(path, location.pathname));
  const onAccountPage = ['/login', '/register'].some(path => matchPath(path, location.pathname));

  useEffect(() => {
    const expired = () => {
      dispatch(logout());
      // Never silently replace someone's open garage with sample records.
      if (inGarage) navigate('/login', { replace: true, state: { from: location.pathname + location.search } });
    };
    window.addEventListener('session-expired', expired);
    return () => window.removeEventListener('session-expired', expired);
  }, [dispatch, inGarage, location, navigate]);

  useEffect(() => {
    const sync = e => {
      if (e.key === 'token' || e.key === null) window.location.reload();
    };
    window.addEventListener('storage', sync);
    const controller = new AbortController();
    if (localStorage.getItem('token')) {
      dispatch(fetchUser(undefined, { signal: controller.signal }));
    }
    return () => {
      controller.abort();
      window.removeEventListener('storage', sync);
    };
  }, [dispatch]);

  useEffect(() => {
    if (!onAccountPage || localStorage.getItem('token')) return;
    const controller = new AbortController();
    // Same-origin proxies only forward /api. Guest visits need no server connection.
    const wakeUrl = apiOrigin === window.location.origin ? '/health' : apiOrigin + '/';
    api.get(wakeUrl, { signal: controller.signal }).catch(() => {});
    return () => controller.abort();
  }, [onAccountPage]);

  useEffect(() => {
    toast.dismiss();
    toast.clearWaitingQueue();
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [location]);

  return (
    <>
      <ToastContainer limit={2} pauseOnFocusLoss={false} position="bottom-right" hideProgressBar theme="dark" autoClose={3500} />
      <a className="skip" href="#content">Skip to content</a>
      <Navbar key={location.key} inGarage={inGarage} />
      <ConnectionStatus />
      <main id="content">
        <Suspense fallback={<p role="status" className="p-12 text-center">Loading…</p>}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Account key="login" />} />
            <Route path="/register" element={<Account key="register" register />} />
            <Route element={<ProtectedRoute allowGuest />}>
              {Object.entries(pages).map(([path, Page]) => <Route key={path} path={path} element={createElement(Page)} />)}
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route path="/profile" element={<Profile />} />
            </Route>
            <Route path="*" element={<section className="p-12 text-center"><h1 className="text-3xl mb-6">Page not found</h1><Link className="action accent" to="/">Return home</Link></section>} />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}

export default App;
