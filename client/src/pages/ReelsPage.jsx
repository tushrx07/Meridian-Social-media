import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clapperboard, Heart, MessageCircle, ExternalLink } from 'lucide-react';
import { api, formatRelativeTime } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { VideoPlayer } from '../components/MediaCarousel';
import { Button, EmptyState, FeedSkeleton, IconButton, VerifiedBadge } from '../components/ui';

export default function ReelsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [reels, setReels] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/posts?filter=all&limit=40')
      .then(({ data }) => {
        const list = (data.posts || []).filter((p) =>
          (p.media || []).some((m) => m.type === 'video')
        );
        setReels(list);
      })
      .catch(() => showToast("Couldn't load reels.", 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  async function toggleLike(post) {
    const isLiked = (post.reactions || []).some(
      (r) => String(r.user?._id || r.user) === String(user?._id)
    );
    const prev = post;
    const nextReactions = isLiked
      ? (post.reactions || []).filter((r) => String(r.user?._id || r.user) !== String(user?._id))
      : [...(post.reactions || []), { user: user?._id, type: 'like' }];
    setReels((list) =>
      list.map((item) => (item._id === post._id ? { ...item, reactions: nextReactions } : item))
    );
    try {
      const { data } = await api.post(`/posts/${post._id}/react`, { type: 'like' });
      setReels((list) => list.map((item) => (item._id === post._id ? data.post : item)));
    } catch {
      setReels((list) => list.map((item) => (item._id === post._id ? prev : item)));
      showToast("Couldn't update like.", 'error');
    }
  }

  if (loading) {
    return (
      <div className="max-w-[440px] mx-auto px-4 py-8">
        <FeedSkeleton />
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-12">
        <EmptyState
          icon={Clapperboard}
          title="No videos yet"
          description="Upload a short video using Create and it will appear in Reels."
          action={
            <Button variant="secondary" onClick={() => navigate('/')}>
              Back to Home
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-[460px] mx-auto px-4 py-6 space-y-6">
      <h1 className="text-[20px] font-semibold">Reels</h1>
      {reels.map((post) => {
        const video = (post.media || []).find((m) => m.type === 'video');
        const isLiked = (post.reactions || []).some(
          (r) => String(r.user?._id || r.user) === String(user?._id)
        );
        return (
          <article
            key={post._id}
            className="border border-[var(--color-border)] rounded-[12px] overflow-hidden bg-[var(--color-bg)]"
          >
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <Link
                to={`/profile/${post.author?.username}`}
                className="flex items-center gap-2 min-w-0"
              >
                <Avatar user={post.author} size="sm" />
                <span className="text-[14px] font-semibold truncate">{post.author?.username}</span>
                {post.author?.verified && <VerifiedBadge size={13} />}
              </Link>
              <span className="text-[12px] text-[var(--color-text-secondary)]">
                {formatRelativeTime(post.createdAt)}
              </span>
            </div>

            {video && <VideoPlayer src={video.url} alt={video.alt || post.content || 'Video'} />}

            <div className="px-3.5 py-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <IconButton
                    label={isLiked ? 'Unlike' : 'Like'}
                    size="sm"
                    onClick={() => toggleLike(post)}
                    className={isLiked ? 'text-[var(--color-like)]' : ''}
                  >
                    <Heart className="w-5 h-5" fill={isLiked ? 'currentColor' : 'none'} />
                  </IconButton>
                  <span className="text-[13px] font-medium">{post.reactions?.length || 0}</span>
                  <Link
                    to={`/p/${post._id}`}
                    className="inline-flex items-center gap-1 ml-2 text-[var(--color-text)] hover:opacity-75"
                  >
                    <MessageCircle className="w-5 h-5" />
                    <span className="text-[13px] font-medium">{post.comments?.length || 0}</span>
                  </Link>
                </div>
                <Link
                  to={`/p/${post._id}`}
                  className="text-[12px] text-[var(--color-accent)] font-medium inline-flex items-center gap-1 hover:underline"
                >
                  Open <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
              {post.content && (
                <p className="text-[14px] text-[var(--color-text)] line-clamp-3">{post.content}</p>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
