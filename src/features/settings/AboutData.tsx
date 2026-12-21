import { useTranslation } from 'react-i18next';
import { ScreenHeading } from '@/app/ScreenHeading';
import { useCatalog } from '@/features/meal-plan/catalog';
import { localDate } from '@/features/meal-plan/text';
import { formatDate } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { Card } from '@/ui';

/** Sources, retrieval dates and license of the content collection (food-catalog spec). */
export function AboutData() {
  const { t } = useTranslation('plan');
  const language = useLanguage();
  const { catalog } = useCatalog();
  return (
    <div className="flex flex-col gap-6">
      <ScreenHeading>{t('settings.aboutTitle')}</ScreenHeading>
      <Card className="flex flex-col gap-4">
        <p>{t('settings.aboutIntro')}</p>
        <ul className="flex flex-col gap-3" data-testid="data-sources">
          {(catalog?.sources ?? []).map((source) => (
            <li key={source.id}>
              <p className="font-semibold">{source.name}</p>
              <p className="text-sm text-text-muted">
                {t('settings.retrieved', { date: formatDate(localDate(source.retrieved), language) })}
              </p>
              {source.url ? <p className="text-sm break-all">{source.url}</p> : null}
            </li>
          ))}
        </ul>
        <p>{t('settings.license')}</p>
        <p className="text-sm text-text-muted">{t('settings.estimates')}</p>
      </Card>
    </div>
  );
}
