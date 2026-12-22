import { createElement, lazy, Suspense, useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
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
const pages = {
  dashboard: lazy(() => import('./pages/Dashboard')),
  'my-cars': lazy(() => import('./pages/MyCars')),
  documents: lazy(() => import('./pages/Documents')),
  recommend: lazy(() => import('./pages/Recommendation')),
  location: lazy(() => import('./pages/LocationFinder')),
  chatbot: lazy(() => import('./pages/Chatbot')),
  payments: lazy(() => import('./pages/PaymentTracker')),
  profile: lazy(() => import('./pages/Profile')),
  forum: lazy(() => import('./pages/Forum')),
  'forum/:id': lazy(() => import('./pages/DiscussionDetail')),
};

function App() {
  const dispatch = useDispatch();
  const location = useLocation();

  useEffect(() => {
    const expired = () => dispatch(logout());
    const sync = e => {
      if (e.key === 'token' || e.key === null) window.location.reload();
    };
    window.addEventListener('session-expired', expired);
    window.addEventListener('storage', sync);
    const controller = new AbortController();
    if (localStorage.getItem('token')) {
      dispatch(fetchUser(undefined, { signal: controller.signal }));
    } else {
      // Both API versions serve / on a separate host. Same-origin proxies only forward /api.
      const wakeUrl = apiOrigin === window.location.origin ? '/health' : apiOrigin + '/';
      api.get(wakeUrl, { signal: controller.signal }).catch(() => {});
    }
    return () => {
      controller.abort();
      window.removeEventListener('session-expired', expired);
      window.removeEventListener('storage', sync);
    };
  }, [dispatch]);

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
      <Navbar key={location.key} />
      <ConnectionStatus />
      <main id="content">
        <Suspense fallback={<p role="status" className="p-12 text-center">Loading…</p>}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Account key="login" />} />
            <Route path="/register" element={<Account key="register" register />} />
            <Route element={<ProtectedRoute />}>
              {Object.entries(pages).map(([path, Page]) => <Route key={path} path={path} element={createElement(Page)} />)}
            </Route>
            <Route path="*" element={<section className="p-12 text-center"><h1 className="text-3xl mb-6">Page not found</h1><Link className="action accent" to="/">Return home</Link></section>} />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}

export default App;
