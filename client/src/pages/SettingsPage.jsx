import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Settings as SettingsIcon,
  Monitor,
  Sun,
  Moon,
  Lock,
  Shield,
  Ban,
  VolumeX,
  LogOut,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { Button, Input, Switch } from '../components/ui';

export default function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const { preference, setPreference } = useTheme();
  const { showToast } = useToast();

  const [isPrivate, setIsPrivate] = useState(Boolean(user?.isPrivate));
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [mutedUsers, setMutedUsers] = useState([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const { data } = await api.get('/settings');
      setIsPrivate(Boolean(data.isPrivate));
      setBlockedUsers(data.blockedUsers || []);
      setMutedUsers(data.mutedUsers || []);
    } catch {
      // ignore initial load error
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleTogglePrivate(nextVal) {
    setIsPrivate(nextVal);
    try {
      const form = new FormData();
      form.append('isPrivate', String(nextVal));
      await api.put('/users/profile', form);
      await refreshUser();
      showToast(nextVal ? 'Account set to private' : 'Account set to public');
    } catch {
      setIsPrivate(!nextVal);
      showToast("Couldn't update privacy setting.", 'error');
    }
  }

  async function handlePasswordChange(e) {
    e.preventDefault();
    if (!currentPassword || !newPassword) return;
    setSavingPassword(true);
    try {
      await api.post('/settings/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Password updated');
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Couldn't update password.", 'error');
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleUnblock(id) {
    try {
      await api.post(`/settings/block/${id}`);
      setBlockedUsers((prev) => prev.filter((u) => u._id !== id));
      showToast('User unblocked');
    } catch {
      showToast("Couldn't unblock user.", 'error');
    }
  }

  async function handleUnmute(id) {
    try {
      await api.post(`/settings/mute/${id}`);
      setMutedUsers((prev) => prev.filter((u) => u._id !== id));
      showToast('User unmuted');
    } catch {
      showToast("Couldn't unmute user.", 'error');
    }
  }

  return (
    <div className="max-w-[680px] mx-auto px-4 py-8 space-y-8">
      <header className="flex items-center gap-2.5 pb-4 border-b border-[var(--color-border)]">
        <SettingsIcon className="w-5 h-5" strokeWidth={1.75} />
        <h1 className="text-[20px] font-semibold">Settings</h1>
      </header>

      {/* Appearance */}
      <section className="space-y-3 pb-6 border-b border-[var(--color-border)]">
        <h2 className="text-[15px] font-semibold">Appearance</h2>
        <p className="text-[13px] text-[var(--color-text-secondary)]">
          Follow your device theme or pick light or dark mode.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={preference === 'system' ? 'primary' : 'secondary'}
            onClick={() => setPreference('system')}
          >
            <Monitor className="w-4 h-4" /> System
          </Button>
          <Button
            variant={preference === 'light' ? 'primary' : 'secondary'}
            onClick={() => setPreference('light')}
          >
            <Sun className="w-4 h-4" /> Light
          </Button>
          <Button
            variant={preference === 'dark' ? 'primary' : 'secondary'}
            onClick={() => setPreference('dark')}
          >
            <Moon className="w-4 h-4" /> Dark
          </Button>
        </div>
      </section>

      {/* Privacy */}
      <section className="space-y-3 pb-6 border-b border-[var(--color-border)]">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-[var(--color-text-secondary)]" />
          <h2 className="text-[15px] font-semibold">Privacy</h2>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-[14px] font-medium">Private account</div>
            <div className="text-[12px] text-[var(--color-text-secondary)]">
              Only approved connections can see your posts and connections list.
            </div>
          </div>
          <Switch checked={isPrivate} onChange={handleTogglePrivate} label="Private account" />
        </div>
      </section>

      {/* Security / Password */}
      <section className="space-y-3 pb-6 border-b border-[var(--color-border)]">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[var(--color-text-secondary)]" />
          <h2 className="text-[15px] font-semibold">Password</h2>
        </div>
        <form onSubmit={handlePasswordChange} className="space-y-3 max-w-sm">
          <Input
            type="password"
            label="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <Input
            type="password"
            label="New password"
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Button type="submit" disabled={savingPassword}>
            {savingPassword ? 'Updating...' : 'Update password'}
          </Button>
        </form>
      </section>

      {/* Blocked & Muted */}
      <section className="space-y-4 pb-6 border-b border-[var(--color-border)]">
        <div className="flex items-center gap-2">
          <Ban className="w-4 h-4 text-[var(--color-text-secondary)]" />
          <h2 className="text-[15px] font-semibold">Blocked accounts</h2>
        </div>
        {blockedUsers.length === 0 ? (
          <p className="text-[13px] text-[var(--color-text-secondary)]">No blocked accounts.</p>
        ) : (
          <div className="divide-y divide-[var(--color-border)]">
            {blockedUsers.map((u) => (
              <div key={u._id} className="py-2 flex items-center justify-between gap-3">
                <Link to={`/profile/${u.username}`} className="flex items-center gap-2.5 min-w-0">
                  <Avatar user={u} size="sm" />
                  <span className="text-[14px] font-medium truncate">{u.username}</span>
                </Link>
                <Button variant="secondary" size="sm" onClick={() => handleUnblock(u._id)}>
                  Unblock
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2 pt-2">
          <VolumeX className="w-4 h-4 text-[var(--color-text-secondary)]" />
          <h2 className="text-[15px] font-semibold">Muted accounts</h2>
        </div>
        {mutedUsers.length === 0 ? (
          <p className="text-[13px] text-[var(--color-text-secondary)]">No muted accounts.</p>
        ) : (
          <div className="divide-y divide-[var(--color-border)]">
            {mutedUsers.map((u) => (
              <div key={u._id} className="py-2 flex items-center justify-between gap-3">
                <Link to={`/profile/${u.username}`} className="flex items-center gap-2.5 min-w-0">
                  <Avatar user={u} size="sm" />
                  <span className="text-[14px] font-medium truncate">{u.username}</span>
                </Link>
                <Button variant="secondary" size="sm" onClick={() => handleUnmute(u._id)}>
                  Unmute
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Session */}
      <section className="space-y-3">
        <h2 className="text-[15px] font-semibold">Session</h2>
        <Button variant="danger" onClick={logout}>
          <LogOut className="w-4 h-4" /> Log out
        </Button>
      </section>
    </div>
  );
}
