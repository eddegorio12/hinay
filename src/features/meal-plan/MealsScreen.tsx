import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ScreenHeading } from '@/app/ScreenHeading';
import { useLanguage } from '@/lib/i18n';
import { Card } from '@/ui';
import { pick } from './text';
import { useMealPlan } from './useMealPlan';
import { weekRecipes } from './view';

/** Meals: the week's recipes (meal-planning spec). */
export function MealsScreen() {
  const { t } = useTranslation('plan');
  const { t: tc } = useTranslation();
  const language = useLanguage();
  const view = useMealPlan();

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeading>{tc('sections.meals.title')}</ScreenHeading>
      {view.status === 'loading' ? null : view.status !== 'ready' ? (
        <Card>
          <p className="text-base text-text-muted">{tc('sections.meals.empty')}</p>
        </Card>
      ) : (
        <section aria-labelledby="week-recipes" className="flex flex-col gap-3">
          <h2 id="week-recipes" className="text-xl font-bold">
            {t('meals.weekRecipes')}
          </h2>
          <ul className="flex flex-col gap-2">
            {weekRecipes(view.record).map(({ recipeId, days }) => (
              <li key={recipeId}>
                <Link
                  to={`/meals/${recipeId}`}
                  className="flex min-h-[var(--size-target)] flex-col justify-center rounded-lg bg-surface px-4 py-3 hover:bg-surface-2"
                >
                  <span className="font-semibold">
                    {pick(view.record.text.recipes[recipeId]?.name, language)}
                  </span>
                  <span className="text-sm text-text-muted">{t('meals.days', { count: days })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
