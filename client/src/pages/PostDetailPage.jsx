import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Heart, Bookmark } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import MediaCarousel from '../components/MediaCarousel';
import CommentsThread from '../components/CommentsThread';
import { ErrorState, FeedSkeleton, IconButton, VerifiedBadge } from '../components/ui';

export default function PostDetailPage() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [post, setPost] = useState(null);
  const [isSaved, setIsSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPost = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/posts/${postId}`);
      setPost(data.post);
      setIsSaved(Boolean(data.isSaved));
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Post not found.');
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  if (loading) {
    return (
      <div className="max-w-[920px] mx-auto px-4 py-6">
        <FeedSkeleton />
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="max-w-[600px] mx-auto px-4 py-12">
        <ErrorState
          title="Post unavailable"
          description={error || 'This post may have been deleted.'}
          onRetry={loadPost}
        />
      </div>
    );
  }

  const isLiked = (post.reactions || []).some(
    (r) => String(r.user?._id || r.user) === String(user?._id)
  );

  async function handleLike() {
    const prev = post;
    const nextReactions = isLiked
      ? (post.reactions || []).filter((r) => String(r.user?._id || r.user) !== String(user?._id))
      : [...(post.reactions || []), { user: user?._id, type: 'like' }];
    setPost({ ...post, reactions: nextReactions });
    try {
      const { data } = await api.post(`/posts/${post._id}/react`, { type: 'like' });
      setPost(data.post);
    } catch {
      setPost(prev);
      showToast("Couldn't update like.", 'error');
    }
  }

  async function handleSave() {
    const prev = isSaved;
    setIsSaved(!prev);
    try {
      await api.post(`/posts/${post._id}/save`);
    } catch {
      setIsSaved(prev);
      showToast("Couldn't update saved posts.", 'error');
    }
  }

  return (
    <div className="max-w-[960px] mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center gap-2">
        <IconButton label="Back" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-5 h-5" />
        </IconButton>
        <h1 className="text-[16px] font-semibold">Post</h1>
      </div>

      <div className="bg-[var(--color-bg)] border border-[var(--color-border)] rounded-[12px] overflow-hidden grid md:grid-cols-12 min-h-[480px]">
        <div className="md:col-span-7 bg-[var(--color-bg-subtle)] flex items-center justify-center p-3">
          <div className="w-full">
            <MediaCarousel post={post} onDoubleClick={() => !isLiked && handleLike()} />
          </div>
        </div>

        <div className="md:col-span-5 flex flex-col border-t md:border-t-0 md:border-l border-[var(--color-border)] max-h-[680px]">
          <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between shrink-0">
            <Link to={`/profile/${post.author?.username}`} className="flex items-center gap-2.5">
              <Avatar user={post.author} size="sm" />
              <span className="text-[14px] font-semibold">{post.author?.username}</span>
              {post.author?.verified && <VerifiedBadge size={13} />}
            </Link>
            <div className="flex items-center gap-1">
              <IconButton
                label={isLiked ? 'Unlike' : 'Like'}
                size="sm"
                onClick={handleLike}
                className={isLiked ? 'text-[var(--color-like)]' : ''}
              >
                <Heart className="w-5 h-5" fill={isLiked ? 'currentColor' : 'none'} />
              </IconButton>
              <IconButton label={isSaved ? 'Unsave' : 'Save'} size="sm" onClick={handleSave}>
                <Bookmark className="w-5 h-5" fill={isSaved ? 'currentColor' : 'none'} />
              </IconButton>
            </div>
          </div>

          <div className="flex-1 min-h-0">
            <CommentsThread post={post} onUpdated={setPost} />
          </div>
        </div>
      </div>
    </div>
  );
}
