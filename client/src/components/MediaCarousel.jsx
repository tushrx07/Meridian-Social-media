import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Volume2, VolumeX, Play } from 'lucide-react';
import SmoothImage from './SmoothImage';

export function VideoPlayer({ src, alt = '', className = '' }) {
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);

  function togglePlay() {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPaused(false);
    } else {
      el.pause();
      setPaused(true);
    }
  }

  function toggleMute(e) {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
  }

  return (
    <div
      onClick={togglePlay}
      className={`relative bg-[var(--color-bg-subtle)] select-none cursor-pointer ${className}`}
    >
      <video
        ref={videoRef}
        src={src}
        aria-label={alt || 'Video'}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        className="w-full max-h-[585px] object-contain bg-black"
      />
      {paused && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
          <div className="w-12 h-12 rounded-full bg-black/60 text-white flex items-center justify-center">
            <Play className="w-6 h-6 ml-0.5" fill="currentColor" />
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? 'Unmute video' : 'Mute video'}
        className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
      >
        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </button>
    </div>
  );
}

export default function MediaCarousel({ post, onDoubleClick }) {
  const [index, setIndex] = useState(0);

  const items =
    post.media && post.media.length > 0
      ? post.media
      : post.image
      ? [{ url: post.image, type: 'image', alt: 'Post image' }]
      : [];

  if (items.length === 0) {
    return (
      <div
        onDoubleClick={onDoubleClick}
        className="min-h-[260px] rounded-[8px] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-8 flex items-center justify-center text-center select-none cursor-pointer"
      >
        <p className="text-[var(--color-text)] text-[18px] leading-relaxed max-w-md whitespace-pre-wrap">
          {post.content}
        </p>
      </div>
    );
  }

  const current = items[Math.min(index, items.length - 1)];

  return (
    <div
      onDoubleClick={onDoubleClick}
      className="relative rounded-[8px] overflow-hidden border border-[var(--color-border)] bg-[var(--color-bg-subtle)] select-none"
    >
      {current.type === 'video' ? (
        <VideoPlayer src={current.url} alt={current.alt} />
      ) : (
        <SmoothImage
          src={current.url}
          alt={current.alt || post.content?.slice(0, 80) || 'Post media'}
          wrapperClassName="w-full min-h-[260px]"
          className="w-full max-h-[585px] object-cover"
        />
      )}

      {items.length > 1 && (
        <>
          <div className="absolute top-3 right-3 px-2 py-0.5 rounded-[4px] bg-black/65 text-white text-[12px] font-medium">
            {index + 1} / {items.length}
          </div>

          {index > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIndex((i) => Math.max(0, i - 1));
              }}
              aria-label="Previous media"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          {index < items.length - 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIndex((i) => Math.min(items.length - 1, i + 1));
              }}
              aria-label="Next media"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}

          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            {items.map((_item, i) => (
              <button
                key={i}
                type="button"
                aria-label={`View media ${i + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setIndex(i);
                }}
                className={`w-1.5 h-1.5 rounded-full transition-colors ${
                  i === index ? 'bg-white' : 'bg-white/45'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
