import { useEffect, useState, type ReactNode } from 'react';

interface OptimizedImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallback: ReactNode;
  eager?: boolean;
}

type LoadStatus = 'loading' | 'loaded' | 'error';

/**
 * Lazy-loaded image with a shimmer placeholder and graceful fallback.
 * The parent element should be `position: relative` so the skeleton overlays correctly.
 */
export function OptimizedImage({ src, alt, className = '', fallback, eager = false }: OptimizedImageProps) {
  const [status, setStatus] = useState<LoadStatus>(src ? 'loading' : 'error');

  useEffect(() => {
    setStatus(src ? 'loading' : 'error');
  }, [src]);

  if (!src || status === 'error') return <>{fallback}</>;

  return (
    <>
      {status === 'loading' && <span className="skeleton pointer-events-none absolute inset-0 z-0" aria-hidden="true" />}
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
        className={`${className} transition-[opacity,transform,filter] duration-500 ${status === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
}
