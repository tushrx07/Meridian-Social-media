import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  MoreHorizontal,
  Trash2,
  Pencil,
  Archive,
  Pin,
  Link2,
  ExternalLink,
  MessageSquareOff,
} from 'lucide-react';
import { api, formatRelativeTime } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import MediaCarousel from './MediaCarousel';
import ShareSheet from './ShareSheet';
import { Button, DropdownMenu, IconButton, Modal, Textarea, Input, VerifiedBadge } from './ui';

export function renderRichText(text = '') {
  return text.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_.-]+)/g).map((part, idx) => {
    if (part.startsWith('#')) {
      return (
        <Link
          key={idx}
          to={`/tags/${encodeURIComponent(part.slice(1).toLowerCase())}`}
          className="text-[var(--color-accent)] hover:underline"
        >
          {part}
        </Link>
      );
    }
    if (part.startsWith('@') && part.length > 1) {
      return (
        <Link
          key={idx}
          to={`/profile/${encodeURIComponent(part.slice(1).toLowerCase())}`}
          className="font-medium text-[var(--color-text)] hover:underline"
        >
          {part}
        </Link>
      );
    }
    return part;
  });
}

export default function PostCard({
  post,
  isSaved,
  focused = false,
  onUpdated,
  onDeleted,
  onToggleSave,
  onOpenDetail,
}) {
  const { user, requireAuthAction } = useAuth();
  const { onlineIds } = useSocket();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [commentText, setCommentText] = useState('');
  const [sending, setSending] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editCaption, setEditCaption] = useState(post.content || '');
  const [editLocation, setEditLocation] = useState(post.location || '');
  const [savingEdit, setSavingEdit] = useState(false);
  const commentInputRef = useRef(null);

  const isLiked = (post.reactions || []).some(
    (r) => String(r.user?._id || r.user) === String(user?._id)
  );
  const isOwner = String(post.author?._id) === String(user?._id);
  const hasMedia = Boolean(post.image || (post.media && post.media.length > 0));
  const captionLong = (post.content || '').length > 140;

  async function toggleLike() {
    if (!requireAuthAction()) return;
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
      showToast("Couldn't update like. Check your connection.", 'error');
    }
  }

  async function handleDoubleTap() {
    if (!requireAuthAction()) return;
    setHeartBurst(true);
    setTimeout(() => setHeartBurst(false), 700);
    if (!isLiked) {
      await toggleLike();
    }
  }

  async function handleComment(e) {
    e.preventDefault();
    if (!requireAuthAction()) return;
    const trimmed = commentText.trim();
    if (!trimmed || sending || post.commentsDisabled) return;

    const prevPost = post;
    const tempComment = {
      _id: `opt-${Date.now()}`,
      author: user,
      text: trimmed,
      likes: [],
      parent: null,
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
      showToast("Couldn't post comment. Try again.", 'error');
    } finally {
      setSending(false);
    }
  }

  async function handleEditSave(e) {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const { data } = await api.patch(`/posts/${post._id}`, {
        content: editCaption,
        location: editLocation,
      });
      onUpdated?.(data.post);
      setEditOpen(false);
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Couldn't save changes.", 'error');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleFlag(field) {
    const nextVal = !post[field];
    try {
      const { data } = await api.patch(`/posts/${post._id}`, { [field]: nextVal });
      onUpdated?.(data.post);
    } catch {
      showToast("Couldn't update post.", 'error');
    }
  }

  async function handleArchive() {
    try {
      await api.post(`/posts/${post._id}/archive`);
      onDeleted?.(post._id);
      showToast('Post archived');
    } catch {
      showToast("Couldn't archive post.", 'error');
    }
  }

  async function handleDeleteConfirmed() {
    setDeleteOpen(false);
    try {
      await api.delete(`/posts/${post._id}`);
      onDeleted?.(post._id);
    } catch {
      showToast("Couldn't delete post.", 'error');
    }
  }

  function handleCopyLink() {
    navigator.clipboard?.writeText(`${window.location.origin}/p/${post._id}`);
    showToast('Link copied');
  }

  const menuItems = [
    {
      label: 'Go to post',
      icon: ExternalLink,
      onSelect: () => navigate(`/p/${post._id}`),
    },
    {
      label: 'Copy link',
      icon: Link2,
      onSelect: handleCopyLink,
    },
    {
      label: 'Share to',
      icon: Send,
      onSelect: () => setShareOpen(true),
    },
    {
      label: isSaved ? 'Remove from saved' : 'Save post',
      icon: Bookmark,
      onSelect: () => onToggleSave?.(post._id),
    },
    ...(isOwner
      ? [
          { divider: true },
          {
            label: 'Edit',
            icon: Pencil,
            onSelect: () => {
              setEditCaption(post.content || '');
              setEditLocation(post.location || '');
              setEditOpen(true);
            },
          },
          {
            label: post.pinned ? 'Unpin from profile' : 'Pin to profile',
            icon: Pin,
            onSelect: () => handleToggleFlag('pinned'),
          },
          {
            label: post.commentsDisabled ? 'Turn on comments' : 'Turn off comments',
            icon: MessageSquareOff,
            onSelect: () => handleToggleFlag('commentsDisabled'),
          },
          {
            label: 'Archive',
            icon: Archive,
            onSelect: handleArchive,
          },
          {
            label: 'Delete',
            icon: Trash2,
            danger: true,
            onSelect: () => setDeleteOpen(true),
          },
        ]
      : []),
  ];

  const commentsCount = post.comments?.length || 0;
  const likesCount = post.reactions?.length || 0;

  return (
    <article
      data-post-id={post._id}
      tabIndex={-1}
      className={`pb-5 mb-5 border-b border-[var(--color-border)] outline-none ${
        focused ? 'ring-1 ring-[var(--color-accent)] rounded-[8px] px-2 -mx-2' : ''
      }`}
    >
      {/* Header */}
      <header className="flex items-center justify-between py-2.5 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link to={`/profile/${post.author?.username}`}>
            <Avatar
              user={post.author}
              size="sm"
              ringState={onlineIds.includes(post.author?._id) ? null : undefined}
              online={onlineIds.includes(post.author?._id)}
            />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[14px] leading-tight">
              <Link
                to={`/profile/${post.author?.username}`}
                className="font-semibold text-[var(--color-text)] hover:opacity-75 truncate"
              >
                {post.author?.username}
              </Link>
              {post.author?.verified && <VerifiedBadge size={13} />}
              <span className="text-[var(--color-text-secondary)]">·</span>
              <Link
                to={`/p/${post._id}`}
                className="text-[12px] text-[var(--color-text-secondary)] hover:underline whitespace-nowrap"
              >
                {formatRelativeTime(post.createdAt)}
              </Link>
              {post.editedAt && (
                <span className="text-[12px] text-[var(--color-text-secondary)]">(Edited)</span>
              )}
            </div>
            {post.location && (
              <div className="text-[12px] text-[var(--color-text-secondary)] truncate">
                {post.location}
              </div>
            )}
          </div>
        </div>

        <DropdownMenu
          align="right"
          items={menuItems}
          trigger={
            <IconButton label="Post options" size="sm">
              <MoreHorizontal className="w-5 h-5" strokeWidth={1.75} />
            </IconButton>
          }
        />
      </header>

      {/* Media Stage with Double-Tap Heart Burst */}
      <div className="relative">
        <MediaCarousel post={post} onDoubleClick={handleDoubleTap} />
        <AnimatePresence>
          {heartBurst && (
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: [0.6, 1.1, 1], opacity: [0, 1, 1, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7, ease: [0.2, 0, 0, 1] }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              <Heart className="w-20 h-20 text-white" fill="#ffffff" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Action Bar */}
      <div className="flex items-center justify-between pt-2.5 pb-1.5">
        <div className="flex items-center gap-1 -ml-1.5">
          <IconButton
            label={isLiked ? 'Unlike post' : 'Like post'}
            onClick={toggleLike}
            className={isLiked ? 'text-[var(--color-like)]' : ''}
          >
            <motion.span
              animate={isLiked ? { scale: [1, 0.85, 1.15, 1] } : { scale: 1 }}
              transition={{ duration: 0.2 }}
              className="inline-flex"
            >
              <Heart
                className="w-6 h-6"
                strokeWidth={1.75}
                fill={isLiked ? 'currentColor' : 'none'}
              />
            </motion.span>
          </IconButton>

          <IconButton
            label="Comment"
            onClick={() => (onOpenDetail ? onOpenDetail(post) : commentInputRef.current?.focus())}
          >
            <MessageCircle className="w-6 h-6" strokeWidth={1.75} />
          </IconButton>

          <IconButton label="Share post" onClick={() => setShareOpen(true)}>
            <Send className="w-6 h-6" strokeWidth={1.75} />
          </IconButton>
        </div>

        <IconButton
          label={isSaved ? 'Remove bookmark' : 'Save post'}
          onClick={() => onToggleSave?.(post._id)}
          className="-mr-1.5"
        >
          <Bookmark
            className="w-6 h-6"
            strokeWidth={1.75}
            fill={isSaved ? 'currentColor' : 'none'}
          />
        </IconButton>
      </div>

      {/* Likes Count */}
      {!post.hideLikes && (
        <div className="text-[14px] font-semibold text-[var(--color-text)] mb-1">
          {likesCount.toLocaleString()} {likesCount === 1 ? 'like' : 'likes'}
        </div>
      )}

      {/* Caption with truncation (only when media is shown above) */}
      {hasMedia && post.content && (
        <div className="text-[14px] leading-[1.45] mb-1">
          <Link to={`/profile/${post.author?.username}`} className="font-semibold mr-1.5">
            {post.author?.username}
          </Link>
          <span>
            {renderRichText(
              captionLong && !expanded ? `${post.content.slice(0, 140)}...` : post.content
            )}
          </span>
          {captionLong && !expanded && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="ml-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
            >
              more
            </button>
          )}
        </div>
      )}

      {/* View Comments Link */}
      {commentsCount > 0 && (
        <button
          type="button"
          onClick={() => (onOpenDetail ? onOpenDetail(post) : navigate(`/p/${post._id}`))}
          className="text-[13px] text-[var(--color-text-secondary)] hover:text-[var(--color-text)] mb-1.5 block"
        >
          View all {commentsCount} {commentsCount === 1 ? 'comment' : 'comments'}
        </button>
      )}

      {/* Inline Comment Input */}
      {!post.commentsDisabled ? (
        <form onSubmit={handleComment} className="flex items-center gap-2 pt-1">
          <input
            ref={commentInputRef}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Add a comment"
            aria-label="Add a comment"
            className="flex-1 bg-transparent text-[14px] text-[var(--color-text)] placeholder:text-[var(--color-text-secondary)] focus:outline-none"
          />
          {commentText.trim() && (
            <button
              type="submit"
              disabled={sending}
              className="text-[14px] font-semibold text-[var(--color-accent)] hover:text-[var(--color-accent-hover)] disabled:opacity-45"
            >
              Post
            </button>
          )}
        </form>
      ) : (
        <p className="text-[12px] text-[var(--color-text-secondary)] pt-1">
          Comments are turned off.
        </p>
      )}

      <ShareSheet post={post} open={shareOpen} onClose={() => setShareOpen(false)} />

      {/* Edit Post Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit post"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button disabled={savingEdit} onClick={handleEditSave}>
              {savingEdit ? 'Saving...' : 'Save'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleEditSave} className="space-y-3">
          <Textarea
            label="Caption"
            rows={5}
            maxLength={2200}
            value={editCaption}
            onChange={(e) => setEditCaption(e.target.value)}
          />
          <Input
            label="Location"
            maxLength={80}
            value={editLocation}
            onChange={(e) => setEditLocation(e.target.value)}
            placeholder="Add location"
          />
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete post"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDeleteConfirmed}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--color-text-secondary)]">
          Delete this post? This can&apos;t be undone.
        </p>
      </Modal>
    </article>
  );
}
