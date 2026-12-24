import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Heart, MessageCircle, Layers } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import PostLightbox from '../components/PostLightbox';
import SmoothImage from '../components/SmoothImage';
import { Button, EmptyState } from '../components/ui';

export default function NetworkPage() {
  const { tag } = useParams();
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const [posts, setPosts] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [selectedPost, setSelectedPost] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const postUrl = tag
      ? `/posts?filter=all&tag=${encodeURIComponent(tag)}&limit=30`
      : '/posts?filter=all&limit=30';

    Promise.all([api.get(postUrl), api.get('/users/suggested')])
      .then(([postRes, sugRes]) => {
        setPosts(postRes.data.posts || []);
        setSavedIds(postRes.data.savedIds || []);
        setSuggested(sugRes.data.users || []);
      })
      .catch(() => showToast("Couldn't load explore posts.", 'error'))
      .finally(() => setLoading(false));
  }, [tag, showToast]);

  async function handleFollow(id) {
    const prev = suggested;
    const person = suggested.find((u) => u._id === id);
    setSuggested((list) => list.filter((u) => u._id !== id));
    showToast(`Follow request sent to ${person?.username || 'user'}`);
    try {
      await api.post(`/users/${id}/connect`);
      await refreshUser();
    } catch {
      setSuggested(prev);
      showToast("Couldn't follow user.", 'error');
    }
  }

  async function handleToggleSave(postId) {
    const alreadySaved = savedIds.includes(postId);
    const prev = savedIds;
    setSavedIds(alreadySaved ? savedIds.filter((id) => id !== postId) : [...savedIds, postId]);
    showToast(alreadySaved ? 'Removed from saved' : 'Saved post');
    try {
      const { data } = await api.post(`/posts/${postId}/save`);
      setSavedIds(data.savedIds || []);
    } catch {
      setSavedIds(prev);
      showToast("Couldn't update saved posts.", 'error');
    }
  }

  return (
    <div className="max-w-[935px] mx-auto px-4 py-7 space-y-8">
      {tag && (
        <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
          <div>
            <h1 className="text-[20px] font-bold text-[var(--color-text)]">#{tag}</h1>
            <p className="text-[13px] text-[var(--color-text-secondary)]">
              {posts.length} {posts.length === 1 ? 'post' : 'posts'}
            </p>
          </div>
          <Link to="/explore">
            <Button variant="secondary" size="sm">
              Clear tag
            </Button>
          </Link>
        </div>
      )}

      {!tag && suggested.length > 0 && (
        <section>
          <h2 className="text-[13px] font-semibold text-[var(--color-text-secondary)] mb-3">
            Discover people
          </h2>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
            {suggested.map((person) => (
              <div
                key={person._id}
                className="w-44 shrink-0 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 flex flex-col items-center text-center"
              >
                <Link to={`/profile/${person.username}`}>
                  <Avatar user={person} size="lg" />
                </Link>
                <Link
                  to={`/profile/${person.username}`}
                  className="text-[14px] font-semibold mt-2.5 truncate w-full"
                >
                  {person.username}
                </Link>
                <div className="text-[12px] text-[var(--color-text-secondary)] truncate w-full mb-3">
                  {person.name}
                </div>
                <Button size="sm" className="w-full" onClick={() => handleFollow(person._id)}>
                  Follow
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        {loading ? (
          <div className="grid grid-cols-3 gap-1">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="aspect-square bg-[var(--color-bg-subtle)] animate-pulse" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <EmptyState
            title={tag ? `No posts tagged #${tag}` : 'No posts to explore yet'}
            description={
              tag ? 'Try browsing all posts in Explore.' : 'Posts shared on Meridian appear here.'
            }
          />
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {posts.map((post) => {
              const cover = post.media?.[0]?.url || post.image;
              const isMulti = (post.media?.length || 0) > 1;
              return (
                <button
                  key={post._id}
                  type="button"
                  onClick={() => setSelectedPost(post)}
                  className="relative aspect-square bg-[var(--color-bg-subtle)] overflow-hidden group text-left"
                >
                  {cover ? (
                    <SmoothImage
                      src={cover}
                      alt={post.content || 'Post'}
                      wrapperClassName="w-full h-full"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-[var(--color-bg-subtle)] border border-[var(--color-border)] p-4 flex items-center justify-center text-center">
                      <p className="text-[var(--color-text)] text-xs sm:text-sm line-clamp-4 leading-snug">
                        {post.content}
                      </p>
                    </div>
                  )}

                  {isMulti && (
                    <Layers className="absolute top-2.5 right-2.5 w-4 h-4 text-white drop-shadow" />
                  )}

                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center gap-5 text-white font-semibold text-sm">
                    <span className="flex items-center gap-1.5">
                      <Heart className="w-5 h-5" fill="#fff" /> {post.reactions?.length || 0}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MessageCircle className="w-5 h-5" fill="#fff" /> {post.comments?.length || 0}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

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
