import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BrandMark, Button, Input } from '../components/ui';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { resetPassword, openAuthModal } = useAuth();

  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!token) {
      setError('Missing reset token. Please request a new password reset link.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Reset link is invalid or has expired.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-subtle)] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[380px] bg-[var(--color-bg)] border border-[var(--color-border)] rounded-[12px] px-7 py-8 space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <BrandMark />
          <h1 className="text-[18px] font-semibold">Set a new password</h1>
        </div>

        {error && (
          <div
            role="alert"
            className="text-[13px] text-[var(--color-danger)] bg-[var(--color-bg-subtle)] border border-[var(--color-danger)]/40 rounded-[8px] px-3 py-2"
          >
            {error}
          </div>
        )}

        {done ? (
          <div className="space-y-4 text-center">
            <p className="text-[14px] text-[var(--color-text-secondary)]">
              Your password has been updated. You can now sign in with your new password.
            </p>
            <Button
              className="w-full"
              onClick={() => {
                navigate('/');
                openAuthModal('login');
              }}
            >
              Continue to Meridian
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input
              required
              id="reset-password"
              type="password"
              label="New password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              autoComplete="new-password"
            />
            <Input
              required
              id="reset-password-confirm"
              type="password"
              label="Confirm password"
              minLength={6}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Re-enter password"
              autoComplete="new-password"
            />
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? 'Updating...' : 'Update password'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
