/* eslint-disable react-refresh/only-export-components */
import { useId } from 'react';
import { cn } from './ui';

export type RatingFace = 1 | 2 | 3 | 4 | 5;

export const RATING_LABELS: Record<RatingFace, string> = {
  5: 'Sangat Baik',
  4: 'Baik',
  3: 'Cukup',
  2: 'Kurang',
  1: 'Sangat Kurang',
};

type FaceProps = { size?: number; uid: string };

function Star({ cx, cy, r = 4.6 }: { cx: number; cy: number; r?: number }) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${(cx + Math.cos(ang) * rad).toFixed(2)},${(cy + Math.sin(ang) * rad).toFixed(2)}`);
  }
  return <polygon points={pts.join(' ')} fill="#E8B923" stroke="#7A4A00" strokeWidth="0.7" strokeLinejoin="round" />;
}

function Sparkle({ x, y, s = 1, delay = '0s' }: { x: number; y: number; s?: number; delay?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="face-sparkle" style={{ animationDelay: delay, transformOrigin: '0px 0px' }}>
        <path d="M0 -5.5 1.3 -1.3 5.5 0 1.3 1.3 0 5.5 -1.3 1.3 -5.5 0 -1.3 -1.3Z" fill="#FFE27A" stroke="#C8362D" strokeWidth="0.45" />
      </g>
    </g>
  );
}

function FaceBase({ uid, children }: { uid: string; children: React.ReactNode }) {
  return (
    <>
      <circle cx="32" cy="32" r="26" fill={`url(#face-${uid})`} />
      <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(120,70,0,0.16)" strokeWidth="1.2" />
      <ellipse cx="20" cy="37" rx="4.2" ry="2.5" fill="#FF8A80" opacity="0.45" />
      <ellipse cx="44" cy="37" rx="4.2" ry="2.5" fill="#FF8A80" opacity="0.45" />
      {children}
    </>
  );
}

function Face5({ size, uid }: FaceProps) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="rating-face rating-face--5" aria-hidden="true">
      <defs>
        <radialGradient id={`face-${uid}`} cx="34%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#FFF7C2" />
          <stop offset="58%" stopColor="#FFD96B" />
          <stop offset="100%" stopColor="#EFA83B" />
        </radialGradient>
      </defs>
      <FaceBase uid={uid}>
        <Star cx={21} cy={28} />
        <Star cx={43} cy={28} />
        <path d="M22 39c3.5 7.5 16.5 7.5 20 0-4.5 2.2-15.5 2.2-20 0Z" fill="#6B3410" />
        <path d="M27 43.5c2.5 2.2 7.5 2.2 10 0-2.5 1.4-7.5 1.4-10 0Z" fill="#FF8A80" opacity="0.9" />
      </FaceBase>
      <Sparkle x={10} y={14} s={0.9} delay="0s" />
      <Sparkle x={54} y={18} s={0.7} delay="0.7s" />
      <Sparkle x={48} y={51} s={0.6} delay="1.2s" />
    </svg>
  );
}

function Face4({ size, uid }: FaceProps) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="rating-face rating-face--4" aria-hidden="true">
      <defs>
        <radialGradient id={`face-${uid}`} cx="34%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#FFF7C2" />
          <stop offset="58%" stopColor="#FFD96B" />
          <stop offset="100%" stopColor="#EFA83B" />
        </radialGradient>
      </defs>
      <FaceBase uid={uid}>
        <path d="M17 27.5c3.2-4.2 7.2-4.2 10.4 0" fill="none" stroke="#5B3410" strokeWidth="3" strokeLinecap="round" />
        <path d="M36.6 27.5c3.2-4.2 7.2-4.2 10.4 0" fill="none" stroke="#5B3410" strokeWidth="3" strokeLinecap="round" />
        <path d="M21 38.5c4 6 18 6 22 0" fill="none" stroke="#5B3410" strokeWidth="3" strokeLinecap="round" />
      </FaceBase>
      <Sparkle x={54} y={14} s={0.55} delay="0.4s" />
    </svg>
  );
}

function Face3({ size, uid }: FaceProps) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="rating-face rating-face--3" aria-hidden="true">
      <defs>
        <radialGradient id={`face-${uid}`} cx="34%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#FFF7C2" />
          <stop offset="58%" stopColor="#FFD96B" />
          <stop offset="100%" stopColor="#EFA83B" />
        </radialGradient>
        <clipPath id={`lens-${uid}`}>
          <rect x="13" y="23" width="16" height="10" rx="4.5" />
          <rect x="35" y="23" width="16" height="10" rx="4.5" />
        </clipPath>
      </defs>
      <FaceBase uid={uid}>
        <g className="face-glasses">
          <path d="M9 26h5M50 26h5" stroke="#14263C" strokeWidth="2" strokeLinecap="round" />
          <rect x="13" y="22.5" width="16" height="11" rx="5" fill="#14263C" />
          <rect x="35" y="22.5" width="16" height="11" rx="5" fill="#14263C" />
          <path d="M29 26.5h6" stroke="#14263C" strokeWidth="2" strokeLinecap="round" />
          <g clipPath={`url(#lens-${uid})`}>
            <g transform="rotate(18 13 28)"><rect className="face-shine" x="8" y="21" width="10" height="14" fill="rgba(255,255,255,0.55)" /></g>
            <g transform="rotate(18 35 28)"><rect className="face-shine" x="30" y="21" width="10" height="14" fill="rgba(255,255,255,0.55)" /></g>
          </g>
        </g>
        <path d="M23 40c3.5 3.5 14.5 3.5 18 0" fill="none" stroke="#5B3410" strokeWidth="2.8" strokeLinecap="round" />
      </FaceBase>
    </svg>
  );
}

