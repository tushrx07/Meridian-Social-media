import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { BrandMark, Button, Input } from '../components/ui';

export default function AuthPage() {
  const { login, register, forgotPassword } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    identifier: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(form.identifier, form.password);
      } else if (mode === 'register') {
        await register({
          name: form.name,
          username: form.username,
          email: form.email,
          password: form.password,
        });
      } else if (mode === 'forgot') {
        const res = await forgotPassword(form.email);
        setNotice(res.message || 'If an account exists for that email, a reset link has been sent.');
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || err.response?.data?.message || 'Sign in failed.');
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
      setError(err.response?.data?.error?.message || err.response?.data?.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-subtle)] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[360px] space-y-3">
        <div className="bg-[var(--color-bg)] border border-[var(--color-border)] rounded-[12px] px-8 py-9 space-y-6">
          <div className="flex justify-center">
            <BrandMark />
          </div>

          {mode === 'register' && (
            <p className="text-[14px] text-center text-[var(--color-text-secondary)]">
              Create an account to share photos and message friends.
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="text-[13px] text-[var(--color-danger)] bg-[var(--color-bg-subtle)] border border-[var(--color-danger)]/40 rounded-[8px] px-3 py-2"
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="text-[13px] text-[var(--color-text)] bg-[var(--color-bg-subtle)] border border-[var(--color-border)] rounded-[8px] px-3 py-2"
            >
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'login' ? (
              <Input
                required
                id="auth-identifier"
                label="Email or username"
                value={form.identifier}
                onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                placeholder="you@example.com"
                autoComplete="username"
              />
            ) : mode === 'forgot' ? (
              <Input
                required
                id="auth-forgot-email"
                type="email"
                label="Account email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                autoComplete="email"
              />
            ) : (
              <>
                <Input
                  required
                  id="auth-email"
                  type="email"
                  label="Email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
                <Input
                  required
                  id="auth-name"
                  label="Name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Your name"
                  autoComplete="name"
                />
                <Input
                  required
                  id="auth-username"
                  label="Username"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="username"
                  autoComplete="username"
                />
              </>
            )}

            {mode !== 'forgot' && (
              <Input
                required
                id="auth-password"
                type="password"
                label="Password"
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="At least 6 characters"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            )}

            {mode === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError('');
                    setNotice('');
                  }}
                  className="text-[12px] text-[var(--color-accent)] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            <Button type="submit" disabled={loading} className="w-full mt-1">
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Log in'
                  : mode === 'register'
                    ? 'Sign up'
                    : 'Send reset link'}
            </Button>
          </form>

          <div className="flex items-center gap-3">
            <span className="flex-1 h-px bg-[var(--color-border)]" />
            <span className="text-[12px] text-[var(--color-text-secondary)]">or</span>
            <span className="flex-1 h-px bg-[var(--color-border)]" />
          </div>

          <div className="space-y-2">
            <Button
              variant="secondary"
              className="w-full"
              disabled={loading}
              onClick={() => quickLogin('tushar@meridian.org')}
            >
              Continue as @tushar
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-[var(--color-text-secondary)]"
              disabled={loading}
              onClick={() => quickLogin('aarav@meridian.org')}
            >
              Switch to @aarav.mehta
            </Button>
          </div>
        </div>

        <div className="bg-[var(--color-bg)] border border-[var(--color-border)] rounded-[12px] py-4 text-center text-[14px]">
          {mode === 'login' ? (
            <>
              New to Meridian?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className="font-semibold text-[var(--color-accent)] hover:underline"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="font-semibold text-[var(--color-accent)] hover:underline"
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
