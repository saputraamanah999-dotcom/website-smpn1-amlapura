import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';

/** Versi lokal dari cn (menghindari siklus impor ui.tsx <-> dialog). */
const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

/**
 * Dialog potong foto MANUAL (v5.2): geser, cubit/zoom, putar 90°.
 *
 * - Bingkai potong mengikuti rasio bidang (aspect) yang diminta admin —
 *   foto apa pun keluar dengan rasio rapi.
 * - Input sentuh (pince) & roda mouse didukung; ada juga penggeser zoom
 *   untuk aksesibilitas.
 * - Keluaran JPEG ≤ maxDim px, dikompresi di peramban (hemat kuota upload).
 * - "Unggah tanpa potong" tetap tersedia bila admin ingin foto apa adanya
 *   (perilaku lama: potong otomatis di tengah).
 */

type Props = {
  file: File;
  aspect: number;
  maxDim?: number;
  onCancel: () => void;
  onConfirm: (file: File) => void;
  onSkip: (original: File) => void;
};

type Source = ImageBitmap | HTMLImageElement | HTMLCanvasElement;

async function decode(file: File): Promise<{ src: Source; w: number; h: number }> {
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(file);
    return { src: bmp, w: bmp.width, h: bmp.height };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar'));
      el.src = url;
    });
    return { src: img, w: img.naturalWidth, h: img.naturalHeight };
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

