import { useEffect, useRef, useState } from 'react';

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReduced(e.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

/**
 * Lightweight scrolled-state hook that only triggers state updates when crossing threshold.
 */
export function useScrolledHeader(threshold = 28) {
  const [scrolled, setScrolled] = useState(() => (typeof window !== 'undefined' ? window.scrollY > threshold : false));

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let rafId = 0;
    const check = () => {
      rafId = 0;
      const next = window.scrollY > threshold;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, [threshold]);

  return scrolled;
}

/**
 * Scroll-reveal editorial wrapper with progressive enhancement.
 * Never leaves content hidden if IntersectionObserver or motion is unavailable.
 */
export function Reveal({
  as: Tag = 'div',
  children,
  className = '',
  delay = 0,
  variant = 'up',
  style,
  ...rest
}) {
  const ref = useRef(null);
  const reduced = usePrefersReducedMotion();
  const [state, setState] = useState('visible'); // 'armed' | 'visible'

  useEffect(() => {
    if (reduced || typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setState('visible');
      return undefined;
    }

    const node = ref.current;
    if (!node) return undefined;

    const rect = node.getBoundingClientRect();
    // If already within or above the visible viewport on mount, reveal immediately without flash
    if (rect.top < window.innerHeight * 0.94) {
      setState('visible');
      return undefined;
    }

    setState('armed');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            setState('visible');
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced]);

  const mergedStyle = delay > 0 ? { ...style, '--reveal-delay': `${delay}ms` } : style;
  const classes = `reveal-block reveal-${variant} is-${state}${className ? ` ${className}` : ''}`;

  return (
    <Tag ref={ref} className={classes} style={mergedStyle} {...rest}>
      {children}
    </Tag>
  );
}
