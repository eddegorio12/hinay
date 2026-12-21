import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ScreenHeading } from '@/app/ScreenHeading';
import { formatNumber } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { buttonClasses, Card } from '@/ui';
import { MealCard } from './MealCard';
import { PlanButton } from './PlanButton';
import { TargetMeter } from './TargetMeter';
import { useMealPlan } from './useMealPlan';
import { mealsOn } from './view';
import { WhySheet } from './WhySheet';

/** Today (meal-planning spec, "Plan shown across sections"). */
export function TodayScreen() {
  const { t } = useTranslation('plan');
  const { t: tc } = useTranslation();
  const language = useLanguage();
  const view = useMealPlan();
  const num = (n: number) => formatNumber(n, language, { maximumFractionDigits: 0 });

  const body = (() => {
    switch (view.status) {
      case 'loading':
        return null;
      case 'no-profile':
        return (
          <Card className="flex flex-col gap-4">
            <p className="text-base text-text-muted">{tc('sections.today.empty')}</p>
            <Link to="/onboarding/goal" className={buttonClasses('primary', true)}>
              {t('today.start')}
            </Link>
          </Card>
        );
      case 'ineligible':
        return (
          <Card className="flex flex-col gap-3" data-testid="today-ineligible">
            <h2 className="text-lg font-bold">{t('today.ineligibleTitle')}</h2>
            <p>{t('today.ineligibleBody')}</p>
            <Link to="/settings/profile" className={buttonClasses('secondary', true)}>
              {t('today.profileLink')}
            </Link>
          </Card>
        );
      case 'no-plan':
        return (
          <Card className="flex flex-col gap-4">
            <p className="text-base text-text-muted">{t('today.noPlan')}</p>
            <PlanButton profile={view.profile} label={t('today.makePlan')} />
          </Card>
        );
      case 'ready': {
        const { record, flags, profile } = view;
        if (flags.ended || flags.dayIndex === null) {
          return (
            <Card className="flex flex-col gap-4" data-testid="plan-ended">
              <p className="text-base text-text-muted">{t('today.ended')}</p>
              {profile ? <PlanButton profile={profile} label={t('today.planNext')} /> : null}
            </Card>
          );
        }
        const day = record.plan.days[flags.dayIndex]!;
        return (
          <>
            <section aria-labelledby="today-meals" className="flex flex-col gap-3">
              <h2 id="today-meals" className="text-xl font-bold">
                {t('today.mealsHeading')}
              </h2>
              {mealsOn(record, flags.dayIndex).map((meal) => (
                <MealCard key={meal.slot} meal={meal} record={record} />
              ))}
            </section>
            <Card as="section" aria-labelledby="today-progress" className="flex flex-col gap-3">
              <h2 id="today-progress" className="text-lg font-bold">
                {t('today.progressHeading')}
              </h2>
              <TargetMeter
                label={t('today.energy')}
                value={day.perPerson.kcal}
                target={record.targets.kcal}
                text={t('today.ofTarget', {
                  value: `${num(day.perPerson.kcal)} kcal`,
                  target: `${num(record.targets.kcal)} kcal`,
                })}
              />
              <TargetMeter
                label={t('today.protein')}
                value={day.perPerson.protein}
                target={record.targets.protein}
                text={t('today.ofTarget', {
                  value: `${num(day.perPerson.protein)} g`,
                  target: `${num(record.targets.protein)} g`,
                })}
              />
              <WhySheet
                title={t('targets.title')}
                triggerLabel={t('targets.why')}
                reasons={[...record.targets.kcalReasons, ...record.targets.proteinReasons.slice(0, 1)]}
                record={record}
              />
            </Card>
          </>
        );
      }
    }
  })();

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeading>{tc('sections.today.title')}</ScreenHeading>
      {body}
    </div>
  );
}
