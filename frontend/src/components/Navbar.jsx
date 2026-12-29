import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { ArrowUpRight, LogOut, Menu, X } from 'lucide-react';
import { logout } from '../store/authSlice';
import Brand from './Brand';

const navigation = [
  ['/', 'Home'], ['/#features', 'Features'], ['/#how-it-works', 'How it works'], ['/#faq', 'FAQ'],
];
const tools = [
  ['/dashboard', 'Dashboard'], ['/my-cars', 'My cars'], ['/documents', 'Documents'],
  ['/recommend', 'AI match'], ['/location', 'Locator'], ['/chatbot', 'Chat'],
  ['/payments', 'Payments'], ['/forum', 'Forum'],
];
const accountTools = [...tools, ['/profile', 'Profile']];

export default function Navbar({ inGarage }) {
  const { user } = useSelector(state => state.auth);
  const { pathname, search, hash } = useLocation();
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const header = useRef(null);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [section, setSection] = useState(hash);

  useEffect(() => {
    if (pathname !== '/' || user) return;
    const update = () => {
      const sections = navigation.slice(1).map(([to]) => document.querySelector(to.slice(1)));
      const current = sections.filter(item => item && item.getBoundingClientRect().top <= 112).at(-1);
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      setSection(atEnd ? '#faq' : current ? '#' + current.id : '');
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [pathname, user]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = e => {
      if (!header.current?.contains(e.target)) setOpen(false);
    };
    const onKey = e => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [open]);

  function signOut() {
    dispatch(logout());
    navigate('/', { replace: true });
  }

  const active = pathname === '/' ? '/' + section : pathname.startsWith('/forum/') ? '/forum' : pathname;
  const items = user ? accountTools : inGarage ? tools : navigation;
  const loginState = inGarage ? { from: pathname + search } : undefined;

  return (
    <header ref={header} className={'site-head' + (user || inGarage ? ' tool-nav' : '')}
      onClick={e => { if (e.target.closest('a')) setOpen(false); }}>
      <div className="wrap head-inner">
        <Brand />
        <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="site-menu"
          aria-label={open ? 'Close menu' : 'Open menu'} ref={button} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <nav id="site-menu" className={open ? 'is-open' : ''} aria-label="Main">
          {items.map(([to, label]) => (
            <Link key={to} to={to} aria-current={active === to ? 'page' : undefined}>{label}</Link>
          ))}
          {user ? <button className="menu-extra" onClick={signOut}>Log out</button> :
            !inGarage && <Link className="menu-extra" to="/login">Log in</Link>}
        </nav>
        <div className="head-actions">
          {user ? (
            <>
              <Link to="/profile" className="avatar-link" aria-label="Your profile">
                {user.name?.trim().split(/\s+/).slice(0, 2).map(n => n[0]).join('').toUpperCase()}
              </Link>
              <button className="desktop-action" onClick={signOut} aria-label="Log out" title="Log out"><LogOut size={19} /></button>
            </>
          ) : inGarage ? (
            <Link to="/login" state={loginState} className="action accent small">Log in</Link>
          ) : (
            <>
              <Link to="/login" className="desktop-action">Log in</Link>
              <Link to="/register" className="action accent small">Sign up <ArrowUpRight size={17} /></Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
