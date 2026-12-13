import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, ShieldCheck, Sparkles, Ticket } from 'lucide-react';
import { ApiError } from '../api/client';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface AuthPageProps {
  mode: 'login' | 'register';
}

export function AuthPage({ mode }: AuthPageProps) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [showAdminField, setShowAdminField] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isRegister && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters)');
      return;
    }
    if (!email.trim()) {
      setError('Please enter a valid email address');
      return;
    }
    if (isRegister && password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setSubmitting(true);
    try {
      const user = isRegister
        ? await register({
            name: name.trim(),
            email: email.trim(),
            password,
            adminCode: showAdminField ? adminCode.trim() : undefined,
          })
        : await login({ email: email.trim(), password });

      showToast(`Welcome${isRegister ? '' : ' back'}, ${user.name}!`, 'success');
      navigate('/');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Authentication failed. Please try again.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      {/* Left Split-Screen Hero */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-navy-950 px-8 py-10 text-white lg:col-span-6 lg:px-14 lg:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-600/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-amber-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/3 top-1/3 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl"
        />

        <div className="relative z-10">
          <BrandLogo />
        </div>

        <div className="relative z-10 my-12 max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 text-xs font-semibold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            Live Concerts · Tech Summits · Sports · Theatre
          </span>

          <h1 className="mt-5 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Front-row access to unforgettable{' '}
            <span className="bg-gradient-to-r from-indigo-400 via-violet-300 to-amber-300 bg-clip-text text-transparent">
              live moments.
            </span>
          </h1>

          <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
            Discover curated events, lock in seats instantaneously with atomic
            inventory protection, and manage your passes from one sleek hub.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <Ticket className="h-5 w-5 text-amber-400" />
              <p className="mt-2 font-display text-sm font-bold">
                Zero-Oversell Locking
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Real-time atomic seat reservations guarantee your tickets every time.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <ShieldCheck className="h-5 w-5 text-indigo-400" />
              <p className="mt-2 font-display text-sm font-bold">
                Flexible Cancellations
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Cancel confirmed bookings any time before doors open and release seats instantly.
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          © {new Date().getFullYear()} PulsePass Ticketing Platform. Built for live experiences.
        </p>
      </section>

      {/* Right Form Panel */}
      <main className="flex items-center justify-center bg-slate-50 px-6 py-12 lg:col-span-6 lg:px-14">
        <div className="w-full max-w-md">
          <div className="surface-card p-8">
            <div className="flex rounded-xl bg-slate-100 p-1">
              <Link
                to="/login"
                className={`flex-1 rounded-lg py-2 text-center text-sm font-semibold transition ${
                  !isRegister
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className={`flex-1 rounded-lg py-2 text-center text-sm font-semibold transition ${
                  isRegister
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Create Account
              </Link>
            </div>

            <div className="mt-6">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {isRegister ? 'Create your PulsePass' : 'Welcome back'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {isRegister
                  ? 'Sign up in seconds to browse and book upcoming events.'
                  : 'Sign in with your account to view events and bookings.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {isRegister && (
                <div>
                  <label htmlFor="auth-name" className="input-label">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Alex Rivera"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-field"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="input-label">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="input-label">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder={isRegister ? 'Minimum 6 characters' : 'Enter your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field"
                />
              </div>

              {isRegister && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAdminField((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    {showAdminField
                      ? 'Hide organizer admin code'
                      : 'Have an admin signup code?'}
                  </button>

                  {showAdminField && (
                    <div className="mt-2.5">
                      <label htmlFor="auth-admin-code" className="input-label">
                        Admin Code (Optional)
                      </label>
                      <input
                        id="auth-admin-code"
                        type="text"
                        placeholder="Enter server admin signup code"
                        value={adminCode}
                        onChange={(e) => setAdminCode(e.target.value)}
                        className="input-field font-mono"
                      />
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-3"
              >
                {submitting
                  ? isRegister
                    ? 'Creating Account...'
                    : 'Signing In...'
                  : isRegister
                  ? 'Create Account'
                  : 'Sign In'}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
