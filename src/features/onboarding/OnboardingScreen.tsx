import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { saveProfile, useProfile, useSettings } from '@/data';
import { ScreenHeading } from '@/app/ScreenHeading';
import { planForProfile } from '@/features/meal-plan/actions';
import { Button, Card } from '@/ui';
import { STEPS, toProfile, validateAll, validateStep, type Errors, type FieldName, type Step } from './draft';
import {
  ActivityFields,
  BodyFields,
  BudgetFields,
  EligibilityFields,
  ExclusionFields,
  GoalFields,
  type FieldsProps,
} from './ProfileFields';
import { ReviewSummary } from './ReviewSummary';
import { useOnboardingDraft } from './store';

const FIELDS: Record<Exclude<Step, 'review'>, (props: FieldsProps) => React.ReactNode> = {
  goal: GoalFields,
  body: BodyFields,
  activity: ActivityFields,
  eligibility: EligibilityFields,
  budget: BudgetFields,
  exclusions: ExclusionFields,
};

/** Which step shows each field, to send the user back to the first problem. */
const STEP_OF: Record<FieldName, Step> = {
  goal: 'goal',
  sex: 'body',
  age: 'body',
  height: 'body',
  weight: 'body',
  activity: 'activity',
  eligibility: 'eligibility',
  budget: 'budget',
  household: 'budget',
};

/**
 * Onboarding (user-profile spec): one short step at a time. Answers live in an
 * in-memory draft and are saved only on "Make my plan"; leaving part-way saves
 * nothing.
 */
export function OnboardingScreen() {
  const { t } = useTranslation('plan');
  const navigate = useNavigate();
  const params = useParams();
  const { settings, isLoading: settingsLoading } = useSettings();
  const profile = useProfile();
  const { draft, update, reset } = useOnboardingDraft();
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const step = (STEPS as readonly string[]).includes(params.step ?? '') ? (params.step as Step) : null;
  if (!step) return <Navigate to="/onboarding/goal" replace />;
  if (profile.isLoading || settingsLoading) return null;
  if (profile.value && !saving) return <Navigate to="/settings/profile" replace />;

  const index = STEPS.indexOf(step);
  const units = settings.units;
  const go = (target: Step) => {
    setErrors({});
    navigate(`/onboarding/${target}`);
  };

  const onNext = () => {
    const found = validateStep(step, draft, units);
    setErrors(found);
    if (Object.keys(found).length === 0) go(STEPS[index + 1]!);
  };

  const onConfirm = async () => {
    const found = validateAll(draft, units);
    const first = Object.keys(found)[0] as FieldName | undefined;
    if (first) {
      setErrors(found);
      navigate(`/onboarding/${STEP_OF[first]}`);
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      const now = new Date().toISOString();
      const saved = await saveProfile(toProfile(draft, units, now));
      if (saved.eligibility === 'eligible') await planForProfile(saved);
      reset();
      navigate('/', { replace: true });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  const Fields = step === 'review' ? null : FIELDS[step];

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeading>{t('onboarding.title')}</ScreenHeading>
      <p className="text-sm font-semibold text-text-muted" data-testid="onboarding-progress">
        {t('onboarding.progress', { step: index + 1, total: STEPS.length })}
      </p>
      <Card className="flex flex-col gap-4">
        {Fields ? (
          <Fields draft={draft} update={update} errors={errors} units={units} />
        ) : (
          <ReviewSummary draft={draft} units={units} onChange={go} />
        )}
      </Card>
      {failed ? (
        <p role="alert" className="font-semibold text-danger">
          {t('today.error')}
        </p>
      ) : null}
      <div className="flex gap-3">
        {index > 0 ? (
          <Button onClick={() => go(STEPS[index - 1]!)} disabled={saving}>
            {t('onboarding.back')}
          </Button>
        ) : null}
        {step === 'review' ? (
          <Button variant="primary" block onClick={() => void onConfirm()} disabled={saving}>
            {saving ? t('onboarding.saving') : t('onboarding.confirm')}
          </Button>
        ) : (
          <Button variant="primary" block onClick={onNext}>
            {t('onboarding.next')}
          </Button>
        )}
      </div>
    </div>
  );
}
