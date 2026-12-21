import { useTranslation } from 'react-i18next';
import type { SectionKey } from '@/app/sections';
import { ScreenHeading } from '@/app/ScreenHeading';
import { Card } from '@/ui';

/**
 * A primary section. Until the planning features arrive, each section shows its
 * empty state: one sentence about what will appear, and no competing actions
 * (app-shell spec: purposeful empty states).
 */
export function SectionPage({ section }: { section: SectionKey }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-6">
      <ScreenHeading>{t(`sections.${section}.title`)}</ScreenHeading>
      <Card>
        <p className="text-base text-text-muted">{t(`sections.${section}.empty`)}</p>
      </Card>
    </div>
  );
}
