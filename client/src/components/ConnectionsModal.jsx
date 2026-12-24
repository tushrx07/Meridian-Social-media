import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import { Button, EmptyState, Input, Modal, VerifiedBadge } from './ui';

export default function ConnectionsModal({ username, open, onClose, isSelf = false, onChanged }) {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const [query, setQuery] = useState('');
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!open || !username) return;
    let cancelled = false;
    setLoading(true);
    const params = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    api
      .get(`/users/${encodeURIComponent(username)}/connections${params}`)
      .then(({ data }) => {
        if (!cancelled) setConnections(data.connections || []);
      })
      .catch(() => {
        if (!cancelled) showToast("Couldn't load connections.", 'error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, username, query, showToast]);

  async function handleAction(person, action) {
    setBusyId(person._id);
    try {
      if (action === 'connect') {
        await api.post(`/users/${person._id}/connect`);
        setConnections((prev) =>
          prev.map((c) => (c._id === person._id ? { ...c, relation: 'outgoing' } : c))
        );
      } else if (action === 'accept') {
        await api.post(`/users/${person._id}/accept`);
        setConnections((prev) =>
          prev.map((c) => (c._id === person._id ? { ...c, relation: 'connected' } : c))
        );
      } else if (action === 'cancel') {
        await api.post(`/users/${person._id}/decline`);
        setConnections((prev) =>
          prev.map((c) => (c._id === person._id ? { ...c, relation: 'none' } : c))
        );
      } else if (action === 'disconnect') {
        await api.delete(`/users/${person._id}/disconnect`);
        if (isSelf) {
          setConnections((prev) => prev.filter((c) => c._id !== person._id));
        } else {
          setConnections((prev) =>
            prev.map((c) => (c._id === person._id ? { ...c, relation: 'none' } : c))
          );
        }
      }
      await refreshUser();
      onChanged?.();
    } catch {
      showToast("Couldn't update connection.", 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Connections" size="sm">
      <div className="space-y-3">
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search connections"
          aria-label="Search connections"
        />

        <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--color-border)] -mx-1 px-1">
          {loading ? (
            <div className="space-y-3 py-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[var(--color-bg-subtle)] animate-pulse" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-28 rounded bg-[var(--color-bg-subtle)] animate-pulse" />
                    <div className="h-2.5 w-40 rounded bg-[var(--color-bg-subtle)] animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : connections.length === 0 ? (
            <EmptyState
              title="No connections found"
              description={query ? 'Try a different name or username.' : 'Connections will appear here.'}
            />
          ) : (
            connections.map((person) => (
              <div key={person._id} className="py-2.5 flex items-center justify-between gap-3">
                <Link
                  to={`/profile/${person.username}`}
                  onClick={onClose}
                  className="flex items-center gap-2.5 min-w-0"
                >
                  <Avatar user={person} size="sm" online={person.isOnline} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[14px] font-semibold text-[var(--color-text)] truncate">
                      <span className="truncate">{person.username}</span>
                      {person.verified && <VerifiedBadge size={13} />}
                    </div>
                    <div className="text-[12px] text-[var(--color-text-secondary)] truncate">
                      {person.name}
                    </div>
                  </div>
                </Link>

                {person.relation !== 'self' && (
                  <div className="shrink-0">
                    {isSelf ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === person._id}
                        onClick={() => handleAction(person, 'disconnect')}
                      >
                        Remove
                      </Button>
                    ) : person.relation === 'connected' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === person._id}
                        onClick={() => handleAction(person, 'disconnect')}
                      >
                        Connected
                      </Button>
                    ) : person.relation === 'outgoing' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === person._id}
                        onClick={() => handleAction(person, 'cancel')}
                      >
                        Requested
                      </Button>
                    ) : person.relation === 'incoming' ? (
                      <Button
                        size="sm"
                        disabled={busyId === person._id}
                        onClick={() => handleAction(person, 'accept')}
                      >
                        Confirm
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        disabled={busyId === person._id}
                        onClick={() => handleAction(person, 'connect')}
                      >
                        Connect
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
