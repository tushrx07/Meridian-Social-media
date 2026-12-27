import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { BrandMark, Button, Input, Modal } from './ui';

export default function AuthModal() {
  const { authModal, openAuthModal, closeAuthModal, login, register, forgotPassword } = useAuth();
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

  useEffect(() => {
    if (authModal) {
      setMode(authModal);
      setError('');
      setNotice('');
    }
  }, [authModal]);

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
      setError(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Something went wrong. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(email) {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await login(email, 'password123');
    } catch (err) {
      setError(
        err.response?.data?.error?.message || err.response?.data?.message || 'Sign in failed.'
      );
    } finally {
      setLoading(false);
    }
  }

  const title =
    mode === 'register'
      ? 'Create your Meridian account'
      : mode === 'forgot'
        ? 'Reset your password'
        : 'Sign in to Meridian';

  return (
    <Modal open={Boolean(authModal)} onClose={closeAuthModal} title={title} size="sm">
      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col items-center text-center gap-1.5">
          <BrandMark />
          <p className="text-[13px] text-[var(--color-text-secondary)]">
            {mode === 'register'
              ? 'Join to share posts, stories, and live messages.'
              : mode === 'forgot'
                ? 'Enter your email address and we will send you a password reset link.'
                : 'Sign in to like, comment, post, and message in real time.'}
          </p>
        </div>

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
          {mode === 'login' && (
            <Input
              required
              id="modal-auth-identifier"
              label="Email or username"
              value={form.identifier}
              onChange={(e) => setForm({ ...form, identifier: e.target.value })}
              placeholder="you@example.com"
              autoComplete="username"
            />
          )}

          {mode === 'register' && (
            <>
              <Input
                required
                id="modal-auth-email"
                type="email"
                label="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                autoComplete="email"
              />
              <Input
                required
                id="modal-auth-name"
                label="Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your name"
                autoComplete="name"
              />
              <Input
                required
                id="modal-auth-username"
                label="Username"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="username"
                autoComplete="username"
              />
            </>
          )}

          {mode === 'forgot' && (
            <Input
              required
              id="modal-auth-forgot-email"
              type="email"
              label="Account email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              autoComplete="email"
            />
          )}

          {mode !== 'forgot' && (
            <Input
              required
              id="modal-auth-password"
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

          <Button type="submit" disabled={loading} className="w-full">
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Log in'
                : mode === 'register'
                  ? 'Sign up'
                  : 'Send reset link'}
          </Button>
        </form>

        {mode !== 'forgot' && (
          <>
            <div className="flex items-center gap-3">
              <span className="flex-1 h-px bg-[var(--color-border)]" />
              <span className="text-[12px] text-[var(--color-text-secondary)]">or demo login</span>
              <span className="flex-1 h-px bg-[var(--color-border)]" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={loading}
                onClick={() => quickLogin('tushar@meridian.org')}
              >
                @tushar
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={loading}
                onClick={() => quickLogin('aarav@meridian.org')}
              >
                @aarav.mehta
              </Button>
            </div>
          </>
        )}

        <div className="pt-2 border-t border-[var(--color-border)] text-center text-[13px] text-[var(--color-text-secondary)]">
          {mode === 'login' ? (
            <>
              New to Meridian?{' '}
              <button
                type="button"
                onClick={() => openAuthModal('register')}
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
                onClick={() => openAuthModal('login')}
                className="font-semibold text-[var(--color-accent)] hover:underline"
              >
                Log in
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
