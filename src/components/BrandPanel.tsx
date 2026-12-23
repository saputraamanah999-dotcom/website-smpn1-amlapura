import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { put } from '../lib/api';
import { Card, UploadButton, useToast } from './ui';

/** Logo sekolah dan pin lokasi; tersimpan di site_settings. */
export default function BrandPanel({ rows, onSaved }: { rows: any[]; onSaved: () => void }) {
  const toast = useToast();
  const el = useRef<HTMLDivElement>(null);
  const row = (key: string) => rows.find((r) => r.key === key);
  const logo = row('logo_url')?.value || '/logo.png';
  const coord: string = row('koordinat')?.value || '-8.4336,115.6114';

  const save = async (key: string, value: string) => {
    const r = row(key);
    if (!r) return;
    try {
      await put('/api/admin', { resource: 'site_settings', id: r.id, value });
      toast.success(`"${r.label}" disimpan.`);
      onSaved();
    } catch (e: any) { toast.error(e?.message || 'Gagal menyimpan.'); }
  };

  useEffect(() => {
    if (!el.current) return;
    const at = coord.split(',').map(Number) as [number, number];
    if (!at.every(Number.isFinite)) return;
    const map = L.map(el.current, { scrollWheelZoom: false }).setView(at, 17);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
    const pin = L.circleMarker(at, { radius: 10 }).addTo(map);
    map.on('click', (e) => {
      pin.setLatLng(e.latlng);
      void save('koordinat', `${e.latlng.lat.toFixed(6)},${e.latlng.lng.toFixed(6)}`);
    });
    return () => { map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coord]);

  return (
    <Card className="space-y-4 p-6">
      <h2 className="text-lg font-bold text-navy">Brand dan lokasi</h2>
      <div className="flex flex-wrap items-center gap-4">
        <img src={logo} alt="Pratinjau logo" className="h-20 w-20 rounded-xl border border-line bg-white object-contain p-1" />
        <UploadButton folder="brand" accept="image/jpeg,image/png" label="Ganti logo" onUploaded={(url) => save('logo_url', url)} />
      </div>
      <p className="text-sm text-muted">Ketuk peta untuk memindahkan pin sekolah.</p>
      <div ref={el} className="relative z-0 h-72 overflow-hidden rounded-2xl border border-line" />
    </Card>
  );
}
