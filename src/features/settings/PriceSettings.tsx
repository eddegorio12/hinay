import { useTranslation } from 'react-i18next';
import { clearPriceOverride, usePriceOverrides } from '@/data';
import { ScreenHeading } from '@/app/ScreenHeading';
import { useCatalog } from '@/features/meal-plan/catalog';
import { formatPesos, pick } from '@/features/meal-plan/text';
import { useLanguage } from '@/lib/i18n';
import { Button, Card } from '@/ui';

/** The user's own prices: view and clear them (food-prices spec). */
export function PriceSettings() {
  const { t } = useTranslation('plan');
  const language = useLanguage();
  const overrides = usePriceOverrides();
  const { catalog } = useCatalog();

  const unitLabel = (unitId: string) => {
    for (const [id, text] of Object.entries(catalog?.ingredients ?? {})) {
      const unit = text.units[unitId];
      if (unit) return `${pick(catalog?.ingredients[id]?.name, language)} (${pick(unit, language)})`;
    }
    return unitId;
  };

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeading>{t('settings.pricesTitle')}</ScreenHeading>
      {overrides.isLoading ? null : overrides.value.length === 0 ? (
        <Card>
          <p className="text-text-muted">{t('settings.pricesEmpty')}</p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {overrides.value.map((override) => {
            const reference = catalog?.referencePrices.find((p) => p.unit === override.unit);
            return (
              <li key={override.unit}>
                <Card className="flex items-center justify-between gap-3" data-testid="price-override">
                  <div>
                    <p className="font-semibold">{unitLabel(override.unit)}</p>
                    <p>{formatPesos(override.centavos, language)}</p>
                    {reference ? (
                      <p className="text-sm text-text-muted">
                        {t('groceries.reference', { amount: formatPesos(reference.centavos, language) })}
                      </p>
                    ) : null}
                  </div>
                  <Button onClick={() => void clearPriceOverride(override.unit)}>
                    {t('settings.clear')}
                  </Button>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
