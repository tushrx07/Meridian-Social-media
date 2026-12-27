import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  X,
  Eye,
  Heart,
  Trash2,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { api, formatRelativeTime } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import { Button, Modal, Switch, VerifiedBadge } from './ui';

const BACKDROPS = ['#1A1A1A', '#0F7B6C', '#1F3A52', '#4A3B32', '#2D2D32'];

export default function StoriesBar() {
  const { user, openAuthModal } = useAuth();
  const { showToast } = useToast();
  const [stories, setStories] = useState([]);
  const [activeIndex, setActiveIndex] = useState(null);
  const [paused, setPaused] = useState(false);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [caption, setCaption] = useState('');
  const [backdrop, setBackdrop] = useState(BACKDROPS[0]);
  const [closeFriendsOnly, setCloseFriendsOnly] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeStory = activeIndex !== null ? stories[activeIndex] || null : null;
  const isOwner = activeStory && String(activeStory.author?._id) === String(user?._id);

  useEffect(() => {
    api
      .get('/stories')
      .then(({ data }) => setStories(data.stories || []))
      .catch(() => {});
  }, []);

  const markSeen = useCallback((story) => {
    if (!story) return;
    setStories((prev) =>
      prev.map((s) => (s._id === story._id ? { ...s, seenByMe: true } : s))
    );
    if (user) {
      api.post(`/stories/${story._id}/view`).catch(() => {});
    }
  }, [user]);

  const closeViewer = useCallback(() => {
    setActiveIndex(null);
    setPaused(false);
    setViewersOpen(false);
  }, []);

  const goNext = useCallback(() => {
    setViewersOpen(false);
    setActiveIndex((idx) => {
      if (idx === null) return null;
      if (idx + 1 < stories.length) {
        markSeen(stories[idx + 1]);
        return idx + 1;
      }
      return null;
    });
  }, [stories, markSeen]);

  const goPrev = useCallback(() => {
    setViewersOpen(false);
    setActiveIndex((idx) => {
      if (idx === null) return null;
      return idx > 0 ? idx - 1 : 0;
    });
  }, []);

  useEffect(() => {
    if (activeIndex === null && !showCreate) return;
    window.__meridianLenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        if (viewersOpen) setViewersOpen(false);
        else {
          closeViewer();
          setShowCreate(false);
        }
      } else if (activeIndex !== null && !viewersOpen) {
        if (e.key === 'ArrowRight') goNext();
        else if (e.key === 'ArrowLeft') goPrev();
        else if (e.key === ' ') {
          e.preventDefault();
          setPaused((p) => !p);
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      window.__meridianLenis?.start();
    };
  }, [activeIndex, showCreate, viewersOpen, closeViewer, goNext, goPrev]);

  function handleOpen(index) {
    setActiveIndex(index);
    setPaused(false);
    setViewersOpen(false);
    markSeen(stories[index]);
  }

  function handleImageSelect(file) {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    if (!file) {
      setImageFile(null);
      setImagePreview('');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!caption.trim() && !imageFile) return;
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('caption', caption);
      form.append('backdrop', backdrop);
      form.append('closeFriendsOnly', String(closeFriendsOnly));
      if (imageFile) form.append('image', imageFile);
      const { data } = await api.post('/stories', form);
      setStories((prev) => [data.story, ...prev]);
      setCaption('');
      setCloseFriendsOnly(false);
      handleImageSelect(null);
      setShowCreate(false);
      showToast('Shared to your story');
    } catch {
      showToast("Couldn't share story.", 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleLike(e) {
    e.stopPropagation();
    if (!activeStory) return;
    if (!user) {
      openAuthModal('login');
      return;
    }
    const prevStories = stories;
    const nextLiked = !activeStory.likedByMe;
    setStories((prev) =>
      prev.map((s) =>
        s._id === activeStory._id
          ? {
              ...s,
              likedByMe: nextLiked,
              likesCount: Math.max(0, (s.likesCount || 0) + (nextLiked ? 1 : -1)),
            }
          : s
      )
    );
    try {
      const { data } = await api.post(`/stories/${activeStory._id}/react`);
      setStories((prev) =>
        prev.map((s) =>
          s._id === activeStory._id
            ? { ...s, likedByMe: data.likedByMe, likesCount: data.likesCount }
            : s
        )
      );
    } catch {
      setStories(prevStories);
    }
  }

  async function handleDeleteStory(e) {
    e.stopPropagation();
    if (!activeStory) return;
    try {
      await api.delete(`/stories/${activeStory._id}`);
      const nextList = stories.filter((s) => s._id !== activeStory._id);
      setStories(nextList);
      showToast('Story deleted');
      if (nextList.length === 0) closeViewer();
      else setActiveIndex((i) => Math.min(i, nextList.length - 1));
    } catch {
      showToast("Couldn't delete story.", 'error');
    }
  }

  return (
    <section className="mb-5">
      <div className="flex items-start gap-4 overflow-x-auto no-scrollbar py-2 px-1">
        <button
          type="button"
          onClick={() => (user ? setShowCreate(true) : openAuthModal('login'))}
          className="flex flex-col items-center gap-1.5 w-[68px] shrink-0 group active:scale-95 transition-transform"
        >
          <div className="relative">
            <Avatar user={user} size="story" />
            <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-[var(--color-accent)] text-white ring-2 ring-[var(--color-bg)] flex items-center justify-center">
              <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            </span>
          </div>
          <span className="text-[12px] text-[var(--color-text)] truncate w-full text-center">
            Your story
          </span>
        </button>

        {stories.map((story, idx) => {
          const ringState = story.closeFriendsOnly
            ? 'close'
            : story.seenByMe
              ? 'seen'
              : 'unseen';
          return (
            <button
              key={story._id}
              type="button"
              onClick={() => handleOpen(idx)}
              className="flex flex-col items-center gap-1.5 w-[68px] shrink-0 active:scale-95 transition-transform"
            >
              <Avatar user={story.author} size="story" ringState={ringState} />
              <span className="text-[12px] text-[var(--color-text)] truncate w-full text-center">
                {story.author?.username}
              </span>
            </button>
          );
        })}
      </div>

      {/* Story Viewer */}
      <AnimatePresence>
        {activeStory && (
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={closeViewer}
            className="fixed inset-0 bg-[#0c0c0d]/95 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <button
              type="button"
              onClick={closeViewer}
              className="fixed top-4 right-5 text-white hover:opacity-75 z-30"
              aria-label="Close story"
            >
              <X className="w-7 h-7" />
            </button>

            {activeIndex > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                className="hidden sm:flex fixed left-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center z-30"
                aria-label="Previous story"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {activeIndex < stories.length - 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                className="hidden sm:flex fixed right-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center z-30"
                aria-label="Next story"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}

            <motion.div
              key={activeStory._id}
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => {
                e.stopPropagation();
                if (viewersOpen) return;
                const rect = e.currentTarget.getBoundingClientRect();
                if (e.clientX - rect.left < rect.width * 0.35) goPrev();
                else goNext();
              }}
              onPointerDown={() => !viewersOpen && setPaused(true)}
              onPointerUp={() => setPaused(false)}
              onPointerLeave={() => setPaused(false)}
              style={{ background: activeStory.backdrop || BACKDROPS[0] }}
              className="relative w-full max-w-[390px] h-[680px] max-h-[88vh] rounded-[12px] overflow-hidden flex flex-col justify-between p-4 text-white select-none cursor-pointer"
            >
              {/* Progress segments */}
              <div className="absolute top-2.5 left-3 right-3 flex gap-1 z-20">
                {stories.map((s, i) => (
                  <div key={s._id} className="flex-1 h-[2.5px] bg-white/30 rounded-full overflow-hidden">
                    {i < activeIndex ? (
                      <div className="h-full w-full bg-white" />
                    ) : i === activeIndex ? (
                      <motion.div
                        key={`${activeStory._id}-${paused || viewersOpen}`}
                        initial={{ width: '0%' }}
                        animate={{ width: paused || viewersOpen ? '45%' : '100%' }}
                        transition={
                          paused || viewersOpen ? { duration: 0 } : { duration: 5.5, ease: 'linear' }
                        }
                        onAnimationComplete={() => {
                          if (!paused && !viewersOpen) goNext();
                        }}
                        className="h-full bg-white"
                      />
                    ) : null}
                  </div>
                ))}
              </div>

              {activeStory.image && (
                <img
                  src={activeStory.image}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-black/30 pointer-events-none" />

              <div className="relative z-10 flex items-center justify-between pt-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar user={activeStory.author} size="sm" />
                  <span className="text-[14px] font-semibold truncate">
                    {activeStory.author?.username}
                  </span>
                  <span className="text-[12px] text-white/80">
                    {formatRelativeTime(activeStory.createdAt)}
                  </span>
                  {activeStory.closeFriendsOnly && (
                    <span className="px-1.5 py-0.5 rounded-[4px] bg-[#1a7f37] text-[10px] font-semibold">
                      Close friends
                    </span>
                  )}
                </div>
                {isOwner && (
                  <button
                    type="button"
                    onClick={handleDeleteStory}
                    className="p-1.5 rounded-[6px] hover:bg-white/20 text-white"
                    aria-label="Delete story"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="relative z-10 my-auto px-4 text-center">
                <p className="text-[22px] font-semibold leading-snug">{activeStory.caption}</p>
              </div>

              <div className="relative z-10 flex items-center justify-between text-[12px] text-white/90">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isOwner) setViewersOpen(true);
                  }}
                  className={`flex items-center gap-1.5 ${isOwner ? 'hover:underline' : 'cursor-default'}`}
                >
                  <Eye className="w-4 h-4" />
                  {activeStory.viewersCount || 0}{' '}
                  {(activeStory.viewersCount || 0) === 1 ? 'view' : 'views'}
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleToggleLike}
                    className="flex items-center gap-1 hover:opacity-80"
                    aria-label={activeStory.likedByMe ? 'Unlike story' : 'Like story'}
                  >
                    <Heart
                      className={`w-5 h-5 ${activeStory.likedByMe ? 'text-[#ff5a66]' : 'text-white'}`}
                      fill={activeStory.likedByMe ? 'currentColor' : 'none'}
                    />
                    {activeStory.likesCount > 0 && <span>{activeStory.likesCount}</span>}
                  </button>
                  <span className="text-[11px] text-white/70">
                    {activeIndex + 1}/{stories.length}
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Viewers Modal (Owner only) */}
      <Modal
        open={viewersOpen && Boolean(isOwner)}
        onClose={() => setViewersOpen(false)}
        title={`Viewers (${activeStory?.viewers?.length || 0})`}
        size="sm"
      >
        {activeStory?.viewers?.length ? (
          <div className="divide-y divide-[var(--color-border)] max-h-[300px] overflow-y-auto">
            {activeStory.viewers.map((v) => (
              <Link
                key={v._id}
                to={`/profile/${v.username}`}
                onClick={closeViewer}
                className="py-2.5 flex items-center gap-2.5"
              >
                <Avatar user={v} size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-[14px] font-semibold truncate">
                    <span className="truncate">{v.username}</span>
                    {v.verified && <VerifiedBadge size={13} />}
                  </div>
                  <div className="text-[12px] text-[var(--color-text-secondary)] truncate">
                    {v.name}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-[var(--color-text-secondary)] py-4 text-center">
            No views yet.
          </p>
        )}
      </Modal>

      {/* Create Story Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Add to your story"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button disabled={submitting || (!caption.trim() && !imageFile)} onClick={handleCreate}>
              {submitting ? 'Sharing...' : 'Share story'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div
            style={{ background: backdrop }}
            className="relative rounded-[8px] p-5 min-h-[220px] flex items-center justify-center overflow-hidden"
          >
            {imagePreview && (
              <>
                <img
                  src={imagePreview}
                  alt="Story preview"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/35" />
                <button
                  type="button"
                  onClick={() => handleImageSelect(null)}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center z-20"
                  aria-label="Remove photo"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={4}
              maxLength={220}
              placeholder="Write a note"
              className="relative z-10 w-full bg-transparent text-white placeholder:text-white/75 text-[20px] font-semibold text-center resize-none focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-2">
              {BACKDROPS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setBackdrop(color)}
                  style={{ background: color }}
                  aria-label={`Backdrop ${color}`}
                  className={`w-6 h-6 rounded-full border-2 ${
                    backdrop === color ? 'border-[var(--color-text)]' : 'border-transparent'
                  }`}
                />
              ))}
            </div>
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[13px] font-medium">
              <ImageIcon className="w-4 h-4" />
              {imageFile ? 'Change photo' : 'Photo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageSelect(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--color-border)]">
            <span className="text-[13px] font-medium text-[var(--color-text)]">
              Close friends only
            </span>
            <Switch
              checked={closeFriendsOnly}
              onChange={setCloseFriendsOnly}
              label="Close friends only"
            />
          </div>
        </form>
      </Modal>
    </section>
  );
}
