import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { PlanRecord } from '@/data';
import type { PlannedMeal } from '@/engine';
import { formatNumber } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { Card } from '@/ui';
import { pick } from './text';
import { WhySheet } from './WhySheet';

/** One planned meal: what to eat, how much rice, nutrition per person and why it was chosen. */
export function MealCard({ meal, record }: { meal: PlannedMeal; record: PlanRecord }) {
  const { t } = useTranslation('plan');
  const language = useLanguage();
  const name = pick(record.text.recipes[meal.recipeId]?.name, language);
  const num = (n: number) => formatNumber(n, language, { maximumFractionDigits: 1 });
  return (
    <Card as="article" className="flex flex-col gap-2" data-testid={`meal-${meal.slot}`}>
      <p className="text-sm font-semibold tracking-wide text-text-muted uppercase">
        {t(`meal.${meal.slot}`)}
        {meal.leftovers ? ` · ${t('meal.leftovers')}` : ''}
      </p>
      <h3 className="text-lg font-bold">
        <Link to={`/meals/${meal.recipeId}`} className="underline-offset-4 hover:underline">
          {name}
        </Link>
      </h3>
      <p className="text-sm">
        {meal.portion !== 1
          ? `${t('meal.portion', { count: meal.portion, servings: num(meal.portion) })} · `
          : ''}
        {meal.riceCups > 0
          ? t('meal.rice', { count: meal.riceCups, cups: num(meal.riceCups) })
          : t('meal.noRice')}
      </p>
      <p className="text-sm text-text-muted">
        {t('meal.perPerson', { kcal: num(meal.perPerson.kcal), protein: num(meal.perPerson.protein) })}
      </p>
      <WhySheet
        title={t('meal.whyTitle', { name })}
        triggerLabel={t('meal.why')}
        reasons={meal.reasons}
        record={record}
      />
    </Card>
  );
}
