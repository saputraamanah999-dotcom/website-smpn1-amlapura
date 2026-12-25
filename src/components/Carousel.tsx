import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Icon from './Icon';
import { cn } from './ui';
import { useMediaQuery } from '../lib/hooks';

type Props = {
  children: ReactNode;
  /** Width of each slide. Default: ~1.15 cards on phones, 3–4 cards on desktop. */
  itemClass?: string;
  ariaLabel?: string;
  className?: string;
  /** Bila aktif, klik gambar pada slide membuka pratinjau penuh (lightbox). */
  zoomable?: boolean;
  /** Interval autoplay dalam milidetik. 0 = nonaktif. Default 5500. */
  autoPlay?: number;
};

type ZoomState = { src: string; alt: string } | null;

/**
 * Overlay pratinjau gambar gaya iOS glass: latar gelap blur, gambar object-contain,
 * tombol X, tutup dengan ESC atau klik di luar gambar.
 */
export function Lightbox({ src, alt = '', onClose }: { src: string; alt?: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau gambar"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup pratinjau"
        className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white shadow-lg backdrop-blur transition-colors hover:bg-white/25"
      >
        <Icon name="x" className="h-5 w-5" />
      </button>
      <figure className="flex max-h-full flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="max-h-[82vh] max-w-full select-none rounded-2xl object-contain shadow-2xl ring-1 ring-white/20"
        />
        {alt && (
          <figcaption className="max-w-xl truncate rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-[13px] text-white/85 backdrop-blur">
            {alt}
          </figcaption>
        )}
      </figure>
    </div>
  );
}

/**
 * Carousel geser-samping berbasis transform: trek digeser dengan translateX
 * (transisi 0.5s cubic-bezier(0.22,1,0.36,1)), swipe/sentuh tetap berfungsi,
 * dilengkapi titik indikator (dots), tombol panah, pratinjau zoom opsional,
 * dan autoplay yang berhenti sementara saat disentuh/di-hover.
 */
