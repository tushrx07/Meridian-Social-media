import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Bookmark, X } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import MediaCarousel from './MediaCarousel';
import CommentsThread from './CommentsThread';
import { IconButton, VerifiedBadge } from './ui';

export default function PostLightbox({ post, isSaved = false, onToggleSave, onClose, onUpdated }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    if (!post) return undefined;
    window.__meridianLenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e) {
      if (e.key === 'Escape') onClose?.();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      window.__meridianLenis?.start();
    };
  }, [post, onClose]);

  const isLiked = post
    ? (post.reactions || []).some((r) => String(r.user?._id || r.user) === String(user?._id))
    : false;

  async function handleLike() {
    if (!post) return;
    const prev = post;
    const nextReactions = isLiked
      ? (post.reactions || []).filter((r) => String(r.user?._id || r.user) !== String(user?._id))
      : [...(post.reactions || []), { user: user?._id, type: 'like' }];
    onUpdated?.({ ...post, reactions: nextReactions });

    try {
      const { data } = await api.post(`/posts/${post._id}/react`, { type: 'like' });
      onUpdated?.(data.post);
    } catch {
      onUpdated?.(prev);
      showToast("Couldn't update like.", 'error');
    }
  }

  return (
    <AnimatePresence>
      {post && (
        <motion.div
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="fixed top-4 right-4 text-white hover:opacity-80 z-50"
          >
            <X className="w-7 h-7" />
          </button>

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Post details"
            initial={{ scale: 0.98, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.98, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[980px] max-h-[90vh] bg-[var(--color-bg)] border border-[var(--color-border)] rounded-[12px] shadow-floating overflow-hidden grid md:grid-cols-12"
          >
            <div className="md:col-span-7 bg-[var(--color-bg-subtle)] flex items-center justify-center p-2 md:p-4 overflow-hidden">
              <div className="w-full">
                <MediaCarousel post={post} onDoubleClick={() => !isLiked && handleLike()} />
              </div>
            </div>

            <div className="md:col-span-5 flex flex-col max-h-[55vh] md:max-h-[90vh] border-t md:border-t-0 md:border-l border-[var(--color-border)]">
              <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between shrink-0">
                <Link
                  to={`/profile/${post.author?.username}`}
                  onClick={onClose}
                  className="flex items-center gap-2.5 min-w-0"
                >
                  <Avatar user={post.author} size="sm" />
                  <span className="text-[14px] font-semibold truncate">{post.author?.username}</span>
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
                  {onToggleSave && (
                    <IconButton
                      label={isSaved ? 'Remove bookmark' : 'Save'}
                      size="sm"
                      onClick={() => onToggleSave(post._id)}
                    >
                      <Bookmark className="w-5 h-5" fill={isSaved ? 'currentColor' : 'none'} />
                    </IconButton>
                  )}
                </div>
              </div>

              <div className="flex-1 min-h-0">
                <CommentsThread
                  post={post}
                  onUpdated={onUpdated}
                  onNavigateProfile={onClose}
                />
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
