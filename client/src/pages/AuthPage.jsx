import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    identifier: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.ig-auth-card',
        { y: 16, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.5,
          stagger: 0.08,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        }
      );
    }, rootRef);
    return () => ctx.revert();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(form.identifier, form.password);
      } else {
        await register({
          name: form.name,
          username: form.username,
          email: form.email,
          password: form.password,
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(email) {
    setError('');
    setLoading(true);
    try {
      await login(email, 'password123');
    } catch (err) {
      setError(err.response?.data?.message || 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      ref={rootRef}
      className="min-h-screen bg-[#FAFAFA] dark:bg-black flex items-center justify-center px-4 py-10"
    >
      <div className="w-full max-w-[350px] space-y-3">
        <div className="ig-auth-card bg-white dark:bg-black border border-ig-border dark:border-ig-darkBorder px-10 py-9 text-center">
          <h1 className="font-logo text-[48px] leading-none text-[#262626] dark:text-white mb-6 select-none">
            Meridian
          </h1>

          {mode === 'register' && (
            <p className="text-sm font-semibold text-ig-muted dark:text-ig-darkMuted mb-5">
              Sign up to see photos and live messages from your friends.
            </p>
          )}

          {error && (
            <div className="mb-4 text-xs text-ig-red bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded p-2.5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-2">
            {mode === 'login' ? (
              <input
                required
                value={form.identifier}
                onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                placeholder="Username or email"
                className="w-full px-2.5 py-2.5 text-xs rounded-[3px] bg-[#FAFAFA] dark:bg-[#121212] border border-ig-border dark:border-ig-darkBorder focus:outline-none focus:border-ig-muted"
              />
            ) : (
              <>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="Email"
                  className="w-full px-2.5 py-2.5 text-xs rounded-[3px] bg-[#FAFAFA] dark:bg-[#121212] border border-ig-border dark:border-ig-darkBorder focus:outline-none focus:border-ig-muted"
                />
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Full Name"
                  className="w-full px-2.5 py-2.5 text-xs rounded-[3px] bg-[#FAFAFA] dark:bg-[#121212] border border-ig-border dark:border-ig-darkBorder focus:outline-none focus:border-ig-muted"
                />
                <input
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="Username"
                  className="w-full px-2.5 py-2.5 text-xs rounded-[3px] bg-[#FAFAFA] dark:bg-[#121212] border border-ig-border dark:border-ig-darkBorder focus:outline-none focus:border-ig-muted"
                />
              </>
            )}

            <input
              required
              type="password"
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Password"
              className="w-full px-2.5 py-2.5 text-xs rounded-[3px] bg-[#FAFAFA] dark:bg-[#121212] border border-ig-border dark:border-ig-darkBorder focus:outline-none focus:border-ig-muted"
            />

            <button
              type="submit"
              disabled={loading}
              className="ig-btn-blue w-full py-2 mt-2 text-sm"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Sign up'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-4">
            <span className="flex-1 h-px bg-ig-border dark:bg-ig-darkBorder" />
            <span className="text-xs font-semibold text-ig-muted">OR</span>
            <span className="flex-1 h-px bg-ig-border dark:bg-ig-darkBorder" />
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => quickLogin('tushar@meridian.org')}
              className="w-full text-sm font-semibold text-[#385185] dark:text-ig-blue hover:opacity-80"
            >
              Continue as @tushar
            </button>
            <button
              type="button"
              onClick={() => quickLogin('aarav@meridian.org')}
              className="w-full text-xs text-ig-muted hover:underline"
            >
              Or test live DM as @aarav.mehta
            </button>
          </div>
        </div>

        <div className="ig-auth-card bg-white dark:bg-black border border-ig-border dark:border-ig-darkBorder py-5 text-center text-sm">
          {mode === 'login' ? (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className="font-semibold text-ig-blue"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="font-semibold text-ig-blue"
              >
                Log in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