export default function Carousel({
  children,
  itemClass = 'w-[86%] sm:w-[47%] lg:w-[31.5%] xl:w-[23.5%]',
  ariaLabel,
  className,
  zoomable = false,
  autoPlay = 5500,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [zoom, setZoom] = useState<ZoomState>(null);
  const [paused, setPaused] = useState(false);
  const indexRef = useRef(0);
  const offsetRef = useRef(0);
  const metrics = useRef<{ offsets: number[]; max: number }>({ offsets: [], max: 0 });
  const drag = useRef<{ id: number; startX: number; startOffset: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const touchTimer = useRef<number | null>(null);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  const items = Children.toArray(children).filter(Boolean);
  const count = items.length;

  const applyOffset = useCallback((i: number) => {
    const { offsets, max } = metrics.current;
    const next = Math.min(Math.max(offsets[i] ?? 0, 0), max);
    offsetRef.current = next;
    setOffset(next);
  }, []);

  const goTo = useCallback((i: number) => {
    const c = Math.min(Math.max(i, 0), Math.max(0, count - 1));
    indexRef.current = c;
    setIndex(c);
    applyOffset(c);
  }, [count, applyOffset]);

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const kids = Array.from(track.children).filter((k): k is HTMLElement => k instanceof HTMLElement);
    const base = kids.length ? kids[0].offsetLeft : 0;
    const offsets = kids.map((k) => k.offsetLeft - base);
    const max = Math.max(0, track.scrollWidth - track.clientWidth);
    metrics.current = { offsets, max };
    const c = Math.min(indexRef.current, Math.max(0, kids.length - 1));
    indexRef.current = c;
    setIndex(c);
    applyOffset(c);
  }, [applyOffset]);

  useEffect(() => {
    measure();
    const track = trackRef.current;
    if (!track) return;
    const ro = new ResizeObserver(measure);
    ro.observe(track);
    window.addEventListener('resize', measure);
    const t = window.setTimeout(measure, 450);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      window.clearTimeout(t);
    };
  }, [measure, count, children]);

  // Autoplay: berhenti saat hover, fokus, sentuhan, seret, pratinjau zoom, atau reduce-motion.
  useEffect(() => {
    if (!autoPlay || reduceMotion || count < 2 || paused || dragging || zoom) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      goTo(indexRef.current + 1 >= count ? 0 : indexRef.current + 1);
    }, Math.max(2000, autoPlay));
    return () => window.clearInterval(id);
  }, [autoPlay, reduceMotion, count, paused, dragging, zoom, goTo]);

  useEffect(() => () => { if (touchTimer.current) window.clearTimeout(touchTimer.current); }, []);

  const pauseAuto = () => {
    if (touchTimer.current) { window.clearTimeout(touchTimer.current); touchTimer.current = null; }
    setPaused(true);
  };
  const resumeAutoSoon = () => {
    if (touchTimer.current) window.clearTimeout(touchTimer.current);
    touchTimer.current = window.setTimeout(() => { setPaused(false); touchTimer.current = null; }, 5000);
  };

  /* ------------------------------ Swipe / pointer ------------------------------ */
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (count < 2) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressClick.current = false;
    drag.current = { id: e.pointerId, startX: e.clientX, startOffset: offsetRef.current, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.startX;
    if (!d.moved) {
      if (Math.abs(dx) < 8) return;
      d.moved = true;
      setDragging(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    const { max } = metrics.current;
    const next = Math.min(Math.max(d.startOffset - dx, -40), max + 40); // sedikit rubber-band
    offsetRef.current = next;
    setOffset(next);
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!d.moved) return;
    const dx = e.clientX - d.startX;
    const viewport = trackRef.current?.clientWidth || 1;
    const threshold = Math.max(56, viewport * 0.16);
    let next = indexRef.current;
    if (dx <= -threshold) next = indexRef.current + 1;
    else if (dx >= threshold) next = indexRef.current - 1;
    suppressClick.current = true;
    setDragging(false);
    goTo(next);
  };

  /* --------------------------- Klik: zoom gambar opsional --------------------------- */
  const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClick.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClick.current = false;
      return;
    }
    if (!zoomable) return;
    const img = (e.target as HTMLElement).closest('img');
    if (!img || !trackRef.current?.contains(img)) return;
    e.preventDefault();
    e.stopPropagation();
    setZoom({ src: img.currentSrc || img.getAttribute('src') || '', alt: img.alt || '' });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(indexRef.current + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(indexRef.current - 1); }
    else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
    else if (e.key === 'End') { e.preventDefault(); goTo(count - 1); }
  };

  if (count === 0) return null;

  const canLeft = index > 0;
  const canRight = index < count - 1;

  return (
    <div
      className={cn('relative', className)}
      onMouseEnter={pauseAuto}
      onMouseLeave={resumeAutoSoon}
      onFocus={pauseAuto}
      onBlur={resumeAutoSoon}
    >
      <div className="overflow-x-clip">
        <div
          ref={trackRef}
          className={cn(
            'relative flex touch-pan-y select-none gap-4',
            !dragging && 'transition-transform duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]'
          )}
          style={{ transform: `translate3d(${-offset}px, 0, 0)` }}
          role="region"
          aria-roledescription="carousel"
          aria-label={ariaLabel || 'Daftar dapat digeser ke samping'}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={onClickCapture}
          onDragStart={(e) => e.preventDefault()}
        >
          {items.map((child, i) => (
            <div key={i} className={cn('shrink-0', itemClass)}>
              {child}
            </div>
          ))}
        </div>
      </div>

      {count > 1 && (
        <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => goTo(indexRef.current - 1)}
            disabled={!canLeft}
            aria-label="Geser ke kiri"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white text-navy shadow-sm transition-colors hover:bg-softblue disabled:opacity-35"
          >
            <Icon name="chevron-left" className="h-4 w-4" />
          </button>
          <div className="flex items-center justify-center gap-1.5 py-2" role="tablist" aria-label="Pilih slide">
            {items.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Ke slide ${i + 1}`}
                onClick={() => goTo(i)}
                className={cn(
                  'h-2 rounded-full transition-all duration-300',
                  i === index ? 'w-6 bg-navy' : 'w-2 bg-navy/25 hover:bg-navy/50'
                )}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => goTo(indexRef.current + 1)}
            disabled={!canRight}
            aria-label="Geser ke kanan"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white text-navy shadow-sm transition-colors hover:bg-softblue disabled:opacity-35"
          >
            <Icon name="chevron-right" className="h-4 w-4" />
          </button>
        </div>
      )}

      {zoom && <Lightbox src={zoom.src} alt={zoom.alt} onClose={() => setZoom(null)} />}
    </div>
  );
}
