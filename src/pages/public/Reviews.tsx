import { useEffect, useState } from 'react';
import { get, post, put, del } from '../../lib/api';
import { useSite } from '../../contexts/SiteContext';

const KEY = 'ulasan_token';
const box = 'w-full rounded-xl border border-line bg-white p-3 text-navy';
const btn = 'min-h-11 rounded-xl bg-navy px-5 font-bold text-white transition hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-50';
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

export default function Reviews({ admin = false }: { admin?: boolean }) {
  const { settings } = useSite();
  const [list, setList] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', rating: 5, body: '' });
  const [reply, setReply] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => get('/api/reviews').then((r) => setList(r.data)).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); setMsg(ok); await load(); } catch (e: any) { setMsg(e.message); }
    setBusy(false);
  };
  const send = () => run(async () => {
    let token: string | null = null;
    try { token = localStorage.getItem(KEY); } catch { /* penyimpanan diblokir */ }
    const r: any = await post('/api/reviews', { ...form, token });
    try { localStorage.setItem(KEY, r.token); } catch { /* abaikan */ }
  }, 'Ulasan tersimpan. Kirim lagi untuk mengubahnya.');

  return (
    <div className="container-school max-w-3xl space-y-5 py-10">
      <h1 className="text-3xl font-bold text-navy">Ulasan sekolah</h1>
      {!admin && (
        <div className="space-y-3">
          <input className={box} aria-label="Nama" placeholder="Nama" maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select className={box} aria-label="Bintang" value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{stars(n)}</option>)}
          </select>
          <textarea className={box} aria-label="Ulasan" placeholder="Ceritakan pengalaman Anda" rows={4} maxLength={800} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          <button className={btn} disabled={busy} onClick={send}>Kirim ulasan</button>
        </div>
      )}
      <p role="status" className="text-sm text-navy">{msg}</p>
      {!list.length && <p className="text-muted">Belum ada ulasan.</p>}
      {list.map((r) => (
        <article key={r.id} className="space-y-2 rounded-2xl border border-line bg-white p-5">
          <p className="font-bold text-navy">{r.name} <span className="text-gold" aria-label={`${r.rating} dari 5`}>{stars(r.rating)}</span></p>
          <p className="whitespace-pre-line">{r.body}</p>
          {r.reply && (
            <div className="rounded-xl bg-softblue p-3">
              <p className="flex items-center gap-1.5 font-bold text-navy">{settings.nama_balasan || settings.school_name}
                <span title="Terverifikasi" aria-label="Terverifikasi" className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1d9bf0] text-[10px] text-white">✓</span></p>
              <p className="whitespace-pre-line">{r.reply}</p>
            </div>
          )}
          {admin && (
            <div className="space-y-2">
              <textarea className={box} aria-label="Balasan" value={reply[r.id] ?? r.reply ?? ''} onChange={(e) => setReply({ ...reply, [r.id]: e.target.value })} />
              <div className="flex gap-2">
                <button className={btn} disabled={busy} onClick={() => run(() => put('/api/reviews', { id: r.id, reply: reply[r.id] ?? r.reply }), 'Balasan disimpan.')}>Simpan balasan</button>
                <button className="min-h-11 px-4 font-bold text-danger" disabled={busy} onClick={() => window.confirm('Hapus ulasan ini?') && run(() => del('/api/reviews', { id: r.id }), 'Ulasan dihapus.')}>Hapus</button>
              </div>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
