import { useState } from 'react';

export default function SmoothImage({
  src,
  alt = '',
  className = '',
  wrapperClassName = '',
  eager = false,
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-black/5 dark:bg-white/5 ${wrapperClassName}`}>
      {!loaded && (
        <div className="absolute inset-0 shimmer-bg pointer-events-none" aria-hidden="true" />
      )}
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`transition-opacity duration-300 ease-out ${
          loaded ? 'opacity-100' : 'opacity-0'
        } ${className}`}
      />
    </div>
  );
}
