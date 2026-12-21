import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Share2 } from 'lucide-react';
import { setGroceryCheck, useSettings } from '@/data';
import { ScreenHeading } from '@/app/ScreenHeading';
import { SHOPPING_CATEGORIES } from '@/engine';
import { formatDate, formatFoodMass } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { Button, buttonClasses, Card, Checkbox, useToast } from '@/ui';
import { PriceSheet } from './PriceSheet';
import { groceryListText } from './share';
import { formatPesos, localDate, pick } from './text';
import { useMealPlan } from './useMealPlan';

/** The week's grocery list (grocery-list spec). */
export function GroceryScreen() {
  const { t } = useTranslation('plan');
  const { t: tc } = useTranslation();
  const language = useLanguage();
  const { settings } = useSettings();
  const toast = useToast();
  const view = useMealPlan();
  // Show a tap at once; the stored value takes over when the write is read back.
  const [pending, setPending] = useState<Record<string, boolean>>({});

  const heading = <ScreenHeading>{t('groceries.title')}</ScreenHeading>;
  if (view.status !== 'ready') {
    return (
      <div className="flex flex-col gap-6">
        {heading}
        {view.status === 'loading' ? null : (
          <Card>
            <p className="text-base text-text-muted">{tc('sections.meals.empty')}</p>
          </Card>
        )}
      </div>
    );
  }

  const { record, grocery, flags, checks, overrides, catalog } = view;
  const total = t('groceries.total', { amount: formatPesos(grocery.totalCentavos, language) });
  const mass = (grams: number) => formatFoodMass(grams, settings.units, language);

  const share = async () => {
    const text = groceryListText(grocery, record.text, language, { title: t('groceries.shareTitle'), total });
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: t('groceries.shareTitle'), text });
        return;
      }
    } catch (error) {
      if ((error as { name?: string }).name === 'AbortError') return;
    }
    await navigator.clipboard?.writeText(text);
    toast.show({ title: t('groceries.copied') });
  };

  return (
    <div className="flex flex-col gap-6">
      <Link to="/plan" className={buttonClasses('tertiary')}>
        {t('groceries.backToPlan')}
      </Link>
      {heading}
      <Card className="flex flex-col gap-1" data-testid="grocery-total">
        <p className="text-2xl font-extrabold">{total}</p>
        {grocery.oldestReferenceDate ? (
          <p className="text-sm text-text-muted">
            {t('groceries.pricesAsOf', {
              date: formatDate(localDate(grocery.oldestReferenceDate), language),
            })}
          </p>
        ) : null}
        {grocery.userPricedLines > 0 ? (
          <p className="text-sm text-text-muted">
            {t('groceries.userPriced', { count: grocery.userPricedLines })}
          </p>
        ) : null}
        {flags.stalePrices ? (
          <p className="text-sm font-semibold" data-testid="stale-prices">
            {t('groceries.stale')}
          </p>
        ) : null}
      </Card>
      <Button onClick={() => void share()}>
        <Share2 aria-hidden="true" className="size-5" />
        {t('groceries.share')}
      </Button>

      {SHOPPING_CATEGORIES.map((category) => {
        const lines = grocery.lines.filter((l) => l.category === category);
        if (lines.length === 0) return null;
        return (
          <section key={category} aria-labelledby={`cat-${category}`} className="flex flex-col gap-2">
            <h2 id={`cat-${category}`} className="text-lg font-bold">
              {t(`groceries.categories.${category}`)}
            </h2>
            <ul className="flex flex-col gap-2">
              {lines.map((line) => {
                const ingredient = record.text.ingredients[line.ingredientId];
                const name = pick(ingredient?.name, language);
                const buyText = line.buy
                  .map((b) => `${b.count} × ${pick(ingredient?.units[b.unitId], language)}`)
                  .join(' + ');
                return (
                  <li key={line.ingredientId}>
                    <Card className="flex flex-col gap-1" data-testid="grocery-line">
                      <div className="flex items-start justify-between gap-3">
                        <Checkbox
                          label={name}
                          description={buyText}
                          checked={pending[line.ingredientId] ?? checks[line.ingredientId] ?? false}
                          onCheckedChange={(checked) => {
                            setPending((current) => ({ ...current, [line.ingredientId]: checked }));
                            void setGroceryCheck(record.id, line.ingredientId, checked);
                          }}
                        />
                        <span className="shrink-0 pt-2 font-semibold">
                          {formatPesos(line.centavos, language)}
                        </span>
                      </div>
                      <p className="text-sm text-text-muted">
                        {t('groceries.need', { amount: mass(line.needGrams) })}
                        {line.leftoverGrams > 0
                          ? ` · ${t('groceries.leftover', { amount: mass(line.leftoverGrams) })}`
                          : ''}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {line.buy.map((b) => {
                          const override = overrides.find((o) => o.unit === b.unitId);
                          const reference =
                            catalog?.referencePrices.find((p) => p.unit === b.unitId)?.centavos ??
                            (record.prices[b.unitId]?.userSet
                              ? undefined
                              : record.prices[b.unitId]?.centavos);
                          return (
                            <PriceSheet
                              key={b.unitId}
                              unitId={b.unitId}
                              unitName={`${name} (${pick(ingredient?.units[b.unitId], language)})`}
                              referenceCentavos={reference}
                              userCentavos={override?.centavos}
                            />
                          );
                        })}
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
