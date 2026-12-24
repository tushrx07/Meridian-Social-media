import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Image as ImageIcon, X, ArrowLeft } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';

export default function CreatePostModal({ open, onClose, onCreated }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [content, setContent] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const attachFile = useCallback((file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setImageFile(file);
  }, []);

  const resetAndClose = useCallback(() => {
    setContent('');
    setImageFile(null);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setDragging(false);
    onClose?.();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    window.__meridianLenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e) {
      if (e.key === 'Escape') resetAndClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      window.__meridianLenis?.start();
    };
  }, [open, resetAndClose]);

  function handleFile(e) {
    attachFile(e.target.files?.[0]);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    attachFile(e.dataTransfer.files?.[0]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!content.trim() && !imageFile) return;
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('content', content.trim());
      form.append('category', imageFile ? 'Visual' : 'Dispatch');
      if (imageFile) form.append('image', imageFile);
      const { data } = await api.post('/posts', form);
      window.dispatchEvent(new CustomEvent('meridian:post-created', { detail: data.post }));
      onCreated?.(data.post);
      showToast('Post shared');
      resetAndClose();
    } catch {
      showToast('Could not publish post', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={resetAndClose}
          className="fixed inset-0 bg-black/65 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <button
            onClick={resetAndClose}
            className="fixed top-4 right-4 text-white hover:opacity-80 active:scale-90 transition-all"
            aria-label="Close"
          >
            <X className="w-7 h-7" />
          </button>

          <motion.form
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="w-full max-w-[740px] bg-white dark:bg-[#262626] rounded-xl overflow-hidden shadow-2xl border border-ig-border dark:border-ig-darkBorder"
          >
            {/* Header */}
            <div className="h-11 px-4 border-b border-ig-border dark:border-ig-darkBorder flex items-center justify-between">
              <button
                type="button"
                onClick={resetAndClose}
                className="text-sm text-[#262626] dark:text-white hover:opacity-70 transition-opacity"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <span className="text-[16px] font-semibold">Create new post</span>
              <button
                type="submit"
                disabled={submitting || (!content.trim() && !imageFile)}
                className="text-sm font-semibold text-ig-blue hover:text-ig-blueHover disabled:opacity-40 transition-colors"
              >
                {submitting ? 'Sharing...' : 'Share'}
              </button>
            </div>

            {/* Split Body */}
            <div className="grid md:grid-cols-12 min-h-[420px]">
              {/* Left Media Stage with Drag & Drop */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`md:col-span-7 flex flex-col items-center justify-center p-6 border-b md:border-b-0 md:border-r border-ig-border dark:border-ig-darkBorder relative transition-colors ${
                  dragging
                    ? 'bg-ig-blue/10 dark:bg-ig-blue/15'
                    : 'bg-[#FAFAFA] dark:bg-black'
                }`}
              >
                {preview ? (
                  <div className="relative w-full h-full flex items-center justify-center">
                    <img
                      src={preview}
                      alt="Preview"
                      className="max-h-[400px] w-full object-contain rounded"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(preview);
                        setImageFile(null);
                        setPreview('');
                      }}
                      className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="text-center space-y-4">
                    <ImageIcon
                      className={`w-16 h-16 mx-auto stroke-[1.2] transition-transform ${
                        dragging ? 'text-ig-blue scale-110' : 'text-[#262626] dark:text-white'
                      }`}
                    />
                    <div className="text-xl font-normal">
                      {dragging ? 'Drop photo to upload' : 'Drag photos here'}
                    </div>
                    <label className="ig-btn-blue cursor-pointer">
                      Select from computer
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFile}
                      />
                    </label>
                    <p className="text-xs text-ig-muted dark:text-ig-darkMuted">
                      Or write a text post on the right and click Share.
                    </p>
                  </div>
                )}
              </div>

              {/* Right Caption Column */}
              <div className="md:col-span-5 p-4 flex flex-col">
                <div className="flex items-center gap-2.5 mb-3">
                  <Avatar user={user} size="sm" />
                  <span className="text-sm font-semibold">{user?.username}</span>
                </div>

                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={8}
                  maxLength={2200}
                  placeholder="Write a caption... Use #hashtags to discover posts"
                  className="flex-1 w-full bg-transparent text-sm resize-none focus:outline-none placeholder:text-ig-muted dark:placeholder:text-ig-darkMuted"
                />

                <div className="pt-3 border-t border-ig-border dark:border-ig-darkBorder flex items-center justify-between text-xs text-ig-muted">
                  <span>{content.length}/2,200</span>
                  <span>MongoDB Atlas</span>
                </div>
              </div>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
