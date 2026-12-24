import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  MoreHorizontal,
  BadgeCheck,
  Trash2,
} from 'lucide-react';
import { api, formatRelativeTime } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import SmoothImage from './SmoothImage';

function renderCaptionWithTags(text = '') {
  return text.split(/(#[a-zA-Z0-9_]+)/g).map((part, idx) =>
    part.startsWith('#') ? (
      <span key={idx} className="text-[#00376B] dark:text-[#E0F1FF]">
        {part}
      </span>
    ) : (
      part
    )
  );
}

export default function PostCard({ post, isSaved, onUpdated, onDeleted, onToggleSave }) {
  const { user } = useAuth();
  const { onlineIds } = useSocket();
  const { showToast } = useToast();
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [sending, setSending] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const commentInputRef = useRef(null);

  const isLiked = (post.reactions || []).some(
    (r) => String(r.user?._id || r.user) === String(user?._id)
  );
  const isOwner = String(post.author?._id) === String(user?._id);

  useEffect(() => {
    if (!menuOpen) return;
    function onDown(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  async function toggleLike() {
    // Optimistic like toggle for instant feedback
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
    if (!isLiked) {
      await toggleLike();
    }
  }

  async function handleComment(e) {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || sending) return;

    const prevPost = post;
    const tempComment = {
      _id: `opt-${Date.now()}`,
      author: user,
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    setCommentText('');
    setShowComments(true);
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

  async function handleDelete() {
    setMenuOpen(false);
    try {
      await api.delete(`/posts/${post._id}`);
      onDeleted?.(post._id);
      showToast('Post deleted');
    } catch {
      showToast('Could not delete post', 'error');
    }
  }

  function handleShare() {
    navigator.clipboard?.writeText(`${window.location.origin}/profile/${post.author?.username}`);
    showToast('Profile link copied');
  }

  return (
    <article className="pb-5 mb-5 border-b border-ig-border dark:border-ig-darkBorder">
      {/* Header */}
      <div className="flex items-center justify-between py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link to={`/profile/${post.author?.username}`}>
            <Avatar user={post.author} size="sm" ring online={onlineIds.includes(post.author?._id)} />
          </Link>
          <div className="flex items-center gap-1 min-w-0 text-sm">
            <Link
              to={`/profile/${post.author?.username}`}
              className="font-semibold hover:opacity-70 transition-opacity truncate"
            >
              {post.author?.username}
            </Link>
            {post.author?.verified && (
              <BadgeCheck className="w-3.5 h-3.5 text-ig-blue shrink-0" fill="#0095F6" color="#fff" />
            )}
            <span className="text-ig-muted dark:text-ig-darkMuted">•</span>
            <span className="text-ig-muted dark:text-ig-darkMuted text-xs">
              {formatRelativeTime(post.createdAt)}
            </span>
          </div>
        </div>

        <div ref={menuRef} className="relative">
          <button
            onClick={() => setMenuOpen((s) => !s)}
            className="p-1.5 hover:opacity-60 transition-opacity"
            aria-label="Post options"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -4 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
                className="absolute right-0 mt-1 w-44 bg-white dark:bg-[#262626] rounded-xl shadow-xl border border-ig-border dark:border-ig-darkBorder overflow-hidden z-20"
              >
                <button
                  onClick={() => {
                    onToggleSave?.(post._id);
                    setMenuOpen(false);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  {isSaved ? 'Remove from saved' : 'Save post'}
                </button>
                {isOwner && (
                  <button
                    onClick={handleDelete}
                    className="w-full px-4 py-2.5 text-left text-sm text-ig-red font-semibold hover:bg-black/5 dark:hover:bg-white/10 transition-colors flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" /> Delete
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Media Stage with Double-Tap Heart Burst */}
      <div
        onDoubleClick={handleDoubleTap}
        className="relative rounded-[4px] overflow-hidden border border-ig-border dark:border-ig-darkBorder bg-black select-none cursor-pointer"
      >
        {post.image ? (
          <SmoothImage
            src={post.image}
            alt="Post"
            wrapperClassName="w-full min-h-[260px]"
            className="w-full max-h-[585px] object-cover"
          />
        ) : (
          <div className="min-h-[300px] bg-gradient-to-br from-[#121212] via-[#1E1E24] to-[#262626] p-8 flex items-center justify-center text-center">
            <p className="text-white text-xl font-medium leading-relaxed max-w-md whitespace-pre-wrap">
              {post.content}
            </p>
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

      {/* Action Bar */}
      <div className="flex items-center justify-between pt-3 pb-2">
        <div className="flex items-center gap-4">
          <motion.button
            whileTap={{ scale: 0.78 }}
            animate={isLiked ? { scale: [1, 1.22, 1] } : { scale: 1 }}
            transition={{ duration: 0.24 }}
            onClick={toggleLike}
            className={isLiked ? 'text-ig-red' : 'hover:opacity-60 transition-opacity'}
            aria-label={isLiked ? 'Unlike' : 'Like'}
          >
            <Heart className="w-6 h-6" fill={isLiked ? '#FF3040' : 'none'} />
          </motion.button>

          <button
            onClick={() => {
              setShowComments(true);
              commentInputRef.current?.focus();
            }}
            className="hover:opacity-60 active:scale-90 transition-all"
            aria-label="Comment"
          >
            <MessageCircle className="w-6 h-6" />
          </button>

          <button
            onClick={handleShare}
            className="hover:opacity-60 active:scale-90 transition-all"
            aria-label="Share"
          >
            <Send className="w-6 h-6" />
          </button>
        </div>

        <motion.button
          whileTap={{ scale: 0.82 }}
          onClick={() => onToggleSave?.(post._id)}
          className="hover:opacity-60 transition-opacity"
          aria-label={isSaved ? 'Unsave' : 'Save'}
        >
          <Bookmark className="w-6 h-6" fill={isSaved ? 'currentColor' : 'none'} />
        </motion.button>
      </div>

      {/* Likes Count */}
      <div className="text-sm font-semibold mb-1.5">
        {(post.reactions?.length || 0).toLocaleString()}{' '}
        {post.reactions?.length === 1 ? 'like' : 'likes'}
      </div>

      {/* Caption */}
      {post.content && (
        <div className="text-sm leading-snug mb-1.5">
          <Link to={`/profile/${post.author?.username}`} className="font-semibold mr-1.5">
            {post.author?.username}
          </Link>
          <span>{renderCaptionWithTags(post.content)}</span>
        </div>
      )}

      {/* View Comments Trigger */}
      {(post.comments?.length || 0) > 0 && (
        <button
          onClick={() => setShowComments((s) => !s)}
          className="text-sm text-ig-muted dark:text-ig-darkMuted hover:opacity-80 transition-opacity mb-1.5 block"
        >
          {showComments
            ? 'Hide comments'
            : `View all ${post.comments.length} ${
                post.comments.length === 1 ? 'comment' : 'comments'
              }`}
        </button>
      )}

      {/* Comments List */}
      <AnimatePresence initial={false}>
        {showComments && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="overflow-hidden space-y-1.5 mb-2"
          >
            {(post.comments || []).map((c) => (
              <div key={c._id} className="text-sm leading-snug">
                <Link to={`/profile/${c.author?.username}`} className="font-semibold mr-1.5">
                  {c.author?.username}
                </Link>
                <span>{c.text}</span>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Borderless Add a Comment Input */}
      <form onSubmit={handleComment} className="flex items-center gap-2 pt-1">
        <input
          ref={commentInputRef}
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          placeholder="Add a comment..."
          className="flex-1 bg-transparent text-sm placeholder:text-ig-muted dark:placeholder:text-ig-darkMuted focus:outline-none"
        />
        {commentText.trim() && (
          <button
            type="submit"
            disabled={sending}
            className="text-sm font-semibold text-ig-blue hover:text-ig-blueHover transition-colors"
          >
            Post
          </button>
        )}
      </form>
    </article>
  );
}
