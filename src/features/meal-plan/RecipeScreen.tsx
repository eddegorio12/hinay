import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { useSettings } from '@/data';
import { ScreenHeading } from '@/app/ScreenHeading';
import { mealIngredientGrams } from '@/engine';
import { formatFoodMass, formatNumber } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { buttonClasses, Card } from '@/ui';
import { pick } from './text';
import { useMealPlan } from './useMealPlan';

/**
 * A recipe from the current plan: ingredients for the household, steps and
 * nutrition per serving. All text is rendered as plain text (food-catalog spec).
 */
export function RecipeScreen() {
  const { t } = useTranslation('plan');
  const { t: tc } = useTranslation();
  const language = useLanguage();
  const { settings } = useSettings();
  const { recipeId = '' } = useParams();
  const view = useMealPlan();
  if (view.status === 'loading') return null;

  const record = view.status === 'ready' ? view.record : null;
  const recipe = record?.catalog.recipes.find((r) => r.id === recipeId);
  const text = record?.text.recipes[recipeId];
  const back = (
    <Link to="/meals" className={buttonClasses('tertiary')}>
      {t('meals.backToMeals')}
    </Link>
  );
  if (!record || !recipe || !text) {
    return (
      <div className="flex flex-col gap-6">
        <ScreenHeading>{tc('sections.meals.title')}</ScreenHeading>
        <Card>
          <p>{t('meals.notFound')}</p>
        </Card>
        {back}
      </div>
    );
  }

  const household = record.plan.householdSize;
  const num = (n: number) => formatNumber(n, language, { maximumFractionDigits: 1 });
  return (
    <div className="flex flex-col gap-6">
      {back}
      <ScreenHeading>{pick(text.name, language)}</ScreenHeading>
      <Card as="section" aria-labelledby="ingredients" className="flex flex-col gap-3">
        <h2 id="ingredients" className="text-lg font-bold">
          {t('meals.ingredients')}
        </h2>
        <p className="text-sm text-text-muted">{t('meals.forHousehold', { count: household })}</p>
        <ul className="flex flex-col gap-1" data-testid="recipe-ingredients">
          {mealIngredientGrams(recipe, household, false).map(({ ingredient, grams }) => (
            <li key={ingredient} className="flex justify-between gap-3">
              <span>{pick(record.text.ingredients[ingredient]?.name, language)}</span>
              <span className="text-text-muted">{formatFoodMass(grams, settings.units, language)}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-text-muted">{t('meals.pantryNote')}</p>
      </Card>
      <Card as="section" aria-labelledby="steps" className="flex flex-col gap-3">
        <h2 id="steps" className="text-lg font-bold">
          {t('meals.steps')}
        </h2>
        <ol className="flex list-decimal flex-col gap-2 pl-5" data-testid="recipe-steps">
          {text.steps[language].map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      </Card>
      <Card as="section" aria-labelledby="nutrition" className="flex flex-col gap-2">
        <h2 id="nutrition" className="text-lg font-bold">
          {t('meals.nutrition')}
        </h2>
        <ul className="flex flex-col gap-1">
          <li>{t('meals.kcal', { value: num(recipe.perServing.kcal) })}</li>
          <li>{t('meals.protein', { value: num(recipe.perServing.protein) })}</li>
          <li>{t('meals.carbs', { value: num(recipe.perServing.carbs) })}</li>
          <li>{t('meals.fat', { value: num(recipe.perServing.fat) })}</li>
        </ul>
        <p className="text-sm text-text-muted">{t('meals.credit', { credit: text.credit })}</p>
      </Card>
    </div>
  );
}
