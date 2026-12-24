import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, MessageCircle, Bookmark, X } from 'lucide-react';
import { api, formatRelativeTime } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';

export default function PostLightbox({ post, isSaved = false, onToggleSave, onClose, onUpdated }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [commentText, setCommentText] = useState('');
  const [sending, setSending] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!post) return;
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
    const prevPost = post;
    const nextReactions = isLiked
      ? (post.reactions || []).filter((r) => String(r.user?._id || r.user) !== String(user?._id))
      : [...(post.reactions || []), { user: user?._id, type: 'like' }];
    onUpdated?.({ ...post, reactions: nextReactions });

    try {
      const { data } = await api.post(`/posts/${post._id}/react`, { type: 'like' });
      onUpdated?.(data.post);
    } catch {
      onUpdated?.(prevPost);
      showToast('Could not update like', 'error');
    }
  }

  async function handleDoubleTap() {
    setHeartBurst(true);
    setTimeout(() => setHeartBurst(false), 720);
    if (!isLiked) await handleLike();
  }

  async function handleComment(e) {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!post || !trimmed || sending) return;

    const prevPost = post;
    const tempComment = {
      _id: `opt-${Date.now()}`,
      author: user,
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    setCommentText('');
    onUpdated?.({ ...post, comments: [...(post.comments || []), tempComment] });
    setSending(true);
    try {
      const { data } = await api.post(`/posts/${post._id}/comments`, { text: trimmed });
      onUpdated?.(data.post);
    } catch {
      onUpdated?.(prevPost);
      setCommentText(trimmed);
      showToast('Failed to post comment', 'error');
    } finally {
      setSending(false);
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
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <button
            onClick={onClose}
            className="fixed top-4 right-5 text-white hover:opacity-80 active:scale-90 transition-all"
            aria-label="Close"
          >
            <X className="w-7 h-7" />
          </button>

          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[960px] max-h-[88vh] bg-white dark:bg-black rounded-lg overflow-hidden grid md:grid-cols-12 border border-ig-darkBorder shadow-2xl"
          >
            {/* Left Media */}
            <div
              onDoubleClick={handleDoubleTap}
              className="relative md:col-span-7 bg-black flex items-center justify-center min-h-[320px] select-none cursor-pointer"
            >
              {post.image ? (
                <img
                  src={post.image}
                  alt=""
                  className="w-full h-full max-h-[88vh] object-contain"
                />
              ) : (
                <div className="p-10 text-center text-white text-xl leading-relaxed">
                  {post.content}
                </div>
              )}

              <AnimatePresence>
                {heartBurst && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: [0, 1.25, 1], opacity: [0, 1, 1, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.68, ease: 'easeOut' }}
                    className="absolute inset-0 flex items-center justify-center pointer-events-none"
                  >
                    <Heart className="w-24 h-24 text-white drop-shadow-2xl" fill="#ffffff" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Right Details & Comments */}
            <div className="md:col-span-5 flex flex-col max-h-[88vh] bg-white dark:bg-black">
              <div className="px-4 py-3 border-b border-ig-border dark:border-ig-darkBorder flex items-center gap-3">
                <Avatar user={post.author} size="sm" ring />
                <Link
                  to={`/profile/${post.author?.username}`}
                  onClick={onClose}
                  className="text-sm font-semibold hover:opacity-70 transition-opacity"
                >
                  {post.author?.username}
                </Link>
              </div>

              <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-4">
                {post.content && (
                  <div className="flex items-start gap-3 text-sm">
                    <Avatar user={post.author} size="xs" />
                    <div>
                      <span className="font-semibold mr-1.5">{post.author?.username}</span>
                      <span>{post.content}</span>
                    </div>
                  </div>
                )}

                {(post.comments || []).map((c) => (
                  <div key={c._id} className="flex items-start gap-3 text-sm">
                    <Avatar user={c.author} size="xs" />
                    <div>
                      <span className="font-semibold mr-1.5">{c.author?.username}</span>
                      <span>{c.text}</span>
                      <div className="text-[11px] text-ig-muted mt-0.5">
                        {formatRelativeTime(c.createdAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 border-t border-ig-border dark:border-ig-darkBorder space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <motion.button
                      whileTap={{ scale: 0.8 }}
                      onClick={handleLike}
                      className={isLiked ? 'text-ig-red' : 'hover:opacity-60 transition-opacity'}
                    >
                      <Heart className="w-6 h-6" fill={isLiked ? '#FF3040' : 'none'} />
                    </motion.button>
                    <button
                      onClick={() => inputRef.current?.focus()}
                      className="hover:opacity-60 transition-opacity"
                    >
                      <MessageCircle className="w-6 h-6" />
                    </button>
                  </div>
                  {onToggleSave && (
                    <motion.button
                      whileTap={{ scale: 0.82 }}
                      onClick={() => onToggleSave(post._id)}
                      className="hover:opacity-60 transition-opacity"
                    >
                      <Bookmark className="w-6 h-6" fill={isSaved ? 'currentColor' : 'none'} />
                    </motion.button>
                  )}
                </div>
                <div className="text-sm font-semibold">{post.reactions?.length || 0} likes</div>
                <form
                  onSubmit={handleComment}
                  className="flex items-center gap-2 pt-2 border-t border-ig-border dark:border-ig-darkBorder"
                >
                  <input
                    ref={inputRef}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1 bg-transparent text-sm focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !commentText.trim()}
                    className="text-sm font-semibold text-ig-blue disabled:opacity-40"
                  >
                    Post
                  </button>
                </form>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
