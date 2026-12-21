import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ScreenHeading } from '@/app/ScreenHeading';
import { addDays } from '@/engine';
import { formatDate, formatWeekday } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import type { Profile } from '@/lib/profile';
import type { PlanRecord } from '@/data';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTrigger,
  Button,
  buttonClasses,
  Card,
  useToast,
} from '@/ui';
import { planForProfile } from './actions';
import { formatPesos, localDate, pick } from './text';
import { useMealPlan } from './useMealPlan';
import { mealsOn } from './view';

function RegenerateButton({
  profile,
  record,
  label,
}: {
  profile: Profile;
  record: PlanRecord;
  label: string;
}) {
  const { t } = useTranslation('plan');
  const { t: tc } = useTranslation();
  const toast = useToast();
  const [failed, setFailed] = useState(false);
  const regenerate = async () => {
    setFailed(false);
    try {
      await planForProfile(profile, { avoid: record.plan.meals });
      toast.show({ title: t('plan.regenerated') });
    } catch {
      setFailed(true);
    }
  };
  return (
    <>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button block>{label}</Button>
        </AlertDialogTrigger>
        <AlertDialogContent
          title={t('plan.regenerateTitle')}
          description={t('plan.regenerateBody')}
          cancelLabel={tc('actions.cancel')}
          actionLabel={t('plan.regenerateConfirm')}
          onAction={() => void regenerate()}
        />
      </AlertDialog>
      {failed ? (
        <p role="alert" className="font-semibold text-danger">
          {t('today.error')}
        </p>
      ) : null}
    </>
  );
}

/** Plan: the week, its cost against the budget, and honest notices (meal-planning and food-prices specs). */
export function PlanScreen() {
  const { t } = useTranslation('plan');
  const { t: tc } = useTranslation();
  const language = useLanguage();
  const view = useMealPlan();

  if (view.status !== 'ready') {
    return (
      <div className="flex flex-col gap-6">
        <ScreenHeading>{tc('sections.plan.title')}</ScreenHeading>
        {view.status === 'loading' ? null : (
          <Card>
            <p className="text-base text-text-muted">{tc('sections.plan.empty')}</p>
          </Card>
        )}
      </div>
    );
  }

  const { record, grocery, flags, profile } = view;
  const { plan } = record;
  const money = (centavos: number) => formatPesos(centavos, language);
  const notice = (testId: string, children: React.ReactNode) => (
    <Card className="flex flex-col gap-2 border border-border-strong" data-testid={testId}>
      {children}
    </Card>
  );

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeading>{tc('sections.plan.title')}</ScreenHeading>
      <p className="text-lg font-semibold" data-testid="plan-cost">
        {t('plan.costLine', { cost: money(grocery.totalCentavos), budget: money(plan.budgetCentavos) })}
      </p>

      {plan.budgetStatus === 'below-cheapest'
        ? notice(
            'notice-below-cheapest',
            <>
              <h2 className="text-lg font-bold">{t('plan.belowCheapestTitle')}</h2>
              <p>
                {t('plan.belowCheapestBody', {
                  amount: money(plan.cheapestCostCentavos ?? plan.costCentavos),
                })}
              </p>
            </>,
          )
        : null}
      {!plan.aims.met
        ? notice(
            'notice-shortfall',
            <>
              <h2 className="text-lg font-bold">{t('plan.shortfallTitle')}</h2>
              {plan.aims.proteinPct < 90 ? (
                <p>{t('plan.shortfallProtein', { pct: plan.aims.proteinPct })}</p>
              ) : null}
              {Math.abs(plan.aims.energyPct - 100) > 10 ? (
                <p>{t('plan.shortfallEnergy', { pct: plan.aims.energyPct })}</p>
              ) : null}
              <p>
                {plan.estimatedBudgetCentavos
                  ? t('plan.shortfallEstimate', { amount: money(plan.estimatedBudgetCentavos) })
                  : t('plan.shortfallNoEstimate')}
              </p>
            </>,
          )
        : null}
      {flags.overBudget && plan.budgetStatus === 'within-budget'
        ? notice(
            'notice-over-budget',
            <p>{t('plan.overBudget', { amount: money(grocery.totalCentavos) })}</p>,
          )
        : null}
      {plan.lowVariety ? notice('notice-low-variety', <p>{t('plan.lowVariety')}</p>) : null}
      {(flags.olderData || flags.earlierSettings) && profile
        ? notice(
            'notice-outdated',
            <>
              {flags.earlierSettings ? <p>{t('plan.earlierSettings')}</p> : null}
              {flags.olderData ? <p>{t('plan.olderData')}</p> : null}
              <RegenerateButton profile={profile} record={record} label={t('plan.updatePlan')} />
            </>,
          )
        : null}

      <Link to="/plan/groceries" className={buttonClasses('primary', true)}>
        {t('plan.groceries')}
      </Link>

      <section aria-labelledby="plan-week" className="flex flex-col gap-3">
        <h2 id="plan-week" className="text-xl font-bold">
          {t('plan.week')}
        </h2>
        {plan.days.map((day) => {
          const date = localDate(addDays(plan.startDate, day.day));
          return (
            <Card as="article" key={day.day} className="flex flex-col gap-2" data-testid="plan-day">
              <h3 className="font-bold">
                {formatWeekday(date, language)} · {formatDate(date, language, { style: 'medium' })}
              </h3>
              <ul className="flex flex-col gap-1">
                {mealsOn(record, day.day).map((meal) => (
                  <li key={meal.slot} className="flex gap-2">
                    <span className="w-24 shrink-0 text-sm text-text-muted">{t(`meal.${meal.slot}`)}</span>
                    <Link to={`/meals/${meal.recipeId}`} className="underline-offset-4 hover:underline">
                      {pick(record.text.recipes[meal.recipeId]?.name, language)}
                      {meal.leftovers ? ` (${t('meal.leftovers')})` : ''}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </section>

      {profile && profile.eligibility === 'eligible' ? (
        <RegenerateButton profile={profile} record={record} label={t('plan.regenerate')} />
      ) : null}
    </div>
  );
}
