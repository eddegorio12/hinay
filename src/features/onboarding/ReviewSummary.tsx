import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/lib/i18n';
import { formatCurrency, formatHeight, formatWeight } from '@/lib/format';
import type { UnitSystem } from '@/lib/preferences';
import { Button } from '@/ui';
import { draftHeightCm, draftWeightKg, parseNumber, type Draft, type Step } from './draft';

/** The answers so far, each with a way back to its step. */
export function ReviewSummary({
  draft,
  units,
  onChange,
}: {
  draft: Draft;
  units: UnitSystem;
  onChange: (step: Step) => void;
}) {
  const { t } = useTranslation('plan');
  const language = useLanguage();
  const height = draftHeightCm(draft, units);
  const weight = draftWeightKg(draft, units);
  const budget = parseNumber(draft.budget);
  const dash = '–';
  const rows: { step: Step; label: string; value: string }[] = [
    {
      step: 'goal',
      label: t('onboarding.goal.label'),
      value: draft.goal ? t(`onboarding.goal.${draft.goal}`) : dash,
    },
    {
      step: 'body',
      label: t('onboarding.body.title'),
      value: [
        draft.sex ? t(`onboarding.body.${draft.sex}`) : dash,
        draft.age ? `${draft.age}` : dash,
        height && !Number.isNaN(height) ? formatHeight(height, units, language) : dash,
        weight && !Number.isNaN(weight) ? formatWeight(weight, units, language) : dash,
      ].join(' · '),
    },
    {
      step: 'activity',
      label: t('onboarding.activity.label'),
      value: draft.activity ? t(`onboarding.activity.${draft.activity}`) : dash,
    },
    {
      step: 'eligibility',
      label: t('onboarding.eligibility.label'),
      value:
        draft.eligibility === 'eligible'
          ? t('onboarding.eligibility.no')
          : draft.eligibility === 'ineligible'
            ? t('onboarding.eligibility.yes')
            : dash,
    },
    {
      step: 'budget',
      label: t('onboarding.budget.title'),
      value: `${budget && !Number.isNaN(budget) ? formatCurrency(budget, language) : dash} · ${draft.household}`,
    },
    {
      step: 'exclusions',
      label: t('onboarding.exclusions.label'),
      value:
        draft.exclusions.length > 0
          ? draft.exclusions.map((e) => t(`onboarding.exclusions.${e}`)).join(', ')
          : t('onboarding.review.none'),
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-bold">{t('onboarding.review.title')}</h2>
      <dl className="flex flex-col gap-3">
        {rows.map((row) => (
          <div key={row.step} className="flex items-start justify-between gap-3">
            <div>
              <dt className="text-sm text-text-muted">{row.label}</dt>
              <dd className="font-semibold">{row.value}</dd>
            </div>
            <Button
              variant="tertiary"
              onClick={() => onChange(row.step)}
              aria-label={`${t('onboarding.review.change')}: ${row.label}`}
            >
              {t('onboarding.review.change')}
            </Button>
          </div>
        ))}
      </dl>
    </div>
  );
}
