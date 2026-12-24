import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { api, formatRelativeTime } from '../api/client';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { Button, EmptyState, ErrorState, IconButton, Tabs, VerifiedBadge } from '../components/ui';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
];

export default function NotificationsPage() {
  const { markAllNotificationsRead } = useSocket();
  const { showToast } = useToast();
  const [tab, setTab] = useState('all');
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async (filter = 'all') => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/notifications?filter=${filter}`);
      setItems(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      setError("Couldn't load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications(tab);
  }, [tab, loadNotifications]);

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead?.();
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
      showToast('All caught up');
    } catch {
      showToast("Couldn't mark notifications read.", 'error');
    }
  }

  async function handleMarkRead(id) {
    try {
      const { data } = await api.post(`/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore
    }
  }

  async function handleDelete(id) {
    const prev = items;
    setItems((list) => list.filter((n) => n._id !== id));
    try {
      const { data } = await api.delete(`/notifications/${id}`);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      setItems(prev);
      showToast("Couldn't delete notification.", 'error');
    }
  }

  return (
    <div className="max-w-[640px] mx-auto px-4 py-8 space-y-5">
      <header className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]">
        <div className="flex items-center gap-2">
          <h1 className="text-[20px] font-semibold">Notifications</h1>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[var(--color-accent)] text-white text-[11px] font-semibold">
              {unreadCount}
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
            <CheckCheck className="w-4 h-4" /> Mark all read
          </Button>
        )}
      </header>

      <Tabs tabs={TABS} activeId={tab} onChange={setTab} ariaLabel="Notification filter" />

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="flex items-center gap-3 py-2">
              <div className="w-10 h-10 rounded-full bg-[var(--color-bg-subtle)] animate-pulse" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-3/4 rounded bg-[var(--color-bg-subtle)] animate-pulse" />
                <div className="h-2.5 w-20 rounded bg-[var(--color-bg-subtle)] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Notifications unavailable"
          description={error}
          onRetry={() => loadNotifications(tab)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={tab === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="Likes, comments, replies, and connection requests appear here."
        />
      ) : (
        <div className="divide-y divide-[var(--color-border)]">
          {items.map((notif) => (
            <div
              key={notif._id}
              onClick={() => !notif.read && handleMarkRead(notif._id)}
              className={`py-3 flex items-center justify-between gap-3 px-2 -mx-2 rounded-[6px] transition-colors ${
                notif.read ? '' : 'bg-[var(--color-bg-subtle)]'
              }`}
            >
              <Link
                to={notif.actor?.username ? `/profile/${notif.actor.username}` : '/'}
                className="flex items-center gap-3 min-w-0 flex-1"
              >
                <Avatar user={notif.actor} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] text-[var(--color-text)] leading-snug">
                    {notif.actor?.username && (
                      <span className="font-semibold inline-flex items-center gap-1 mr-1">
                        {notif.actor.username}
                        {notif.actor.verified && <VerifiedBadge size={12} />}
                      </span>
                    )}
                    {notif.message}
                  </p>
                  <span className="text-[12px] text-[var(--color-text-secondary)]">
                    {formatRelativeTime(notif.createdAt)}
                  </span>
                </div>
              </Link>

              <div className="flex items-center gap-1 shrink-0">
                {!notif.read && (
                  <span
                    className="w-2 h-2 rounded-full bg-[var(--color-accent)] mr-1"
                    aria-label="Unread"
                  />
                )}
                <IconButton
                  label="Delete notification"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(notif._id);
                  }}
                >
                  <Trash2 className="w-4 h-4 text-[var(--color-text-secondary)]" />
                </IconButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
