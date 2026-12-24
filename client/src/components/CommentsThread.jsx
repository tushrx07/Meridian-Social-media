import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Trash2, Pencil } from 'lucide-react';
import { api, formatRelativeTime } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import { renderRichText } from './PostCard';

export default function CommentsThread({ post, onUpdated, onNavigateProfile }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [sort, setSort] = useState('top'); // 'top' | 'newest'
  const [replyTo, setReplyTo] = useState(null);
  const [expandedParents, setExpandedParents] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [commentText, setCommentText] = useState('');
  const [sending, setSending] = useState(false);

  const isPostOwner = String(post.author?._id) === String(user?._id);

  const { topLevel, repliesByParent } = useMemo(() => {
    const all = post.comments || [];
    const top = [];
    const replies = {};

    for (const c of all) {
      if (c.parent) {
        const key = String(c.parent);
        if (!replies[key]) replies[key] = [];
        replies[key].push(c);
      } else {
        top.push(c);
      }
    }

    if (sort === 'top') {
      top.sort((a, b) => {
        const scoreA = (a.likes?.length || 0) * 2 + (replies[String(a._id)]?.length || 0);
        const scoreB = (b.likes?.length || 0) * 2 + (replies[String(b._id)]?.length || 0);
        return scoreB - scoreA || new Date(b.createdAt) - new Date(a.createdAt);
      });
    } else {
      top.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return { topLevel: top, repliesByParent: replies };
  }, [post.comments, sort]);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || sending || post.commentsDisabled) return;
    setSending(true);
    try {
      const { data } = await api.post(`/posts/${post._id}/comments`, {
        text: trimmed,
        parentId: replyTo?._id || null,
      });
      onUpdated?.(data.post);
      if (replyTo) {
        const parentKey = String(replyTo.parent || replyTo._id);
        setExpandedParents((prev) => ({ ...prev, [parentKey]: true }));
      }
      setCommentText('');
      setReplyTo(null);
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Couldn't post comment.", 'error');
    } finally {
      setSending(false);
    }
  }

  async function handleLikeComment(commentId) {
    try {
      const { data } = await api.post(`/posts/${post._id}/comments/${commentId}/like`);
      onUpdated?.(data.post);
    } catch {
      showToast("Couldn't update like.", 'error');
    }
  }

  async function handleDeleteComment(commentId) {
    try {
      const { data } = await api.delete(`/posts/${post._id}/comments/${commentId}`);
      onUpdated?.(data.post);
    } catch {
      showToast("Couldn't delete comment.", 'error');
    }
  }

  async function handleEditSubmit(e) {
    e.preventDefault();
    if (!editingText.trim() || !editingId) return;
    try {
      const { data } = await api.patch(`/posts/${post._id}/comments/${editingId}`, {
        text: editingText.trim(),
      });
      onUpdated?.(data.post);
      setEditingId(null);
      setEditingText('');
    } catch {
      showToast("Couldn't edit comment.", 'error');
    }
  }

  function renderComment(c, isReply = false) {
    const liked = (c.likes || []).some((id) => String(id) === String(user?._id));
    const isAuthor = String(c.author?._id) === String(user?._id);
    const canDelete = isAuthor || isPostOwner;

    return (
      <div key={c._id} className={`flex items-start gap-2.5 text-[14px] ${isReply ? 'ml-9 mt-2.5' : ''}`}>
        <Avatar user={c.author} size="xs" />
        <div className="flex-1 min-w-0">
          {editingId === c._id ? (
            <form onSubmit={handleEditSubmit} className="flex items-center gap-2">
              <input
                autoFocus
                value={editingText}
                onChange={(e) => setEditingText(e.target.value)}
                className="flex-1 h-8 px-2.5 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-[13px] focus:outline-none"
              />
              <button type="submit" className="text-[12px] font-semibold text-[var(--color-accent)]">
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="text-[12px] text-[var(--color-text-secondary)]"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="leading-[1.4] break-words">
              <Link
                to={`/profile/${c.author?.username}`}
                onClick={onNavigateProfile}
                className="font-semibold mr-1.5 hover:opacity-75"
              >
                {c.author?.username}
              </Link>
              <span>{renderRichText(c.text)}</span>
            </div>
          )}

          <div className="flex items-center gap-3 mt-1 text-[12px] text-[var(--color-text-secondary)]">
            <span>{formatRelativeTime(c.createdAt)}</span>
            {c.editedAt && <span>Edited</span>}
            {(c.likes?.length || 0) > 0 && (
              <span>
                {c.likes.length} {c.likes.length === 1 ? 'like' : 'likes'}
              </span>
            )}
            {!post.commentsDisabled && !isReply && (
              <button
                type="button"
                onClick={() => {
                  setReplyTo(c);
                  setCommentText(`@${c.author?.username} `);
                }}
                className="font-medium hover:text-[var(--color-text)]"
              >
                Reply
              </button>
            )}
            {isAuthor && (
              <button
                type="button"
                aria-label="Edit comment"
                onClick={() => {
                  setEditingId(c._id);
                  setEditingText(c.text);
                }}
                className="hover:text-[var(--color-text)]"
              >
                <Pencil className="w-3 h-3" />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                aria-label="Delete comment"
                onClick={() => handleDeleteComment(c._id)}
                className="hover:text-[var(--color-danger)]"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          aria-label={liked ? 'Unlike comment' : 'Like comment'}
          onClick={() => handleLikeComment(c._id)}
          className={`p-1 shrink-0 ${
            liked ? 'text-[var(--color-like)]' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
          }`}
        >
          <Heart className="w-3.5 h-3.5" fill={liked ? 'currentColor' : 'none'} />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {topLevel.length > 1 && (
        <div className="px-4 py-2 border-b border-[var(--color-border)] flex items-center justify-end gap-3 text-[12px]">
          <button
            type="button"
            onClick={() => setSort('top')}
            className={
              sort === 'top'
                ? 'font-semibold text-[var(--color-text)]'
                : 'text-[var(--color-text-secondary)]'
            }
          >
            Top
          </button>
          <button
            type="button"
            onClick={() => setSort('newest')}
            className={
              sort === 'newest'
                ? 'font-semibold text-[var(--color-text)]'
                : 'text-[var(--color-text-secondary)]'
            }
          >
            Newest
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-4">
        {post.content && (
          <div className="flex items-start gap-2.5 text-[14px] pb-3 border-b border-[var(--color-border)]">
            <Avatar user={post.author} size="xs" />
            <div className="leading-[1.45]">
              <Link
                to={`/profile/${post.author?.username}`}
                onClick={onNavigateProfile}
                className="font-semibold mr-1.5"
              >
                {post.author?.username}
              </Link>
              <span>{renderRichText(post.content)}</span>
            </div>
          </div>
        )}

        {topLevel.length === 0 ? (
          <p className="text-[13px] text-[var(--color-text-secondary)] text-center py-6">
            No comments yet. Start the conversation.
          </p>
        ) : (
          topLevel.map((comment) => {
            const replies = repliesByParent[String(comment._id)] || [];
            const expanded = Boolean(expandedParents[String(comment._id)]);
            return (
              <div key={comment._id}>
                {renderComment(comment, false)}
                {replies.length > 0 && (
                  <div className="ml-9 mt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedParents((prev) => ({
                          ...prev,
                          [String(comment._id)]: !expanded,
                        }))
                      }
                      className="text-[12px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
                    >
                      {expanded ? 'Hide replies' : `View replies (${replies.length})`}
                    </button>
                  </div>
                )}
                {expanded && replies.map((r) => renderComment(r, true))}
              </div>
            );
          })
        )}
      </div>

      {!post.commentsDisabled ? (
        <form onSubmit={handleSubmit} className="p-3 border-t border-[var(--color-border)] space-y-1.5">
          {replyTo && (
            <div className="flex items-center justify-between text-[12px] text-[var(--color-text-secondary)] px-1">
              <span>Replying to @{replyTo.author?.username}</span>
              <button
                type="button"
                onClick={() => {
                  setReplyTo(null);
                  setCommentText('');
                }}
                className="hover:text-[var(--color-text)]"
              >
                Cancel
              </button>
            </div>
          )}
          <div className="flex items-center gap-2 px-1">
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={replyTo ? 'Write a reply' : 'Add a comment'}
              aria-label="Add a comment"
              className="flex-1 bg-transparent text-[14px] focus:outline-none placeholder:text-[var(--color-text-secondary)]"
            />
            <button
              type="submit"
              disabled={sending || !commentText.trim()}
              className="text-[14px] font-semibold text-[var(--color-accent)] disabled:opacity-40"
            >
              Post
            </button>
          </div>
        </form>
      ) : (
        <div className="p-3 border-t border-[var(--color-border)] text-[12px] text-[var(--color-text-secondary)] text-center">
          Comments are turned off.
        </div>
      )}
    </div>
  );
}
