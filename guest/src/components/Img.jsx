import { useEffect, useRef, useState } from 'react';
import { cn } from '../lib/cn';
import { canOptimize, imgUrl, srcSetOf } from '../lib/img';

const FULL = '(max-width: 430px) 100vw, 430px';

/**
 * Photo with a responsive srcset, lazy loading and a soft fade-in once decoded.
 * If the optimizer fails the original URL is tried once; if that fails too the image hides
 * (the parent keeps its placeholder — no broken-image icon).
 */
export function Img({ src, sizes = FULL, eager = false, className, alt = '', ...rest }) {
  const ref = useRef(null);
  const [state, setState] = useState('loading'); // loading | loaded | original | failed
  const optimized = canOptimize(src) && state !== 'original' && state !== 'failed';

  useEffect(() => { setState('loading'); }, [src]);
  useEffect(() => {
    const el = ref.current;
    if (el?.complete && el.naturalWidth) setState((s) => (s === 'loading' ? 'loaded' : s));
  }, [src]);

  if (!src || state === 'failed') return null;
  return (
    <img
      ref={ref}
      src={optimized ? imgUrl(src, 640) : src}
      srcSet={optimized ? srcSetOf(src) : undefined}
      sizes={optimized ? sizes : undefined}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      onLoad={() => setState('loaded')}
      onError={() => setState(optimized ? 'original' : 'failed')}
      className={cn(
        'motion-safe:transition-[opacity,transform] motion-safe:duration-500 motion-safe:ease-out',
        state === 'loaded' ? 'scale-100 opacity-100' : 'scale-[1.03] opacity-0',
        className,
      )}
      {...rest}
    />
  );
}
