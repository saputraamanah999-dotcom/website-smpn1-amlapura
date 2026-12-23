import { useRef } from 'react';
import Icon from './Icon';
import { Textarea, UploadButton, cn } from './ui';

type Props = { value: string; onChange: (v: string) => void; rows?: number; placeholder?: string; folder?: string };

/**
 * Lightweight, dependency-free HTML editor for CMS fields.
 * Toolbar actions insert safe, server-sanitised markup at the caret.
 */
export default function RichTextEditor({ value, onChange, rows = 10, placeholder, folder = 'konten' }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const surround = (before: string, after: string, fallback = 'teks') => {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallback;
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + before.length + selected.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const block = (open: string, close: string, fallback = 'Tulis di sini') => {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallback;
    const needsBreak = start > 0 && value[start - 1] !== '\n';
    const prefix = needsBreak ? '\n' : '';
    const next = `${value.slice(0, start)}${prefix}${open}${selected}${close}\n${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + prefix.length + open.length + selected.length + close.length + 1;
      el.setSelectionRange(pos, pos);
    });
  };

  const insertAtEnd = (html: string) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const next = `${value.slice(0, start)}${html}${value.slice(start)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el?.focus();
      const pos = start + html.length;
      el?.setSelectionRange(pos, pos);
    });
  };

  const tools: { label: string; title: string; run: () => void; className?: string }[] = [
    { label: 'H2', title: 'Judul bagian (H2)', run: () => block('<h2>', '</h2>') },
    { label: 'H3', title: 'Subjudul (H3)', run: () => block('<h3>', '</h3>') },
    { label: 'B', title: 'Tebal', run: () => surround('<strong>', '</strong>'), className: 'font-bold' },
    { label: 'I', title: 'Miring', run: () => surround('<em>', '</em>'), className: 'italic font-serif' },
    { label: '• List', title: 'Daftar berpoin', run: () => block('<ul>\n  <li>', '</li>\n</ul>', 'Poin pertama') },
    { label: '1. List', title: 'Daftar bernomor', run: () => block('<ol>\n  <li>', '</li>\n</ol>', 'Langkah pertama') },
    { label: 'Kutipan', title: 'Kutipan', run: () => block('<blockquote>', '</blockquote>', 'Kutipan singkat') },
    { label: 'Tautan', title: 'Sisipkan tautan', run: () => surround('<a href="https://contoh.sch.id" target="_blank" rel="noopener">', '</a>', 'teks tautan') },
    { label: 'Tabel', title: 'Tabel sederhana', run: () => insertAtEnd('\n<table>\n  <thead><tr><th>Kolom 1</th><th>Kolom 2</th></tr></thead>\n  <tbody>\n    <tr><td>Isi</td><td>Isi</td></tr>\n  </tbody>\n</table>\n') },
    { label: 'HR', title: 'Garis pemisah', run: () => insertAtEnd('\n<hr />\n') },
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white focus-within:border-academic focus-within:ring-4 focus-within:ring-academic/10">
      <div className="flex flex-wrap items-center gap-1 border-b border-line bg-mist/70 px-2 py-1.5" role="toolbar" aria-label="Alat pemformatan teks">
        {tools.map((t) => (
          <button key={t.label} type="button" title={t.title} aria-label={t.title} onClick={t.run} className={cn('rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-slate-600 transition-colors hover:bg-white hover:text-navy', t.className)}>
            {t.label}
          </button>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
        <UploadButton
          folder={folder}
          accept="image/*"
          label="Gambar"
          variant="ghost"
          size="sm"
          className="h-8 px-2.5 text-[12px]"
          onUploaded={(url) => insertAtEnd(`\n<img src="${url}" alt="Gambar konten" class="rounded-xl" />\n`)}
        />
      </div>
      <Textarea ref={ref} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || '<p>Tulis konten di sini…</p>'} className="rounded-none border-0 font-mono text-[13px] focus:ring-0" aria-label="Isi konten HTML" />
      <div className="flex items-center gap-2 border-t border-line bg-mist/50 px-3 py-1.5 text-[11px] text-muted">
        <Icon name="shield-check" className="h-3.5 w-3.5 text-academic" />
        HTML diizinkan: p, h2, h3, ul, ol, li, strong, em, a, blockquote, table, img, hr. Skrip & atribut berbahaya dibersihkan server.
      </div>
    </div>
  );
}
