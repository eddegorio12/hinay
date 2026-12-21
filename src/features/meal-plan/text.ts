import { useTranslation } from 'react-i18next';
import type { PlanRecord } from '@/data';
import { addDays, type Reason } from '@/engine';
import type { LocalizedText } from '@/lib/catalog-types';
import { formatCurrency, formatNumber, formatWeekday, formatWeight } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import type { Language } from '@/lib/preferences';

export function pick(text: LocalizedText | undefined, language: Language): string {
  return text ? text[language] || text.en : '';
}

/** A calendar date ("2026-12-21") as a local Date at midnight, for formatting. */
export function localDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

export function formatPesos(centavos: number, language: Language): string {
  return formatCurrency(Math.round(centavos) / 100, language);
}

/** Turns engine reason codes into sentences in the user's language. */
export function useReasonText(record: PlanRecord | null) {
  const { t } = useTranslation('reasons');
  const language = useLanguage();
  const num = (n: number) => formatNumber(n, language, { maximumFractionDigits: 1 });
  return (reason: Reason): string => {
    switch (reason.code) {
      case 'energy-estimate':
        return t('energy-estimate', { kcal: num(reason.params.restingKcal) });
      case 'activity-level':
        return t('activity-level', {
          factor: formatNumber(reason.params.factor, language, { maximumFractionDigits: 3 }),
        });
      case 'goal-adjustment': {
        const pct = reason.params.percent;
        return t('goal-adjustment', { percent: `${pct > 0 ? '+' : ''}${num(pct)}` });
      }
      case 'midpoint-estimate':
        return t('midpoint-estimate');
      case 'raised-to-floor':
        return t('raised-to-floor', { kcal: num(reason.params.floorKcal) });
      case 'protein-per-kg':
        return t('protein-per-kg', {
          grams: num(reason.params.gramsPerKg),
          weight: formatWeight(reason.params.weightKg, 'metric', language),
        });
      case 'estimate-not-advice':
        return t('estimate-not-advice');
      case 'protein-fit':
        return t('protein-fit', { grams: num(reason.params.protein) });
      case 'energy-fit':
        return t('energy-fit', { kcal: num(reason.params.kcal) });
      case 'low-cost':
        return t('low-cost', { amount: formatPesos(reason.params.centavos, language) });
      case 'shares-ingredient':
        return t('shares-ingredient', {
          ingredient: pick(
            record?.text.ingredients[reason.params.ingredientId]?.name,
            language,
          ).toLowerCase(),
        });
      case 'cooked-for-leftovers':
        return t('cooked-for-leftovers');
      case 'leftovers':
        return t('leftovers', {
          day: record
            ? formatWeekday(localDate(addDays(record.plan.startDate, reason.params.fromDay)), language)
            : '',
        });
      case 'limited-variety':
        return t('limited-variety');
      case 'budget-swap':
        return t('budget-swap');
    }
  };
}
