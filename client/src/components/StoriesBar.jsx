import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Eye, Image as ImageIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { api, formatRelativeTime } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';

const GRADIENTS = [
  'linear-gradient(135deg, #FEDA75 0%, #D62976 50%, #4F5BD5 100%)',
  'linear-gradient(135deg, #3797F0 0%, #7C3AED 100%)',
  'linear-gradient(135deg, #FF5F6D 0%, #FFC371 100%)',
  'linear-gradient(135deg, #11998E 0%, #38EF7D 100%)',
  'linear-gradient(135deg, #141E30 0%, #243B55 100%)',
];

export default function StoriesBar() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [stories, setStories] = useState([]);
  const [activeIndex, setActiveIndex] = useState(null);
  const [paused, setPaused] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [caption, setCaption] = useState('');
  const [backdrop, setBackdrop] = useState(GRADIENTS[0]);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeStory = activeIndex !== null ? stories[activeIndex] || null : null;

  useEffect(() => {
    api
      .get('/stories')
      .then(({ data }) => setStories(data.stories || []))
      .catch(() => {});
  }, []);

  const closeViewer = useCallback(() => {
    setActiveIndex(null);
    setPaused(false);
  }, []);

  const goNext = useCallback(() => {
    setActiveIndex((idx) => {
      if (idx === null) return null;
      if (idx + 1 < stories.length) {
        const next = stories[idx + 1];
        if (next) api.post(`/stories/${next._id}/view`).catch(() => {});
        return idx + 1;
      }
      return null;
    });
  }, [stories]);

  const goPrev = useCallback(() => {
    setActiveIndex((idx) => {
      if (idx === null) return null;
      if (idx > 0) return idx - 1;
      return 0;
    });
  }, []);

  // Lock background scroll & keyboard controls for story viewer / creator
  useEffect(() => {
    if (activeIndex === null && !showCreate) return;
    window.__meridianLenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        closeViewer();
        setShowCreate(false);
      } else if (activeIndex !== null) {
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
  }, [activeIndex, showCreate, closeViewer, goNext, goPrev]);

  function handleOpen(index) {
    setActiveIndex(index);
    setPaused(false);
    const story = stories[index];
    if (story) api.post(`/stories/${story._id}/view`).catch(() => {});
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
      if (imageFile) form.append('image', imageFile);
      const { data } = await api.post('/stories', form);
      setStories((prev) => [data.story, ...prev]);
      setCaption('');
      handleImageSelect(null);
      setShowCreate(false);
      showToast('Shared to your story');
    } catch {
      showToast('Could not share story', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mb-6">
      <div className="flex items-start gap-4 overflow-x-auto no-scrollbar py-2 px-1">
        {/* Your Story Circle */}
        <button
          onClick={() => setShowCreate(true)}
          className="flex flex-col items-center gap-1.5 w-[68px] shrink-0 group active:scale-95 transition-transform"
        >
          <div className="relative">
            <Avatar user={user} size="story" />
            <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-ig-blue text-white ring-2 ring-white dark:ring-black flex items-center justify-center group-hover:scale-110 transition-transform">
              <Plus className="w-3.5 h-3.5" strokeWidth={3} />
            </span>
          </div>
          <span className="text-xs text-[#262626] dark:text-[#F5F5F5] truncate w-full text-center">
            Your story
          </span>
        </button>

        {/* Active Story Rings */}
        {stories.map((story, idx) => (
          <motion.button
            key={story._id}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => handleOpen(idx)}
            className="flex flex-col items-center gap-1.5 w-[68px] shrink-0"
          >
            <Avatar user={story.author} size="story" ring />
            <span className="text-xs text-[#262626] dark:text-[#F5F5F5] truncate w-full text-center">
              {story.author?.username}
            </span>
          </motion.button>
        ))}
      </div>

      {/* Fullscreen Story Viewer */}
      <AnimatePresence>
        {activeStory && (
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={closeViewer}
            className="fixed inset-0 bg-[#121212]/95 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <button
              onClick={closeViewer}
              className="fixed top-4 right-5 text-white hover:opacity-80 active:scale-90 transition-all z-30"
              aria-label="Close story"
            >
              <X className="w-7 h-7" />
            </button>

            {activeIndex > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                className="hidden sm:flex fixed left-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center transition-colors z-30"
                aria-label="Previous story"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {activeIndex < stories.length - 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                className="hidden sm:flex fixed right-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center transition-colors z-30"
                aria-label="Next story"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}

            <motion.div
              key={activeStory._id}
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onClick={(e) => {
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                const clickX = e.clientX - rect.left;
                if (clickX < rect.width * 0.35) goPrev();
                else goNext();
              }}
              onPointerDown={() => setPaused(true)}
              onPointerUp={() => setPaused(false)}
              onPointerLeave={() => setPaused(false)}
              style={{ background: activeStory.backdrop || GRADIENTS[0] }}
              className="relative w-full max-w-[390px] h-[680px] max-h-[88vh] rounded-xl overflow-hidden shadow-2xl flex flex-col justify-between p-4 text-white select-none cursor-pointer"
            >
              {/* Multi-segment progress bars */}
              <div className="absolute top-2.5 left-3 right-3 flex gap-1 z-20">
                {stories.map((s, i) => (
                  <div key={s._id} className="flex-1 h-[2.5px] bg-white/30 rounded-full overflow-hidden">
                    {i < activeIndex ? (
                      <div className="h-full w-full bg-white" />
                    ) : i === activeIndex ? (
                      <motion.div
                        key={`${activeStory._id}-${paused}`}
                        initial={{ width: '0%' }}
                        animate={{ width: paused ? '50%' : '100%' }}
                        transition={paused ? { duration: 0 } : { duration: 5.5, ease: 'linear' }}
                        onAnimationComplete={() => {
                          if (!paused) goNext();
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
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/45" />

              <div className="relative z-10 flex items-center gap-2.5 pt-3">
                <Avatar user={activeStory.author} size="sm" />
                <span className="text-sm font-semibold">{activeStory.author?.username}</span>
                <span className="text-xs text-white/75">
                  {formatRelativeTime(activeStory.createdAt)}
                </span>
                {paused && (
                  <span className="ml-auto text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-black/40">
                    Paused
                  </span>
                )}
              </div>

              <div className="relative z-10 my-auto px-4 text-center">
                <p className="text-2xl font-bold leading-snug drop-shadow">{activeStory.caption}</p>
              </div>

              <div className="relative z-10 flex items-center justify-between text-xs text-white/85">
                <span className="flex items-center gap-1.5">
                  <Eye className="w-4 h-4" />
                  {(activeStory.viewers?.length || 0) + 1} views
                </span>
                <span className="text-[11px] text-white/60">
                  {activeIndex + 1} / {stories.length}
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Story Modal */}
      <AnimatePresence>
        {showCreate && (
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCreate(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleCreate}
              className="w-full max-w-sm bg-white dark:bg-[#262626] rounded-xl overflow-hidden shadow-2xl border border-ig-border dark:border-ig-darkBorder"
            >
              <div className="px-4 py-3 border-b border-ig-border dark:border-ig-darkBorder flex items-center justify-between">
                <span className="font-semibold text-sm">Add to your story</span>
                <button type="button" onClick={() => setShowCreate(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 space-y-4">
                <div
                  style={{ background: backdrop }}
                  className="relative rounded-xl p-5 min-h-[220px] flex items-center justify-center overflow-hidden"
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
                    placeholder="Share a quick moment..."
                    className="relative z-10 w-full bg-transparent text-white placeholder:text-white/75 text-xl font-semibold text-center resize-none focus:outline-none drop-shadow"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex gap-2">
                    {GRADIENTS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setBackdrop(g)}
                        style={{ background: g }}
                        className={`w-6 h-6 rounded-full border-2 transition-transform ${
                          backdrop === g
                            ? 'border-black dark:border-white scale-110'
                            : 'border-transparent hover:scale-105'
                        }`}
                      />
                    ))}
                  </div>
                  <label className="ig-btn-gray text-xs cursor-pointer">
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

                <button type="submit" disabled={submitting} className="ig-btn-blue w-full py-2">
                  {submitting ? 'Sharing...' : 'Share to story'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
