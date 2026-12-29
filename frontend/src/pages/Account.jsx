import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { loginUser, registerUser } from '../store/authSlice';
import './account.css';

function PasswordField({ label, name, register }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <label htmlFor={name}>{label}</label>
      <input required id={name} name={name} type={visible ? 'text' : 'password'}
        minLength={register ? 8 : 1} autoComplete={register ? 'new-password' : 'current-password'} />
      <button type="button" className="password-eye" aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
        onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

export default function Account({ register = false }) {
  const { user, loading } = useSelector(state => state.auth);
  const { state } = useLocation();
  const dispatch = useDispatch();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const from = state?.from;
  const destination = typeof from === 'string' && /^\/(?![\\/])/.test(from) && !/^\/(register|login)/.test(from) ? from : '/dashboard';

  if (loading) return <p role="status" className="p-12 text-center">Loading your account…</p>;
  if (user) return <Navigate to={destination} replace />;

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    const email = fields.get('email').trim();
    const password = fields.get('password');
    const name = fields.get('name')?.trim();
    if (register && name.length < 2) return setError('Enter at least two characters for your name.');
    if (register && (!/[A-Z]/.test(password) || !/[0-9]/.test(password))) return setError('Include an uppercase letter and a number.');
    if (register && password !== fields.get('confirm')) return setError('The passwords do not match.');
    if (register && new TextEncoder().encode(password).length > 72) return setError('Use a shorter password, up to 72 bytes.');
    setSaving(true);
    setError('');
    try {
      await dispatch(register ? registerUser({ name, email, password }) : loginUser({ email, password })).unwrap();
    } catch (message) {
      setError(typeof message === 'string' ? message : 'Unable to continue. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="account">
      <div className="wrap">
        <form onSubmit={submit}>
          <p className="eyebrow">IntelliCar</p>
          <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
          <p>{register ? 'Set up your digital garage.' : 'Log in to open your digital garage.'}</p>
          <fieldset disabled={saving}>
            {register && <label>Full name<input name="name" autoComplete="name" minLength={2} maxLength={100} required /></label>}
            <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
            <PasswordField label="Password" name="password" register={register} />
            {register && <>
              <small>Use at least 8 characters, including an uppercase letter and a number.</small>
              <PasswordField label="Confirm password" name="confirm" register />
            </>}
            {error && <p className="text-red-300 text-sm" role="alert">{error}</p>}
            <button type="submit" className="action accent w-full">
              {saving ? 'Please wait…' : register ? 'Create account' : 'Log in'} <ArrowRight size={18} />
            </button>
          </fieldset>
          <Link to="/dashboard" className="action secondary-action w-full mb-4">Explore as guest <ArrowRight size={18} /></Link>
          <p className="text-center">{register ? 'Already have an account?' : 'New to IntelliCar?'}{' '}
            <Link to={register ? '/login' : '/register'} state={{ from: destination }}>
              {register ? 'Log in' : 'Create account'}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