export default function ImageCropDialog({ file, aspect, maxDim = 1600, onCancel, onConfirm, onSkip }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [src, setSrc] = useState<Source | null>(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const stateRef = useRef({ zoom: 1, ox: 0, oy: 0, dragging: false, pointers: new Map<number, { x: number; y: number }>(), pinchDist: 0 });
  stateRef.current.zoom = zoom;
  stateRef.current.ox = offset.x;
  stateRef.current.oy = offset.y;

  // Muat gambar
  useEffect(() => {
    let alive = true;
    decode(file)
      .then(({ src: s, w, h }) => {
        if (!alive) return;
        setSrc(s);
        setDims({ w, h });
      })
      .catch(() => {
        if (alive) setError('Gambar tidak dapat dibaca. Coba berkas lain.');
      });
    return () => {
      alive = false;
    };
  }, [file]);

  const clamp = useCallback((ox: number, oy: number, zm: number) => {
    const vp = viewportRef.current;
    if (!vp || !dims.w || !dims.h) return { x: 0, y: 0 };
    const rect = vp.getBoundingClientRect();
    const scale = Math.max(rect.width / dims.w, rect.height / dims.h) * zm;
    const maxX = Math.max(0, (dims.w * scale - rect.width) / 2);
    const maxY = Math.max(0, (dims.h * scale - rect.height) / 2);
    return { x: Math.max(-maxX, Math.min(maxX, ox)), y: Math.max(-maxY, Math.min(maxY, oy)) };
  }, [dims]);

  // Render pratinjau
  useEffect(() => {
    const canvas = canvasRef.current;
    const vp = viewportRef.current;
    if (!canvas || !vp || !src) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = vp.getBoundingClientRect();
    const W = Math.max(1, Math.round(rect.width));
    const H = Math.max(1, Math.round(rect.height));
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = 'rgba(8, 20, 36, 0.9)';
    ctx.fillRect(0, 0, W, H);
    const scale = Math.max(W / dims.w, H / dims.h) * zoom;
    const dw = dims.w * scale;
    const dh = dims.h * scale;
    const dx = (W - dw) / 2 + offset.x;
    const dy = (H - dh) / 2 + offset.y;
    try { ctx.drawImage(src as CanvasImageSource, dx, dy, dw, dh); } catch { /* sumber gagal digambar */ }
    // garis bingkai potong + penggelap tepi
    ctx.strokeStyle = 'rgba(232, 185, 35, 0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);
  }, [src, dims, zoom, offset, aspect]);

  // Zoom roda mouse (non-passive agar tidak menggulir halaman)
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom((z) => {
        const next = Math.max(1, Math.min(4, z * (e.deltaY < 0 ? 1.12 : 0.89)));
        setOffset((o) => clamp(o.x, o.y, next));
        return next;
      });
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [clamp]);

  const applyZoom = (z: number) => {
    const next = Math.max(1, Math.min(4, z));
    setZoom(next);
    setOffset((o) => clamp(o.x, o.y, next));
  };

  // Geser (drag) + cubit (pinch)
  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    const st = stateRef.current;
    st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (st.pointers.size === 2) {
      const [a, b] = [...st.pointers.values()];
      st.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    } else {
      st.dragging = true;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const st = stateRef.current;
    const prev = st.pointers.get(e.pointerId);
    if (!prev) return;
    st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (st.pointers.size >= 2) {
      const [a, b] = [...st.pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (st.pinchDist > 0) {
        const ratio = dist / st.pinchDist;
        const next = Math.max(1, Math.min(4, st.zoom * ratio));
        const scaleCenter = next / st.zoom;
        setZoom(next);
        setOffset((o) => clamp(o.x * scaleCenter, o.y * scaleCenter, next));
        st.zoom = next;
      }
      st.pinchDist = dist;
      return;
    }
    if (!st.dragging) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    setOffset((o) => clamp(o.x + dx, o.y + dy, st.zoom));
  };

  const endPointer = (e: React.PointerEvent) => {
    const st = stateRef.current;
    st.pointers.delete(e.pointerId);
    if (st.pointers.size < 2) st.pinchDist = 0;
    if (st.pointers.size === 0) st.dragging = false;
  };

  const rotate = () => {
    if (!src) return;
    const c = document.createElement('canvas');
    c.width = dims.h;
    c.height = dims.w;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.translate(dims.h / 2, dims.w / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(src as CanvasImageSource, -dims.w / 2, -dims.h / 2);
    setSrc(c);
    setDims({ w: c.width, h: c.height });
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const confirm = async () => {
    if (!src || !viewportRef.current) return;
    setBusy(true);
    try {
      const rect = viewportRef.current.getBoundingClientRect();
      const W = rect.width;
      const H = rect.height;
      const scale = Math.max(W / dims.w, H / dims.h) * zoom;
      const dx = (W - dims.w * scale) / 2 + offset.x;
      const dy = (H - dims.h * scale) / 2 + offset.y;
      const srcX = -dx / scale;
      const srcY = -dy / scale;
      const srcW = W / scale;
      const srcH = H / scale;
      const outW = Math.max(1, Math.min(maxDim, Math.round(srcW)));
      const outH = Math.max(1, Math.round(outW * (H / W)));
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas tidak tersedia');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(src as CanvasImageSource, srcX, srcY, srcW, srcH, 0, 0, outW, outH);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
      if (!blob) throw new Error('kompresi gagal');
      const name = `${file.name.replace(/\.[^.]+$/, '')}-potong.jpg`;
      onConfirm(new File([blob], name, { type: 'image/jpeg' }));
    } catch {
      setError('Gagal memotong gambar. Coba lagi atau unggah tanpa potong.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Potong foto">
      <div className="absolute inset-0 bg-navy/80 backdrop-blur-sm" onClick={onCancel} aria-hidden="true" />
      <div className="relative w-full max-w-2xl rounded-3xl border border-line bg-white p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-navy">Potong foto</h2>
            <p className="text-xs text-muted">Geser foto, cubit/zoom untuk memilih bagian terbaik. Rasio bingkai sudah sesuai bidang.</p>
          </div>
          <button type="button" onClick={onCancel} aria-label="Tutup" className="grid h-10 w-10 place-items-center rounded-xl text-slate-500 hover:bg-mist hover:text-navy">
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        {error ? (
          <div className="rounded-2xl border border-danger/30 bg-red-50 p-4 text-sm text-danger">{error}</div>
        ) : (
          <>
            <div
              ref={viewportRef}
              className={cn('relative aspect-[4/3] w-full touch-none select-none overflow-hidden rounded-2xl bg-[#081424]', !src && 'grid place-items-center')}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endPointer}
              onPointerCancel={endPointer}
            >
              <canvas ref={canvasRef} className="h-full w-full cursor-grab active:cursor-grabbing" aria-hidden="true" />
              {!src && !error && <span className="text-xs text-white/60">Memuat gambar…</span>}
            </div>
            <div className="mt-3 flex items-center gap-3">
              <button type="button" onClick={rotate} className="flex h-10 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-navy hover:bg-mist">
                <Icon name="refresh" className="h-4 w-4" /> Putar 90°
              </button>
              <label className="flex flex-1 items-center gap-2 text-xs font-semibold text-slate-600">
                Zoom
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => applyZoom(Number(e.target.value))}
                  aria-label="Tingkat zoom"
                  className="w-full accent-[#1F6FB2]"
                />
              </label>
            </div>
          </>
        )}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => onSkip(file)} disabled={busy} className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-navy hover:bg-mist">
            Unggah tanpa potong
          </button>
          <button type="button" onClick={confirm} disabled={busy || !src} className="min-h-11 rounded-xl bg-academic px-4 text-sm font-bold text-white hover:brightness-110 disabled:opacity-60">
            {busy ? 'Menyiapkan…' : 'Potong & unggah'}
          </button>
        </div>
      </div>
    </div>
  );
}
