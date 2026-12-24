import { useNavigate } from 'react-router-dom';
import { Clapperboard, Bell, Settings as SettingsIcon, Monitor, Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Button, EmptyState } from '../components/ui';

export function ReelsPage() {
  const navigate = useNavigate();
  return (
    <div className="max-w-[600px] mx-auto px-4 py-12">
      <EmptyState
        icon={Clapperboard}
        title="Reels are coming in Phase 6"
        description="Short vertical videos will appear here once the video feed is added."
        action={
          <Button variant="secondary" onClick={() => navigate('/')}>
            Back to Home
          </Button>
        }
      />
    </div>
  );
}

export function NotificationsPage() {
  const navigate = useNavigate();
  return (
    <div className="max-w-[600px] mx-auto px-4 py-8">
      <h1 className="text-[20px] font-semibold pb-4 border-b border-[var(--color-border)]">
        Notifications
      </h1>
      <EmptyState
        icon={Bell}
        title="No new notifications"
        description="Likes, comments, replies, and follow requests will appear here."
        action={
          <Button variant="secondary" onClick={() => navigate('/')}>
            Back to Home
          </Button>
        }
      />
    </div>
  );
}

export function SettingsPage() {
  const { preference, setPreference } = useTheme();
  return (
    <div className="max-w-[640px] mx-auto px-4 py-8 space-y-8">
      <header className="flex items-center gap-2.5 pb-4 border-b border-[var(--color-border)]">
        <SettingsIcon className="w-5 h-5" strokeWidth={1.75} />
        <h1 className="text-[20px] font-semibold">Settings</h1>
      </header>

      <section className="space-y-3">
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
    </div>
  );
}
