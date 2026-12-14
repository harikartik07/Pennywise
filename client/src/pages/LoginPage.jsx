import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandMark from '../components/BrandMark';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const performLogin = async (targetEmail, targetPassword) => {
    setError('');
    setSubmitting(true);
    try {
      await login(targetEmail, targetPassword);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    performLogin(email.trim(), password);
  };

  return (
    <div className="min-h-screen bg-light-surface flex flex-col justify-center items-center p-gutter-md">
      <div className="w-full max-w-md flex flex-col gap-gutter-lg">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <BrandMark size="lg" />
            <span className="font-headline text-headline-lg text-light-on-surface">Pennywise</span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Sign in to manage your personal ledger and monthly budgets.
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <div>
            <h1 className="font-headline text-headline-md text-light-on-surface">Welcome back</h1>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Enter your credentials to access your dashboard.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-md bg-light-error-container text-light-on-error-container text-body-sm"
            >
              <span className="material-symbols-outlined text-lg shrink-0" aria-hidden="true">error</span>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Email address</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@pennywise.io"
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Password</span>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-light-on-surface-variant hover:text-light-on-surface"
                >
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 w-full px-4 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald focus-visible:ring-offset-2 transition-colors duration-state-change disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-light-outline-variant" />
            <span className="px-3 font-label text-label-md text-light-on-surface-variant">or</span>
            <div className="flex-grow border-t border-light-outline-variant" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => performLogin('alex@pennywise.io', 'pennywise123')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-emerald-tint border border-emerald-border text-light-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">bolt</span>
            <span>Sign in with Demo Account</span>
          </button>

          <p className="text-center font-body text-body-sm text-light-on-surface-variant">
            Don&apos;t have an account?{' '}
            <Link to="/signup" className="font-label text-light-primary hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
