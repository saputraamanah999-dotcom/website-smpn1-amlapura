import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ResourceManager from '../../components/ResourceManager';
import { RESOURCE_CONFIGS } from '../../admin/resourceConfigs';
import { Card, EmptyState, Tabs } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';

const TABS = [
  { key: 'facilities', label: 'Sarana & Prasarana' },
  { key: 'programs', label: 'Program & Ekstrakurikuler' },
  { key: 'achievements', label: 'Prestasi' },
  { key: 'partners', label: 'Mitra' },
];

export default function ProfileContentAdmin() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'facilities';
  const { can } = useAuth();

  if (!can('profile.manage')) {
    return (
      <Card className="p-8">
        <EmptyState icon="lock" title="Akses ditolak" description="Role Anda tidak memiliki izin profile.manage untuk mengelola konten profil sekolah." />
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Konten Profil Sekolah</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">Kelola fasilitas, program, prestasi, dan mitra sekolah. Hanya data dengan bukti resmi yang boleh dipublikasikan.</p>
      </div>
      <Tabs tabs={TABS} active={tab} onChange={(k) => setParams({ tab: k })} className="max-w-2xl" />
      <ResourceManager key={tab} config={RESOURCE_CONFIGS[tab]} />
    </div>
  );
}
