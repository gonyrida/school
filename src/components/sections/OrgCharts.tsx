import { OrgChart } from '@/components/sections/OrgChart';
import type { Language } from '@/hooks/useLanguage';
import type { Leader } from '@/types/leader';

export function OrgCharts({ leaders, language }: { leaders: Leader[]; language: Language }) {
  return (
    <div className="space-y-12">
      <OrgChart leaders={leaders} variant="leadership" language={language} />
      <OrgChart leaders={leaders} variant="board" language={language} />
    </div>
  );
}
