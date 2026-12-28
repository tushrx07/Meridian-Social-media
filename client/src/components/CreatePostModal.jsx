import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Image as ImageIcon,
  X,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MapPin,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import { Button, IconButton, Switch } from './ui';

const DRAFT_KEY = 'meridian_composer_draft';
const ASPECTS = [
  { key: 'original', label: 'Original', cls: 'aspect-auto max-h-[380px] object-contain' },
  { key: '1:1', label: '1:1', cls: 'aspect-square object-cover' },
  { key: '4:5', label: '4:5', cls: 'aspect-[4/5] object-cover' },
];

export default function CreatePostModal({ open, onClose, onCreated }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [content, setContent] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
      return saved.content || '';
    } catch {
      return '';
    }
  });
  const [location, setLocation] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
      return saved.location || '';
    } catch {
      return '';
    }
  });
  const [commentsDisabled, setCommentsDisabled] = useState(false);
  const [hideLikes, setHideLikes] = useState(false);
  const [aspect, setAspect] = useState('original');
  const [items, setItems] = useState([]); // { id, file, url, type, alt }
  const [activeIdx, setActiveIdx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const abortRef = useRef(null);

  // Persist caption & location draft
  useEffect(() => {
    if (!content && !location) {
      localStorage.removeItem(DRAFT_KEY);
    } else {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ content, location }));
    }
  }, [content, location]);

  const clearMedia = useCallback(() => {
    setItems((prev) => {
      prev.forEach((it) => URL.revokeObjectURL(it.url));
      return [];
    });
    setActiveIdx(0);
  }, []);

  const closeModal = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setSubmitting(false);
    setProgress(0);
    setDragging(false);
    onClose?.();
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    window.__meridianLenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e) {
      if (e.key === 'Escape') closeModal();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      window.__meridianLenis?.start();
    };
  }, [open, closeModal]);

  function addFiles(fileList) {
    const valid = Array.from(fileList || []).filter(
      (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
    );
    if (valid.length === 0) return;

    setItems((prev) => {
      const remaining = Math.max(0, 10 - prev.length);
      const next = valid.slice(0, remaining).map((file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        url: URL.createObjectURL(file),
        type: file.type.startsWith('video/') ? 'video' : 'image',
        alt: '',
      }));
      return [...prev, ...next];
    });
  }

  function removeItem(idx) {
    setItems((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.url);
      const next = prev.filter((_it, i) => i !== idx);
      setActiveIdx((cur) => Math.max(0, Math.min(cur, next.length - 1)));
      return next;
    });
  }

  function moveItem(idx, dir) {
    setItems((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      setActiveIdx(nextIdx);
      return copy;
    });
  }

  function updateAlt(idx, value) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, alt: value } : it)));
  }

  async function handleSubmit(e) {
    e?.preventDefault?.();
    if (!content.trim() && items.length === 0) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setSubmitting(true);
    setProgress(0);

    try {
      const form = new FormData();
      form.append('content', content.trim());
      form.append('location', location.trim());
      form.append('category', items.length > 0 ? 'Visual' : 'Dispatch');
      form.append('commentsDisabled', String(commentsDisabled));
      form.append('hideLikes', String(hideLikes));
      form.append('altTexts', JSON.stringify(items.map((it) => it.alt)));
      items.forEach((it) => form.append('media', it.file));

      const { data } = await api.post('/posts', form, {
        signal: controller.signal,
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      });

      window.dispatchEvent(new CustomEvent('meridian:post-created', { detail: data.post }));
      onCreated?.(data.post);
      setContent('');
      setLocation('');
      setCommentsDisabled(false);
      setHideLikes(false);
      clearMedia();
      localStorage.removeItem(DRAFT_KEY);
      closeModal();
    } catch (err) {
      if (err.code === 'ERR_CANCELED') {
        showToast('Upload cancelled');
      } else {
        showToast(
          err.response?.data?.error?.message || "Couldn't publish post. Check your connection.",
          'error'
        );
      }
    } finally {
      abortRef.current = null;
      setSubmitting(false);
      setProgress(0);
    }
  }

  const currentItem = items[activeIdx] || null;
  const activeAspect = ASPECTS.find((a) => a.key === aspect) || ASPECTS[0];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={closeModal}
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
        >
          <motion.form
            role="dialog"
            aria-modal="true"
            aria-label="Create new post"
            initial={{ scale: 0.98, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.98, opacity: 0, y: 16 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="w-full sm:max-w-[780px] bg-[var(--color-bg)] border border-[var(--color-border)] rounded-t-[12px] sm:rounded-[12px] shadow-floating overflow-hidden max-h-[92vh] flex flex-col"
          >
            {/* Header */}
            <div className="h-12 px-3 border-b border-[var(--color-border)] flex items-center justify-between shrink-0">
              <IconButton label="Close" size="sm" onClick={closeModal}>
                <ArrowLeft className="w-5 h-5" strokeWidth={1.75} />
              </IconButton>
              <span className="text-[15px] font-semibold">Create post</span>
              {submitting ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => abortRef.current?.abort()}
                >
                  Cancel
                </Button>
              ) : (
                <Button
                  type="submit"
                  size="sm"
                  disabled={!content.trim() && items.length === 0}
                >
                  Share
                </Button>
              )}
            </div>

            {submitting && (
              <div className="h-1 bg-[var(--color-bg-hover)] w-full overflow-hidden">
                <div
                  className="h-full bg-[var(--color-accent)] transition-all duration-150"
                  style={{ width: `${Math.max(progress, 8)}%` }}
                />
              </div>
            )}

            {/* Split Body */}
            <div className="flex flex-col md:grid md:grid-cols-12 flex-1 overflow-y-auto scroll-contain">
              {/* Left Media Stage */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  addFiles(e.dataTransfer.files);
                }}
                className={`md:col-span-7 shrink-0 flex flex-col items-center justify-center p-4 min-h-[220px] md:min-h-[420px] border-b md:border-b-0 md:border-r border-[var(--color-border)] transition-colors ${
                  dragging ? 'bg-[var(--color-accent-subtle)]' : 'bg-[var(--color-bg-subtle)]'
                }`}
              >
                {currentItem ? (
                  <div className="w-full space-y-3">
                    <div className="relative flex items-center justify-center bg-black/5 dark:bg-black/40 rounded-[8px] overflow-hidden max-h-[380px]">
                      {currentItem.type === 'video' ? (
                        <video
                          src={currentItem.url}
                          controls
                          className="w-full max-h-[380px] object-contain"
                        />
                      ) : (
                        <img
                          src={currentItem.url}
                          alt={currentItem.alt || 'Preview'}
                          className={`w-full ${activeAspect.cls}`}
                        />
                      )}

                      <button
                        type="button"
                        aria-label="Remove media"
                        onClick={() => removeItem(activeIdx)}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      {items.length > 1 && (
                        <>
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-[4px] bg-black/65 text-white text-[12px]">
                            {activeIdx + 1} / {items.length}
                          </span>
                          {activeIdx > 0 && (
                            <button
                              type="button"
                              aria-label="Previous item"
                              onClick={() => setActiveIdx((i) => i - 1)}
                              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                          )}
                          {activeIdx < items.length - 1 && (
                            <button
                              type="button"
                              aria-label="Next item"
                              onClick={() => setActiveIdx((i) => i + 1)}
                              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    {/* Controls row: crop, reorder, add more */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {currentItem.type === 'image' &&
                          ASPECTS.map((a) => (
                            <button
                              key={a.key}
                              type="button"
                              onClick={() => setAspect(a.key)}
                              className={`px-2 py-1 rounded-[4px] text-[12px] font-medium transition-colors ${
                                aspect === a.key
                                  ? 'bg-[var(--color-text)] text-[var(--color-bg)]'
                                  : 'bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)]'
                              }`}
                            >
                              {a.label}
                            </button>
                          ))}
                      </div>

                      <div className="flex items-center gap-1">
                        {items.length > 1 && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={activeIdx === 0}
                              onClick={() => moveItem(activeIdx, -1)}
                            >
                              Move left
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={activeIdx === items.length - 1}
                              onClick={() => moveItem(activeIdx, 1)}
                            >
                              Move right
                            </Button>
                          </>
                        )}
                        {items.length < 10 && (
                          <label className="inline-flex items-center h-8 px-3 rounded-[8px] text-[13px] font-medium bg-[var(--color-bg-hover)] text-[var(--color-text)] hover:bg-[var(--color-border)] cursor-pointer">
                            Add more
                            <input
                              type="file"
                              accept="image/*,video/mp4,video/webm,video/quicktime"
                              multiple
                              className="hidden"
                              onChange={(e) => addFiles(e.target.files)}
                            />
                          </label>
                        )}
                      </div>
                    </div>

                    {/* Alt text */}
                    <input
                      value={currentItem.alt}
                      onChange={(e) => updateAlt(activeIdx, e.target.value)}
                      maxLength={300}
                      placeholder="Write alt text for accessibility"
                      aria-label="Alt text"
                      className="w-full h-9 px-3 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-bg)] text-[13px] focus:outline-none focus:border-[var(--color-border-strong)]"
                    />
                  </div>
                ) : (
                  <div className="text-center space-y-3 py-6">
                    <ImageIcon
                      className="w-12 h-12 mx-auto text-[var(--color-text-secondary)]"
                      strokeWidth={1.3}
                    />
                    <div className="text-[15px] font-medium">
                      {dragging ? 'Drop photos or video here' : 'Drag photos or video here'}
                    </div>
                    <label className="inline-flex items-center justify-center h-9 px-4 rounded-[8px] text-[14px] font-medium bg-[var(--color-accent)] text-[var(--color-text-inverse)] hover:bg-[var(--color-accent-hover)] cursor-pointer transition-colors">
                      Select from device
                      <input
                        type="file"
                        accept="image/*,video/mp4,video/webm,video/quicktime"
                        multiple
                        className="hidden"
                        onChange={(e) => addFiles(e.target.files)}
                      />
                    </label>
                    <p className="text-[12px] text-[var(--color-text-secondary)]">
                      Up to 10 photos, or a short video (MP4/WebM). You can also post text only.
                    </p>
                  </div>
                )}
              </div>

              {/* Right Caption & Options Column */}
              <div className="md:col-span-5 p-4 flex flex-col gap-4">
                <div className="flex items-center gap-2.5">
                  <Avatar user={user} size="sm" />
                  <span className="text-[14px] font-semibold">{user?.username}</span>
                </div>

                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={6}
                  maxLength={2200}
                  placeholder="Write a caption"
                  aria-label="Caption"
                  className="w-full bg-transparent text-[14px] leading-relaxed resize-none focus:outline-none placeholder:text-[var(--color-text-secondary)]"
                />

                <div className="text-[12px] text-[var(--color-text-secondary)] text-right border-b border-[var(--color-border)] pb-3">
                  {content.length} / 2,200
                </div>

                <div className="flex items-center gap-2 border-b border-[var(--color-border)] pb-3">
                  <MapPin className="w-4 h-4 text-[var(--color-text-secondary)] shrink-0" />
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    maxLength={80}
                    placeholder="Add location"
                    aria-label="Location"
                    className="flex-1 bg-transparent text-[14px] focus:outline-none placeholder:text-[var(--color-text-secondary)]"
                  />
                </div>

                <div className="space-y-3">
                  <Switch
                    checked={commentsDisabled}
                    onChange={setCommentsDisabled}
                    label="Turn off comments"
                  />
                  <Switch
                    checked={hideLikes}
                    onChange={setHideLikes}
                    label="Hide like count"
                  />
                </div>
              </div>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
