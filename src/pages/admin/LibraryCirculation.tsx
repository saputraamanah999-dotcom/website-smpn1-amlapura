import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Pagination, Select, Skeleton, Tabs, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useLiveTables } from '../../lib/realtime';
import { useAuth } from '../../contexts/AuthContext';
import { get, post } from '../../lib/api';
import { fmtDate, fmtDateShort, statusLabel, statusTone } from '../../lib/format';

export default function LibraryCirculation() {
  const { can } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('borrowed');
  const [page, setPage] = useState(1);
  const [tick, setTick] = useState(0);
  const allowed = can('library.manage');
  const { data, loading, error, reload } = useFetch<any>(allowed ? `/api/admin?resource=loans&limit=10&page=${page}&f_status=${tab}&sort=created_at&order=desc` : null, [tab, page, tick]);
  const reservations = useFetch<any>(allowed ? '/api/admin?resource=reservations&limit=10&f_status=pending' : null, [tick]);
  const books = useFetch<any>(allowed ? '/api/admin?resource=books&limit=100' : null);
  const borrowers = useFetch<any>(allowed ? '/api/users?lookup=1' : null);
  const [form, setForm] = useState({ book_id: '', borrower_id: '', due_at: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  // REALTIME: pengajuan peminjaman baru dari publik muncul SEKETIKA di daftar
  // menunggu tanpa menekan muat ulang (websocket + polling cadangan).
  useLiveTables(['reservations', 'loans'], () => setTick((t) => t + 1), 6000);
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') setTick((t) => t + 1); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  if (!allowed) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Sirkulasi perpustakaan memerlukan izin library.manage." />
      </Card>
    );
  }

  const loans: any[] = data?.data || [];
  const bookList: any[] = books.data?.data || [];
  const borrowerList: any[] = borrowers.data?.data || [];

  const createLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.book_id || !form.borrower_id) return toast.error('Pilih buku dan peminjam.');
    setBusy(true);
    try {
      await post('/api/portal', { action: 'loan:create', book_id: Number(form.book_id), borrower_id: form.borrower_id, due_at: form.due_at ? new Date(form.due_at).toISOString() : undefined, notes: form.notes });
      toast.success('Peminjaman dicatat. Stok berkurang dan peminjam menerima notifikasi.');
      setForm({ book_id: '', borrower_id: '', due_at: '', notes: '' });
      setTick((t) => t + 1);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mencatat peminjaman.');
    } finally {
      setBusy(false);
    }
  };

  const returnLoan = async (loan: any) => {
    setBusyId(loan.id);
    try {
      await post('/api/portal', { action: 'loan:return', id: loan.id });
      toast.success('Pengembalian dicatat. Stok bertambah dan reservasi berikutnya diberi notifikasi.');
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mencatat pengembalian.');
    } finally {
      setBusyId(null);
    }
  };

  const lendReservation = async (r: any) => {
    setBusyId(r.id);
    try {
      await post('/api/portal', { action: 'loan:create', book_id: r.book_id, borrower_id: r.borrower_id, notes: 'Dari reservasi' });
      toast.success('Reservasi dipenuhi dan peminjaman dicatat.');
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal memproses reservasi.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Sirkulasi Perpustakaan</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Catat peminjaman dan pengembalian. Stok eksemplar diperbarui otomatis, reservasi berikutnya menerima notifikasi saat buku dikembalikan. Denda belum diaktifkan (menunggu kebijakan sekolah).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" loading={busy} onClick={async () => {
            setBusy(true);
            try {
              const res = await post<any>('/api/portal', { action: 'loan:remind' });
              toast.success(res.sent > 0 ? `Pengingat dikirim ke ${res.sent} peminjam (jatuh tempo ≤ 2 hari atau terlambat).` : 'Tidak ada peminjaman yang perlu diingatkan saat ini.');
              setTick((t) => t + 1);
            } catch (e: any) {
              toast.error(e?.message || 'Gagal mengirim pengingat.');
            } finally {
              setBusy(false);
            }
          }}><Icon name="bell" className="h-4 w-4" /> Kirim Pengingat Jatuh Tempo</Button>
          <Button variant="outline" size="sm" onClick={() => setTick((t) => t + 1)}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <Tabs tabs={[{ key: 'borrowed', label: 'Sedang Dipinjam' }, { key: 'returned', label: 'Dikembalikan' }, { key: 'overdue', label: 'Terlambat' }]} active={tab} onChange={(k) => { setTab(k); setPage(1); }} className="max-w-md" />
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-3xl" />)}</div>
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : loans.length === 0 ? (
            <EmptyState icon="library" title="Tidak ada peminjaman" description="Catat peminjaman baru melalui formulir di samping, atau tunggu reservasi dari portal siswa." />
          ) : (
            <>
              <div className="space-y-3">
                {loans.map((l) => {
                  const overdue = l.status === 'borrowed' && l.due_at && new Date(l.due_at) < new Date();
                  return (
                    <Card key={l.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={overdue ? 'red' : statusTone(l.status)} dot>{overdue ? 'Terlambat' : statusLabel(l.status)}</Badge>
                          <span className="text-xs text-muted">Dipinjam {fmtDateShort(l.borrowed_at)} · jatuh tempo {fmtDateShort(l.due_at)}</span>
                        </div>
                        <p className="mt-1.5 text-[15px] font-bold text-navy">{l.books?.title || `Buku #${l.book_id}`}</p>
                        <p className="text-[13px] text-slate-600">Peminjam: {l.borrower_name || '—'}{l.notes ? ` · ${l.notes}` : ''}</p>
                      </div>
                      {l.status !== 'returned' && (
                        <Button size="sm" onClick={() => returnLoan(l)} loading={busyId === l.id} className="shrink-0"><Icon name="check" className="h-4 w-4" /> Catat Pengembalian</Button>
                      )}
                    </Card>
                  );
                })}
              </div>
              <div className="flex flex-col items-center gap-2">
                <p className="text-xs text-muted">Total {data?.count || 0} transaksi</p>
                <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
              </div>
            </>
          )}

          <Card className="p-6">
            <h2 className="text-lg font-bold text-navy">Reservasi Menunggu</h2>
            {(reservations.data?.data || []).length === 0 ? (
              <p className="mt-3 text-sm text-muted">Tidak ada reservasi yang menunggu diproses.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {(reservations.data?.data || []).map((r: any) => (
                  <li key={r.id} className="flex flex-col gap-3 rounded-2xl border border-line p-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="text-[14.5px] font-bold text-navy">{r.books?.title || `Buku #${r.book_id}`}</p>
                      <p className="text-[13px] text-slate-600">{r.borrower_name} · {fmtDate(r.created_at, true)}</p>
                    </div>
                    <Button size="sm" variant="soft" onClick={() => lendReservation(r)} loading={busyId === r.id} className="shrink-0"><Icon name="book-user" className="h-4 w-4" /> Pinjamkan</Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="min-w-0">
          <Card className="p-6">
            <h2 className="text-lg font-bold text-navy">Catat Peminjaman Baru</h2>
            <form onSubmit={createLoan} className="mt-4 space-y-4">
              <Field label="Buku" required hint="Hanya buku dengan eksemplar tersedia yang dapat dipinjam.">
                <Select value={form.book_id} onChange={(e) => setForm((f) => ({ ...f, book_id: e.target.value }))}>
                  <option value="">— Pilih buku —</option>
                  {bookList.map((b: any) => (
                    <option key={b.id} value={b.id} disabled={(b.available_copies || 0) < 1}>{b.title} ({b.available_copies ?? 0}/{b.total_copies ?? 0} tersedia)</option>
                  ))}
                </Select>
              </Field>
              <Field label="Peminjam" required hint="Akun aktif: siswa, guru, atau tendik.">
                <Select value={form.borrower_id} onChange={(e) => setForm((f) => ({ ...f, borrower_id: e.target.value }))}>
                  <option value="">— Pilih peminjam —</option>
                  {borrowerList.map((u: any) => <option key={u.id} value={u.id}>{u.full_name} — {u.email}</option>)}
                </Select>
              </Field>
              <Field label="Jatuh tempo" hint="Kosongkan untuk default 7 hari.">
                <Input type="date" value={form.due_at} onChange={(e) => setForm((f) => ({ ...f, due_at: e.target.value }))} />
              </Field>
              <Field label="Catatan">
                <Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Opsional" />
              </Field>
              <Button type="submit" loading={busy} className="w-full"><Icon name="book-user" className="h-4 w-4" /> Catat Peminjaman</Button>
            </form>
          </Card>
        </aside>
      </div>
    </div>
  );
}