function Face2({ size, uid }: FaceProps) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="rating-face rating-face--2" aria-hidden="true">
      <defs>
        <radialGradient id={`face-${uid}`} cx="34%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#FFF7C2" />
          <stop offset="58%" stopColor="#FFD96B" />
          <stop offset="100%" stopColor="#EFA83B" />
        </radialGradient>
      </defs>
      <FaceBase uid={uid}>
        <g className="face-eye">
          <circle cx="20.5" cy="28" r="3.1" fill="#5B3410" />
          <circle cx="43.5" cy="28" r="3.1" fill="#5B3410" />
        </g>
        <path d="M23 40h18" stroke="#5B3410" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M16 21.5c2.2-1.2 4.8-1.2 7 0M41 21.5c2.2-1.2 4.8-1.2 7 0" fill="none" stroke="#5B3410" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
      </FaceBase>
    </svg>
  );
}

function Face1({ size, uid }: FaceProps) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="rating-face rating-face--1" aria-hidden="true">
      <defs>
        <radialGradient id={`face-${uid}`} cx="34%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#FFF7C2" />
          <stop offset="58%" stopColor="#FFD96B" />
          <stop offset="100%" stopColor="#EFA83B" />
        </radialGradient>
        <linearGradient id={`tear-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#BFE9FF" />
          <stop offset="100%" stopColor="#59B7F0" />
        </linearGradient>
      </defs>
      <FaceBase uid={uid}>
        <g className="face-eye">
          <ellipse cx="21" cy="27.5" rx="4.4" ry="5.2" fill="#5B3410" />
          <ellipse cx="43" cy="27.5" rx="4.4" ry="5.2" fill="#5B3410" />
          <circle cx="19.5" cy="25.5" r="1.5" fill="#fff" opacity="0.9" />
          <circle cx="41.5" cy="25.5" r="1.5" fill="#fff" opacity="0.9" />
        </g>
        <path d="M22.5 42.5c4.5-4.5 14.5-4.5 19 0" fill="none" stroke="#5B3410" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M16 21c2.4-1 5-1 7.2 0.2M40.8 21.2c2.2-1.2 4.8-1.2 7.2-0.2" fill="none" stroke="#5B3410" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
        <g className="face-tear-g">
          <path className="face-tear" d={`M18 35c-2.4 3.2-2.4 5.6 0 5.6s2.4-2.4 0-5.6Z`} fill={`url(#tear-${uid})`} />
          <path className="face-tear face-tear--right" d={`M46 35c-2.4 3.2-2.4 5.6 0 5.6s2.4-2.4 0-5.6Z`} fill={`url(#tear-${uid})`} />
        </g>
      </FaceBase>
    </svg>
  );
}

const FACE_COMPONENTS: Record<RatingFace, (p: FaceProps) => React.ReactElement> = { 5: Face5, 4: Face4, 3: Face3, 2: Face2, 1: Face1 };

export function RatingFaceIcon({ rating, size = 40, className }: { rating: number; size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const safe = (Math.min(5, Math.max(1, Math.round(Number(rating) || 3))) as RatingFace) || 3;
  const Cmp = FACE_COMPONENTS[safe];
  return <span className={className}><Cmp size={size} uid={uid} /></span>;
}

export function RatingFaces({
  value,
  onChange,
  size = 46,
  showLabels = true,
  className,
}: {
  value?: number;
  onChange?: (rating: RatingFace) => void;
  size?: number;
  showLabels?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const ratings: RatingFace[] = [5, 4, 3, 2, 1];
  const current = value ? (Math.min(5, Math.max(1, Math.round(Number(value)))) as RatingFace) : null;

  if (!onChange) {
    return (
      <span className={cn('inline-flex items-center gap-2', className)} aria-label={current ? `${current} dari 5` : undefined}>
        <RatingFaceIcon rating={current || 3} size={size} />
        {current && <span className="text-[13px] font-semibold text-navy">{RATING_LABELS[current]}</span>}
      </span>
    );
  }

  return (
    <div className={cn('rating-picker', className)} role="radiogroup" aria-label="Pilih rating">
      {ratings.map((r) => {
        const selected = current === r;
        return (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${r} bintang — ${RATING_LABELS[r]}`}
            title={`${r} bintang — ${RATING_LABELS[r]}`}
            onClick={() => onChange(r)}
            className={cn('rating-face-btn', selected && 'is-selected')}
          >
            <span className="rating-face-wrap">
              {(() => { const Cmp = FACE_COMPONENTS[r]; return <Cmp size={size} uid={uid} />; })()}
              <span className="rating-face-glow" aria-hidden="true" />
            </span>
            {showLabels && <span className="rating-face-label">{RATING_LABELS[r]}</span>}
          </button>
        );
      })}
    </div>
  );
}

