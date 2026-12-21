/**
 * Field groups for the planning profile, shared by onboarding (one group per
 * step) and the profile editor (all groups on one screen).
 */
import { useTranslation } from 'react-i18next';
import type { UnitSystem } from '@/lib/preferences';
import { ACTIVITIES, EXCLUSIONS, GOALS, SEXES, type Eligibility, type Exclusion } from '@/lib/profile';
import type { Activity, Goal, Sex } from '@/engine';
import { Card, Checkbox, NumberField, RadioGroup } from '@/ui';
import type { Draft, Errors, FieldError } from './draft';

export interface FieldsProps {
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
  errors: Errors;
  units: UnitSystem;
}

function useErrorText() {
  const { t } = useTranslation('plan');
  return (error: FieldError | undefined): string | undefined => {
    if (!error) return undefined;
    switch (error.key) {
      case 'range':
        return t('onboarding.errors.range', { min: error.min, max: error.max });
      case 'required':
        return t('onboarding.errors.required');
      case 'whole':
        return t('onboarding.errors.whole');
      case 'adult':
        return t('onboarding.errors.adult');
    }
  };
}

function ChoiceError({ error }: { error: FieldError | undefined }) {
  const { t } = useTranslation('plan');
  return error ? (
    <p className="text-sm font-semibold text-danger">{t('onboarding.errors.required')}</p>
  ) : null;
}

export function GoalFields({ draft, update, errors }: FieldsProps) {
  const { t } = useTranslation('plan');
  return (
    <div className="flex flex-col gap-2">
      <RadioGroup<Goal>
        label={t('onboarding.goal.label')}
        value={draft.goal ?? ('' as Goal)}
        onValueChange={(goal) => update({ goal })}
        options={GOALS.map((value) => ({ value, label: t(`onboarding.goal.${value}`) }))}
      />
      <ChoiceError error={errors.goal} />
    </div>
  );
}

export function BodyFields({ draft, update, errors, units }: FieldsProps) {
  const { t } = useTranslation('plan');
  const errorText = useErrorText();
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <RadioGroup<Sex>
          label={t('onboarding.body.sexLabel')}
          value={draft.sex ?? ('' as Sex)}
          onValueChange={(sex) => update({ sex })}
          options={SEXES.map((value) => ({ value, label: t(`onboarding.body.${value}`) }))}
        />
        <ChoiceError error={errors.sex} />
      </div>
      <NumberField
        label={t('onboarding.body.age')}
        value={draft.age}
        onValueChange={(age) => update({ age })}
        error={errorText(errors.age)}
      />
      {units === 'metric' ? (
        <NumberField
          label={t('onboarding.body.heightCm')}
          decimal
          value={draft.heightCm}
          onValueChange={(heightCm) => update({ heightCm })}
          error={errorText(errors.height)}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label={t('onboarding.body.heightFeet')}
            value={draft.heightFeet}
            onValueChange={(heightFeet) => update({ heightFeet })}
            error={errorText(errors.height)}
          />
          <NumberField
            label={t('onboarding.body.heightInches')}
            value={draft.heightInches}
            onValueChange={(heightInches) => update({ heightInches })}
          />
        </div>
      )}
      <NumberField
        label={units === 'metric' ? t('onboarding.body.weightKg') : t('onboarding.body.weightLb')}
        decimal
        value={draft.weight}
        onValueChange={(weight) => update({ weight })}
        error={errorText(errors.weight)}
      />
    </div>
  );
}

export function ActivityFields({ draft, update, errors }: FieldsProps) {
  const { t } = useTranslation('plan');
  return (
    <div className="flex flex-col gap-2">
      <RadioGroup<Activity>
        label={t('onboarding.activity.label')}
        value={draft.activity ?? ('' as Activity)}
        onValueChange={(activity) => update({ activity })}
        options={ACTIVITIES.map((value) => ({
          value,
          label: t(`onboarding.activity.${value}`),
          description: t(`onboarding.activity.${value}Hint`),
        }))}
      />
      <ChoiceError error={errors.activity} />
    </div>
  );
}

export function EligibilityFields({ draft, update, errors }: FieldsProps) {
  const { t } = useTranslation('plan');
  return (
    <div className="flex flex-col gap-3">
      <RadioGroup<'no' | 'yes'>
        label={t('onboarding.eligibility.label')}
        value={
          draft.eligibility === 'eligible' ? 'no' : draft.eligibility === 'ineligible' ? 'yes' : ('' as 'no')
        }
        onValueChange={(answer) =>
          update({ eligibility: (answer === 'no' ? 'eligible' : 'ineligible') satisfies Eligibility })
        }
        options={[
          { value: 'no', label: t('onboarding.eligibility.no') },
          { value: 'yes', label: t('onboarding.eligibility.yes') },
        ]}
      />
      <ChoiceError error={errors.eligibility} />
      {draft.eligibility === 'ineligible' ? (
        <Card className="flex flex-col gap-2 border border-border-strong" data-testid="ineligible-notice">
          <h2 className="text-lg font-bold">{t('onboarding.eligibility.ineligibleTitle')}</h2>
          <p>{t('onboarding.eligibility.ineligibleBody')}</p>
        </Card>
      ) : null}
    </div>
  );
}

export function BudgetFields({ draft, update, errors }: FieldsProps) {
  const { t } = useTranslation('plan');
  const errorText = useErrorText();
  return (
    <div className="flex flex-col gap-5">
      <NumberField
        label={t('onboarding.budget.budget')}
        hint={t('onboarding.budget.budgetHint')}
        value={draft.budget}
        onValueChange={(budget) => update({ budget })}
        error={errorText(errors.budget)}
      />
      <NumberField
        label={t('onboarding.budget.household')}
        value={draft.household}
        onValueChange={(household) => update({ household })}
        error={errorText(errors.household)}
      />
    </div>
  );
}

export function ExclusionFields({ draft, update }: FieldsProps) {
  const { t } = useTranslation('plan');
  const toggle = (exclusion: Exclusion, on: boolean) =>
    update({
      exclusions: on
        ? [...draft.exclusions.filter((e) => e !== exclusion), exclusion]
        : draft.exclusions.filter((e) => e !== exclusion),
    });
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-lg font-bold">{t('onboarding.exclusions.label')}</legend>
      {EXCLUSIONS.map((exclusion) => (
        <Checkbox
          key={exclusion}
          label={t(`onboarding.exclusions.${exclusion}`)}
          checked={draft.exclusions.includes(exclusion)}
          onCheckedChange={(on) => toggle(exclusion, on)}
        />
      ))}
      <p className="mt-2 rounded-lg border border-border-strong p-3 text-sm" data-testid="allergy-disclaimer">
        {t('onboarding.exclusions.allergy')}
      </p>
    </fieldset>
  );
}
