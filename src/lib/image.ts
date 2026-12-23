/**
 * Client-side image preparation before upload: centre-crop to an optional
 * aspect ratio and downscale/compress to JPEG. Keeps phone photos (often
 * 4–12 MB) within the 3 MB upload limit without asking the admin to edit them.
 * SVG/GIF are passed through untouched (animation/vector must be preserved).
 */
export async function prepareImage(file: File, opts: { maxDim?: number; aspect?: number; quality?: number } = {}): Promise<File> {
  const { maxDim = 1600, aspect, quality = 0.82 } = opts;
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') return file;
  try {
    let source: ImageBitmap | HTMLImageElement;
    let width = 0;
    let height = 0;
    if (typeof createImageBitmap === 'function') {
      const bmp = await createImageBitmap(file);
      source = bmp;
      width = bmp.width;
      height = bmp.height;
    } else {
      const url = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('decode failed'));
        el.src = url;
      });
      URL.revokeObjectURL(url);
      source = img;
      width = img.naturalWidth;
      height = img.naturalHeight;
    }
    if (!width || !height) return file;

    let sx = 0;
    let sy = 0;
    let sw = width;
    let sh = height;
    if (aspect) {
      if (width / height > aspect) {
        sw = Math.round(height * aspect);
        sx = Math.round((width - sw) / 2);
      } else {
        sh = Math.round(width / aspect);
        sy = Math.round((height - sh) / 2);
      }
    }
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const outW = Math.max(1, Math.round(sw * scale));
    const outH = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(source as CanvasImageSource, sx, sy, sw, sh, 0, 0, outW, outH);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) return file;
    const unchanged = file.type === 'image/jpeg' && !aspect && scale === 1 && blob.size >= file.size;
    if (unchanged) return file;
    const name = `${file.name.replace(/\.[^.]+$/, '')}.jpg`;
    return new File([blob], name, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}
