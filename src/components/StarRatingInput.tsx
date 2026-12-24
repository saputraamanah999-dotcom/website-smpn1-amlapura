import { useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from './ui';
import { RATING_LABELS, type RatingFace } from './RatingFaces';

/** Satu bintang besar (bentuk halus, ala Play Store). */
function StarShape({ filled, className }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('h-full w-full', className)} aria-hidden="true">
      <path
        d="M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.45L12 17.44l-5.8 3.06 1.1-6.45-4.7-4.6 6.5-.95z"
        fill={filled ? '#E8B923' : 'none'}
        stroke={filled ? '#B8860B' : '#cbd5e1'}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {filled && (
        <path d="M12 5.4l1.9 3.9 4.3.63-3.1 3.03.73 4.3L12 15.2l-3.83 2.06.73-4.3-3.1-3.03 4.3-.63z" fill="#FFD96B" opacity="0.55" />
      )}
    </svg>
  );
}

type Props = {
  value: RatingFace;
  onChange: (v: RatingFace) => void;
  size?: number;
  disabled?: boolean;
};

/**
 * Rating bintang ala Play Store: TINGGAL PENCET bintang yang diinginkan
 * (1–5). Bintang terisi emas dengan animasi memantul kecil saat dipilih,
 * plus label bahasa Indonesia di bawahnya.
 */
export default function StarRatingInput({ value, onChange, size = 44, disabled }: Props) {
  const [hover, setHover] = useState<RatingFace | 0>(0);
  const shown = hover || value;
  return (
    <div className="flex flex-col items-start gap-1.5" role="radiogroup" aria-label="Pilih rating bintang">
      <div className="flex items-center gap-1.5" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <motion.button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} bintang — ${RATING_LABELS[n as RatingFace]}`}
            disabled={disabled}
            onClick={() => onChange(n as RatingFace)}
            onMouseEnter={() => setHover(n as RatingFace)}
            whileTap={{ scale: 1.25, rotate: -6 }}
            whileHover={{ scale: 1.08 }}
            transition={{ type: 'spring', stiffness: 400, damping: 14 }}
            className={cn(
              'grid place-items-center rounded-xl p-0.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold',
              disabled ? 'opacity-60' : 'cursor-pointer hover:bg-gold/10',
            )}
            style={{ width: size, height: size }}
          >
            <StarShape filled={n <= shown} className={cn(n <= shown ? 'drop-shadow-[0_2px_6px_rgba(232,185,35,0.45)]' : 'opacity-70')} />
          </motion.button>
        ))}
      </div>
      <span className="text-xs font-semibold text-navy">
        {shown ? RATING_LABELS[shown as RatingFace] : 'Belum dipilih'}
        <span className="ml-1 font-normal text-muted">— tinggal pencet bintangnya</span>
      </span>
    </div>
  );
}
