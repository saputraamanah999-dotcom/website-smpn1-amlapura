import ResourceManager from '../../components/ResourceManager';
import { RESOURCE_CONFIGS } from '../../admin/resourceConfigs';
import { Card, EmptyState } from '../../components/ui';

export default function ResourcePage({ resource }: { resource: string }) {
  const config = RESOURCE_CONFIGS[resource];
  if (!config) {
    return (
      <Card className="p-8">
        <EmptyState icon="alert" title="Resource tidak dikenal" description="Modul ini belum dikonfigurasi pada Admin Control Center." />
      </Card>
    );
  }
  return <ResourceManager key={resource} config={config} />;
}
