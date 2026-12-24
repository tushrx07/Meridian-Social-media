import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import StoriesBar from '../components/StoriesBar';
import PostCard from '../components/PostCard';

export default function FeedPage() {
  const { user, refreshUser } = useAuth();
  const { onlineIds } = useSocket();
  const { showToast } = useToast();
  const [posts, setPosts] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/posts?filter=all'), api.get('/users/suggested')])
      .then(([postRes, sugRes]) => {
        setPosts(postRes.data.posts || []);
        setSavedIds(postRes.data.savedIds || []);
        setSuggested(sugRes.data.users || []);
      })
      .finally(() => setLoading(false));

    function onPostCreated(e) {
      if (e.detail) setPosts((prev) => [e.detail, ...prev]);
    }
    window.addEventListener('meridian:post-created', onPostCreated);
    return () => window.removeEventListener('meridian:post-created', onPostCreated);
  }, []);

  async function handleToggleSave(postId) {
    // Optimistic bookmark toggle
    const alreadySaved = savedIds.includes(postId);
    const prevSaved = savedIds;
    setSavedIds(alreadySaved ? savedIds.filter((id) => id !== postId) : [...savedIds, postId]);
    showToast(alreadySaved ? 'Removed from saved' : 'Saved post');

    try {
      const { data } = await api.post(`/posts/${postId}/save`);
      setSavedIds(data.savedIds || []);
    } catch {
      setSavedIds(prevSaved);
      showToast('Could not update saved posts', 'error');
    }
  }

  async function handleFollow(id) {
    const prevSuggested = suggested;
    const person = suggested.find((u) => u._id === id);
    setSuggested((prev) => prev.filter((u) => u._id !== id));
    showToast(`Follow request sent to ${person?.username || 'user'}`);

    try {
      await api.post(`/users/${id}/connect`);
      await refreshUser();
    } catch {
      setSuggested(prevSuggested);
      showToast('Could not send follow request', 'error');
    }
  }

  return (
    <div className="max-w-[935px] mx-auto px-4 py-6 flex justify-center gap-16">
      {/* Center Stories + Feed Stream */}
      <div className="w-full max-w-[470px]">
        <StoriesBar />

        {loading ? (
          <div className="space-y-6">
            {[1, 2].map((n) => (
              <div key={n} className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full shimmer-bg" />
                  <div className="h-3 w-28 rounded shimmer-bg" />
                </div>
                <div className="h-[420px] rounded shimmer-bg" />
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="py-16 text-center text-sm text-ig-muted">
            No posts yet. Click <strong>Create</strong> in the sidebar to share your first post.
          </div>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              isSaved={savedIds.includes(post._id)}
              onUpdated={(updated) =>
                setPosts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)))
              }
              onDeleted={(id) => setPosts((prev) => prev.filter((p) => p._id !== id))}
              onToggleSave={handleToggleSave}
            />
          ))
        )}
      </div>

      {/* Right Instagram "Suggested for you" Sidebar */}
      <aside className="hidden lg:block w-[319px] shrink-0 pt-3">
        <div className="sticky top-8">
          <div className="flex items-center justify-between mb-6">
            <Link to={`/profile/${user?.username}`} className="flex items-center gap-3 min-w-0">
              <Avatar user={user} size="md" online />
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{user?.username}</div>
                <div className="text-xs text-ig-muted dark:text-ig-darkMuted truncate">
                  {user?.name}
                </div>
              </div>
            </Link>
            <Link
              to={`/profile/${user?.username}`}
              className="text-xs font-semibold text-ig-blue hover:text-ig-blueHover transition-colors"
            >
              Profile
            </Link>
          </div>

          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-ig-muted dark:text-ig-darkMuted">
              Suggested for you
            </span>
            <Link to="/network" className="text-xs font-semibold hover:opacity-60 transition-opacity">
              See All
            </Link>
          </div>

          <div className="space-y-3">
            {suggested.length === 0 ? (
              <p className="text-xs text-ig-muted">You&apos;re all caught up on suggestions.</p>
            ) : (
              suggested.slice(0, 5).map((person) => (
                <div key={person._id} className="flex items-center justify-between gap-2">
                  <Link
                    to={`/profile/${person.username}`}
                    className="flex items-center gap-3 min-w-0"
                  >
                    <Avatar user={person} size="sm" online={onlineIds.includes(person._id)} />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{person.username}</div>
                      <div className="text-xs text-ig-muted dark:text-ig-darkMuted truncate">
                        Suggested for you
                      </div>
                    </div>
                  </Link>
                  <button
                    onClick={() => handleFollow(person._id)}
                    className="text-xs font-semibold text-ig-blue hover:text-ig-blueHover active:scale-95 transition-all shrink-0"
                  >
                    Follow
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="mt-8 text-[11px] text-ig-muted/80 leading-relaxed">
            About · Help · Privacy · Terms · Locations
            <br />© 2026 MERIDIAN
          </div>
        </div>
      </aside>
    </div>
  );
}
