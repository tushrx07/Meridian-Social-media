import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import StoriesBar from '../components/StoriesBar';
import PostCard from '../components/PostCard';
import PostLightbox from '../components/PostLightbox';
import { EmptyState, ErrorState, FeedSkeleton, Tabs } from '../components/ui';

const FEED_TABS = [
  { id: 'all', label: 'For you' },
  { id: 'following', label: 'Following' },
];

export default function FeedPage() {
  const { user, refreshUser, openAuthModal, requireAuthAction } = useAuth();
  const { onlineIds } = useSocket();
  const { showToast } = useToast();

  const [tab, setTab] = useState('all');
  const [posts, setPosts] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [selectedPost, setSelectedPost] = useState(null);
  const [focusedIndex, setFocusedIndex] = useState(-1);

  const sentinelRef = useRef(null);
  const postsRef = useRef(posts);
  postsRef.current = posts;
  const focusedRef = useRef(focusedIndex);
  focusedRef.current = focusedIndex;

  const fetchFeed = useCallback(async (filter, cursor = null) => {
    const isInitial = !cursor;
    if (isInitial) {
      setLoading(true);
      setError('');
    } else {
      setLoadingMore(true);
    }

    try {
      const params = new URLSearchParams({ filter, limit: '12' });
      if (cursor) params.set('cursor', cursor);
      const { data } = await api.get(`/posts?${params.toString()}`);
      const incoming = data.posts || [];
      if (isInitial) {
        setPosts(incoming);
        setFocusedIndex(-1);
      } else {
        setPosts((prev) => {
          const seen = new Set(prev.map((p) => p._id));
          return [...prev, ...incoming.filter((p) => !seen.has(p._id))];
        });
      }
      setSavedIds(data.savedIds || []);
      setNextCursor(data.nextCursor || null);
      setHasMore(Boolean(data.hasMore));
    } catch (err) {
      if (isInitial) {
        setError(err.response?.data?.error?.message || "Couldn't load your feed.");
      } else {
        showToast("Couldn't load more posts.", 'error');
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchFeed(tab);
  }, [tab, fetchFeed]);

  useEffect(() => {
    api
      .get('/users/suggested')
      .then((res) => setSuggested(res.data.users || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    function onPostCreated(e) {
      if (!e.detail) return;
      setPosts((prev) => {
        if (prev.some((p) => p._id === e.detail._id)) return prev;
        return [e.detail, ...prev];
      });
    }
    window.addEventListener('meridian:post-created', onPostCreated);
    return () => window.removeEventListener('meridian:post-created', onPostCreated);
  }, []);

  // Infinite scroll sentinel
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loadingMore || loading) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && nextCursor) {
          fetchFeed(tab, nextCursor);
        }
      },
      { rootMargin: '400px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading, nextCursor, tab, fetchFeed]);

  // Keyboard shortcuts: j/k move focus, l like focused, c comment focused, / focus search
  useEffect(() => {
    function onKeyDown(e) {
      const target = e.target;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey || selectedPost) return;

      const list = postsRef.current;
      if (e.key === '/') {
        const searchInput = document.querySelector('input[type="search"], input[placeholder*="Search"]');
        if (searchInput) {
          e.preventDefault();
          searchInput.focus();
        }
        return;
      }

      if (list.length === 0) return;

      if (e.key === 'j') {
        e.preventDefault();
        const next = Math.min(list.length - 1, focusedRef.current + 1);
        setFocusedIndex(next);
        document
          .querySelector(`[data-post-id="${list[next]._id}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (e.key === 'k') {
        e.preventDefault();
        const prev = Math.max(0, focusedRef.current <= 0 ? 0 : focusedRef.current - 1);
        setFocusedIndex(prev);
        document
          .querySelector(`[data-post-id="${list[prev]._id}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (e.key === 'l' && focusedRef.current >= 0) {
        const post = list[focusedRef.current];
        if (!post) return;
        e.preventDefault();
        if (!requireAuthAction()) return;
        api
          .post(`/posts/${post._id}/react`, { type: 'like' })
          .then(({ data }) => {
            setPosts((prev) => prev.map((p) => (p._id === data.post._id ? data.post : p)));
          })
          .catch(() => showToast("Couldn't update like.", 'error'));
      } else if (e.key === 'c' && focusedRef.current >= 0) {
        const post = list[focusedRef.current];
        if (!post) return;
        e.preventDefault();
        const input = document.querySelector(
          `[data-post-id="${post._id}"] input[aria-label="Add a comment"]`
        );
        input?.focus();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPost, showToast, requireAuthAction]);

  async function handleToggleSave(postId) {
    if (!requireAuthAction()) return;
    const alreadySaved = savedIds.includes(postId);
    const prevSaved = savedIds;
    setSavedIds(alreadySaved ? savedIds.filter((id) => id !== postId) : [...savedIds, postId]);
    showToast(alreadySaved ? 'Removed from saved' : 'Saved post');

    try {
      const { data } = await api.post(`/posts/${postId}/save`);
      setSavedIds(data.savedIds || []);
    } catch {
      setSavedIds(prevSaved);
      showToast("Couldn't update saved posts.", 'error');
    }
  }

  async function handleFollow(id) {
    if (!requireAuthAction()) return;
    const prevSuggested = suggested;
    const person = suggested.find((u) => u._id === id);
    setSuggested((prev) => prev.filter((u) => u._id !== id));
    showToast(`Follow request sent to ${person?.username || 'user'}`);

    try {
      await api.post(`/users/${id}/connect`);
      await refreshUser();
    } catch {
      setSuggested(prevSuggested);
      showToast("Couldn't send follow request.", 'error');
    }
  }

  return (
    <div className="max-w-[935px] mx-auto px-4 py-6 flex justify-center gap-14">
      <div className="w-full max-w-[470px]">
        <StoriesBar />

        <div className="mb-4">
          <Tabs
            tabs={FEED_TABS}
            activeId={tab}
            onChange={setTab}
            ariaLabel="Feed filter"
          />
        </div>

        {loading ? (
          <FeedSkeleton />
        ) : error ? (
          <ErrorState
            title="Feed unavailable"
            description={error}
            onRetry={() => fetchFeed(tab)}
          />
        ) : posts.length === 0 ? (
          <EmptyState
            title={tab === 'following' ? 'No posts from people you follow' : 'No posts yet'}
            description={
              tab === 'following'
                ? 'Follow a few accounts to see their latest posts here.'
                : 'Share a photo, video, or note using Create in the navigation.'
            }
          />
        ) : (
          <>
            {posts.map((post, idx) => (
              <PostCard
                key={post._id}
                post={post}
                focused={idx === focusedIndex}
                isSaved={savedIds.includes(post._id)}
                onUpdated={(updated) =>
                  setPosts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)))
                }
                onDeleted={(id) => setPosts((prev) => prev.filter((p) => p._id !== id))}
                onToggleSave={handleToggleSave}
                onOpenDetail={setSelectedPost}
              />
            ))}

            <div ref={sentinelRef} className="h-8 flex items-center justify-center">
              {loadingMore && (
                <span className="text-[13px] text-[var(--color-text-secondary)]">Loading more</span>
              )}
              {!hasMore && posts.length > 0 && (
                <span className="text-[12px] text-[var(--color-text-secondary)]">
                  You&apos;re caught up
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* Right sidebar */}
      <aside className="hidden lg:block w-[300px] shrink-0 pt-2">
        <div className="sticky top-8">
          <div className="flex items-center justify-between mb-6">
            {user ? (
              <>
                <Link to={`/profile/${user.username}`} className="flex items-center gap-3 min-w-0">
                  <Avatar user={user} size="md" online />
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-[var(--color-text)] truncate">
                      {user.username}
                    </div>
                    <div className="text-[12px] text-[var(--color-text-secondary)] truncate">
                      {user.name}
                    </div>
                  </div>
                </Link>
                <Link
                  to={`/profile/${user.username}`}
                  className="text-[12px] font-semibold text-[var(--color-accent)] hover:text-[var(--color-accent-hover)]"
                >
                  Profile
                </Link>
              </>
            ) : (
              <div className="w-full p-3.5 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] space-y-2.5">
                <div className="text-[14px] font-semibold text-[var(--color-text)]">
                  Explore Meridian
                </div>
                <p className="text-[12px] text-[var(--color-text-secondary)] leading-relaxed">
                  You&apos;re browsing as a guest. Sign in to post, like, comment, and chat live.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="flex-1 py-1.5 px-3 rounded-[8px] bg-[var(--color-accent)] text-white text-[12px] font-semibold"
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="flex-1 py-1.5 px-3 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-[12px] font-semibold"
                  >
                    Sign up
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between mb-3">
            <span className="text-[13px] font-semibold text-[var(--color-text-secondary)]">
              Suggested for you
            </span>
            <Link
              to="/explore"
              className="text-[12px] font-semibold text-[var(--color-text)] hover:opacity-70"
            >
              See all
            </Link>
          </div>

          <div className="space-y-3">
            {suggested.length === 0 ? (
              <p className="text-[12px] text-[var(--color-text-secondary)]">
                No suggestions right now.
              </p>
            ) : (
              suggested.slice(0, 5).map((person) => (
                <div key={person._id} className="flex items-center justify-between gap-2">
                  <Link
                    to={`/profile/${person.username}`}
                    className="flex items-center gap-2.5 min-w-0"
                  >
                    <Avatar user={person} size="sm" online={onlineIds.includes(person._id)} />
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[var(--color-text)] truncate">
                        {person.username}
                      </div>
                      <div className="text-[12px] text-[var(--color-text-secondary)] truncate">
                        {person.name}
                      </div>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleFollow(person._id)}
                    className="text-[12px] font-semibold text-[var(--color-accent)] hover:text-[var(--color-accent-hover)] shrink-0"
                  >
                    Follow
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="mt-8 text-[11px] text-[var(--color-text-secondary)] leading-relaxed">
            Shortcuts: j/k move · l like · c comment
            <br />© 2026 Meridian
          </div>
        </div>
      </aside>

      <PostLightbox
        post={selectedPost}
        isSaved={selectedPost ? savedIds.includes(selectedPost._id) : false}
        onToggleSave={handleToggleSave}
        onClose={() => setSelectedPost(null)}
        onUpdated={(updated) => {
          setSelectedPost(updated);
          setPosts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
        }}
      />
    </div>
  );
}
