import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useSite } from '../contexts/SiteContext';

export default function SchoolMap() {
  const { settings } = useSite();
  const el = useRef<HTMLDivElement>(null);
  const [lat, lng] = (settings.koordinat || '-8.4336,115.6114').split(',').map(Number);
  const ok = Number.isFinite(lat) && Number.isFinite(lng);
  useEffect(() => {
    if (!el.current || !ok) return;
    const map = L.map(el.current, { scrollWheelZoom: false }).setView([lat, lng], 17);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
    L.circleMarker([lat, lng], { radius: 10 }).addTo(map);
    return () => { map.remove(); };
  }, [lat, lng, ok]);
  if (!ok) return null;
  return (
    <div className="space-y-3">
      <div ref={el} className="relative z-0 h-80 overflow-hidden rounded-2xl border border-line" aria-label="Peta lokasi sekolah" />
      <a className="inline-flex min-h-11 items-center rounded-xl bg-navy px-5 font-bold text-white" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}>Petunjuk arah</a>
    </div>
  );
}
