import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Icon from './Icon';
import { cn } from './ui';

type Props = {
  children: ReactNode;
  /** Width of each slide. Default: ~1.15 cards on phones, 3–4 cards on desktop. */
  itemClass?: string;
  ariaLabel?: string;
  className?: string;
};

/**
 * Horizontal scroll-snap carousel. Only this container scrolls — the page never
 * shifts sideways. Phones show a peek of the next card (~1.15), desktop shows
 * 3–4 cards with prev/next buttons. Keyboard users can focus the track and use
 * arrow keys (native scroll container).
 */
export default function Carousel({ children, itemClass = 'w-[86%] sm:w-[47%] lg:w-[31.5%] xl:w-[23.5%]', ariaLabel, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const t = setTimeout(update, 350);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      clearTimeout(t);
    };
  }, [update, children]);

  const scrollByDir = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(260, el.clientWidth * 0.85), behavior: 'smooth' });
  };

  const items = Children.toArray(children).filter(Boolean);

  return (
    <div className={cn('relative', className)}>
      <div
        ref={ref}
        className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-1 pb-2"
        role="region"
        aria-label={ariaLabel || 'Daftar dapat digeser ke samping'}
        tabIndex={0}
      >
        {items.map((child, i) => (
          <div key={i} className={cn('shrink-0 snap-start', itemClass)}>
            {child}
          </div>
        ))}
      </div>
      <div className="mt-2 hidden items-center justify-end gap-2 sm:flex">
        <button
          type="button"
          onClick={() => scrollByDir(-1)}
          disabled={!canLeft}
          aria-label="Geser ke kiri"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-navy shadow-sm transition-colors hover:bg-softblue disabled:opacity-35"
        >
          <Icon name="chevron-left" className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => scrollByDir(1)}
          disabled={!canRight}
          aria-label="Geser ke kanan"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-navy shadow-sm transition-colors hover:bg-softblue disabled:opacity-35"
        >
          <Icon name="chevron-right" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
