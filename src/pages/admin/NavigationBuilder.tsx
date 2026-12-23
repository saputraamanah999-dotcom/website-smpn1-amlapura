import { useState } from 'react';
import Icon from '../../components/Icon';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, Modal, Select, Skeleton, Toggle, cn, useToast } from '../../components/ui';
import { useFetch } from '../../lib/hooks';
import { useAuth } from '../../contexts/AuthContext';
import { del, post, put } from '../../lib/api';

const ICONS = ['home', 'building', 'graduation-cap', 'users', 'newspaper', 'image', 'info', 'book-open', 'pen-tool', 'landmark', 'target', 'message-square', 'network', 'school', 'handshake', 'scroll-text', 'globe', 'trophy', 'calendar', 'medal', 'flag', 'heart', 'megaphone', 'message-square-warning', 'concierge-bell', 'help-circle', 'book-user', 'file-search', 'download', 'link', 'radio', 'clipboard-list', 'library', 'upload', 'video', 'file-text'];

export default function NavigationBuilder() {
  const { can } = useAuth();
  const toast = useToast();
  const [tick, setTick] = useState(0);
  const { data, loading, error, reload } = useFetch<any>(can('navigation.manage') ? '/api/admin?resource=navigation_menus&limit=100&sort=sort_order&order=asc' : null, [tick]);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState<any>({ label: '', url: '', parent_id: '', icon: 'circle', target: '_self', is_visible: true });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  if (!can('navigation.manage')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Role Anda tidak memiliki izin navigation.manage." />
      </Card>
    );
  }

  const all: any[] = data?.data || [];
  const tops = all.filter((m) => !m.parent_id).sort((a, b) => a.sort_order - b.sort_order);
  const childrenOf = (id: number) => all.filter((m) => m.parent_id === id).sort((a, b) => a.sort_order - b.sort_order);

  const openCreate = (parentId?: number) => {
    setForm({ label: '', url: '', parent_id: parentId ? String(parentId) : '', icon: 'circle', target: '_self', is_visible: true });
    setFormError(null);
    setEditing({ mode: 'create' });
  };
  const openEdit = (m: any) => {
    setForm({ label: m.label, url: m.url, parent_id: m.parent_id ? String(m.parent_id) : '', icon: m.icon || 'circle', target: m.target || '_self', is_visible: m.is_visible !== false });
    setFormError(null);
    setEditing({ mode: 'edit', row: m });
  };

  const save = async () => {
    if (!form.label.trim()) return setFormError('Label wajib diisi.');
    if (!form.url.trim()) return setFormError('URL wajib diisi.');
    if (!/^(\/|https?:\/\/|mailto:|tel:)/.test(form.url.trim())) return setFormError('URL harus diawali "/" untuk tautan internal atau http(s):// untuk tautan eksternal.');
    setSaving(true);
    setFormError(null);
    try {
      const payload = { resource: 'navigation_menus', label: form.label.trim(), url: form.url.trim(), parent_id: form.parent_id ? Number(form.parent_id) : null, icon: form.icon, target: form.target, is_visible: !!form.is_visible };
      if (editing.mode === 'create') {
        await post('/api/admin', payload);
        toast.success('Menu ditambahkan.');
      } else {
        await put('/api/admin', { ...payload, id: editing.row.id });
        toast.success('Menu diperbarui.');
      }
      setEditing(null);
      setTick((t) => t + 1);
    } catch (e: any) {
      setFormError(e?.message || 'Gagal menyimpan menu.');
    } finally {
      setSaving(false);
    }
  };

  const move = async (list: any[], index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const ids = list.map((m) => m.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    try {
      await post('/api/admin', { resource: 'navigation_menus', action: 'reorder', ids });
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengubah urutan.');
    }
  };

  const toggleVisible = async (m: any) => {
    try {
      await put('/api/admin', { resource: 'navigation_menus', id: m.id, is_visible: !m.is_visible });
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengubah visibilitas.');
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await del('/api/admin', { resource: 'navigation_menus', id: deleting.id });
      toast.success('Menu dihapus.');
      setDeleting(null);
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menghapus menu.');
    } finally {
      setBusy(false);
    }
  };

  const Row = ({ m, list, index, child }: { m: any; list: any[]; index: number; child?: boolean }) => (
    <div className={cn('flex items-center gap-2 rounded-2xl border border-line bg-white px-3 py-2.5', child && 'ml-4 sm:ml-8')}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-softblue text-academic"><Icon name={m.icon} className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate text-[13.5px] font-semibold text-navy">{m.label}{m.is_system && <Badge tone="gold">Sistem</Badge>}{!m.is_visible && <Badge tone="slate">Tersembunyi</Badge>}</p>
        <p className="truncate text-[11.5px] text-muted">{m.url}</p>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <button type="button" onClick={() => move(list, index, -1)} disabled={index === 0} title="Naikkan" className="rounded-lg p-1.5 text-slate-500 hover:bg-softblue disabled:opacity-30"><Icon name="chevron-down" className="h-4 w-4 rotate-180" /></button>
        <button type="button" onClick={() => move(list, index, 1)} disabled={index === list.length - 1} title="Turunkan" className="rounded-lg p-1.5 text-slate-500 hover:bg-softblue disabled:opacity-30"><Icon name="chevron-down" className="h-4 w-4" /></button>
        <button type="button" onClick={() => toggleVisible(m)} title={m.is_visible ? 'Sembunyikan' : 'Tampilkan'} className="rounded-lg p-1.5 text-slate-500 hover:bg-softblue"><Icon name={m.is_visible ? 'eye' : 'eye-off'} className="h-4 w-4" /></button>
        {!child && <button type="button" onClick={() => openCreate(m.id)} title="Tambah submenu" className="rounded-lg p-1.5 text-slate-500 hover:bg-softblue"><Icon name="plus" className="h-4 w-4" /></button>}
        <button type="button" onClick={() => openEdit(m)} title="Ubah" className="rounded-lg p-1.5 text-slate-500 hover:bg-softblue"><Icon name="pencil" className="h-4 w-4" /></button>
        <button type="button" onClick={() => setDeleting(m)} title="Hapus" className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-danger"><Icon name="trash" className="h-4 w-4" /></button>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Menu Navigasi</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Atur label, urutan, parent-child, ikon, target, dan visibilitas menu. Menu yang disembunyikan tidak menghapus konten. Menu sistem (Home) tidak dapat dihapus.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setTick((t) => t + 1)}><Icon name="refresh" className="h-4 w-4" /> Muat ulang</Button>
          <Button size="sm" onClick={() => openCreate()}><Icon name="plus" className="h-4 w-4" /> Menu Utama</Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : tops.length === 0 ? (
        <EmptyState icon="list" title="Belum ada menu" description="Tambahkan menu utama untuk membangun navigasi situs." />
      ) : (
        <div className="space-y-5">
          {tops.map((top, i) => {
            const kids = childrenOf(top.id);
            return (
              <Card key={top.id} className="p-4">
                <Row m={top} list={tops} index={i} />
                {kids.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {kids.map((c, ci) => <Row key={c.id} m={c} list={kids} index={ci} child />)}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.mode === 'create' ? 'Tambah Menu' : 'Ubah Menu'} size="md" footer={<><Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Batal</Button><Button onClick={save} loading={saving}>Simpan</Button></>}>
        <div className="space-y-4">
          {formError && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{formError}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Label menu" required><Input value={form.label} onChange={(e) => setForm((f: any) => ({ ...f, label: e.target.value }))} placeholder="Contoh: Profil" /></Field>
            <Field label="URL" required hint='Diawali "/" untuk internal, "https://" untuk eksternal.'><Input value={form.url} onChange={(e) => setForm((f: any) => ({ ...f, url: e.target.value }))} placeholder="/profil atau https://…" /></Field>
            <Field label="Menu induk">
              <Select value={form.parent_id} onChange={(e) => setForm((f: any) => ({ ...f, parent_id: e.target.value }))}>
                <option value="">— Menu utama —</option>
                {tops.filter((t) => !editing?.row || t.id !== editing.row.id).map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </Select>
            </Field>
            <Field label="Ikon">
              <Select value={form.icon} onChange={(e) => setForm((f: any) => ({ ...f, icon: e.target.value }))}>
                {ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
              </Select>
            </Field>
            <Field label="Target">
              <Select value={form.target} onChange={(e) => setForm((f: any) => ({ ...f, target: e.target.value }))}>
                <option value="_self">Tab yang sama</option>
                <option value="_blank">Tab baru</option>
              </Select>
            </Field>
            <div className="flex items-center justify-between rounded-2xl border border-line bg-mist/50 px-4 py-3">
              <span className="text-[13px] font-semibold text-navy">Tampilkan menu</span>
              <Toggle checked={!!form.is_visible} onChange={(v) => setForm((f: any) => ({ ...f, is_visible: v }))} label="Tampilkan menu" />
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleting} title="Hapus menu?" message={deleting ? `Menu "${deleting.label}" akan dihapus. Menu yang memiliki submenu tidak dapat dihapus sebelum submenunya dipindahkan atau dihapus.` : ''} onConfirm={confirmDelete} onClose={() => setDeleting(null)} loading={busy} />
    </div>
  );
}
