import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { saveProfile, useCurrentPlan, useProfile, useSettings } from '@/data';
import { ScreenHeading } from '@/app/ScreenHeading';
import { planForProfile } from '@/features/meal-plan/actions';
import { todayIso } from '@/features/meal-plan/today';
import { fromProfile, toProfile, validateAll, type Draft, type Errors } from '@/features/onboarding/draft';
import {
  ActivityFields,
  BodyFields,
  BudgetFields,
  EligibilityFields,
  ExclusionFields,
  GoalFields,
} from '@/features/onboarding/ProfileFields';
import { planningProfileChanged, type Profile } from '@/lib/profile';
import { AlertDialog, AlertDialogContent, Button, buttonClasses, Card, useToast } from '@/ui';

function Editor({ profile }: { profile: Profile }) {
  const { t } = useTranslation('plan');
  const { settings } = useSettings();
  const plan = useCurrentPlan(todayIso());
  const toast = useToast();
  const [draft, setDraft] = useState<Draft>(() => fromProfile(profile, settings.units));
  const [errors, setErrors] = useState<Errors>({});
  const [saved, setSaved] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  const update = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));
  const props = { draft, update, errors, units: settings.units };

  const onSave = async () => {
    const found = validateAll(draft, settings.units);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setFailed(false);
    try {
      const next = await saveProfile(
        toProfile(draft, settings.units, new Date().toISOString(), profile.completedAt),
      );
      toast.show({ title: t('settings.saved') });
      if (next.eligibility !== 'eligible') return;
      if (profile.eligibility === 'ineligible' || !plan.value) {
        // Changing the answer later: targets and a plan are made right away.
        await planForProfile(next);
      } else if (planningProfileChanged(profile, next)) {
        setSaved(next); // Ask before changing the plan.
      }
    } catch {
      setFailed(true);
    }
  };

  const regenerate = async () => {
    if (!saved) return;
    try {
      await planForProfile(saved, { avoid: plan.value?.plan.meals });
    } catch {
      setFailed(true);
    } finally {
      setSaved(null);
    }
  };

  return (
    <>
      <Card className="flex flex-col gap-5">
        <GoalFields {...props} />
        <BodyFields {...props} />
        <ActivityFields {...props} />
        <EligibilityFields {...props} />
        <BudgetFields {...props} />
        <ExclusionFields {...props} />
      </Card>
      {failed ? (
        <p role="alert" className="font-semibold text-danger">
          {t('today.error')}
        </p>
      ) : null}
      <Button variant="primary" block onClick={() => void onSave()}>
        {t('settings.save')}
      </Button>
      <AlertDialog open={saved !== null} onOpenChange={(open) => !open && setSaved(null)}>
        <AlertDialogContent
          title={t('settings.regenerateTitle')}
          description={t('settings.regenerateBody')}
          cancelLabel={t('settings.regenerateNo')}
          actionLabel={t('settings.regenerateYes')}
          onAction={() => void regenerate()}
        />
      </AlertDialog>
    </>
  );
}

/** View and edit the planning profile (user-profile spec, "Editing the profile"). */
export function ProfileSettings() {
  const { t } = useTranslation('plan');
  const profile = useProfile();
  return (
    <div className="flex flex-col gap-6">
      <ScreenHeading>{t('settings.profileTitle')}</ScreenHeading>
      {profile.isLoading ? null : profile.value ? (
        <Editor key={profile.value.completedAt} profile={profile.value} />
      ) : (
        <Card className="flex flex-col gap-4">
          <p>{t('settings.noProfile')}</p>
          <Link to="/onboarding/goal" className={buttonClasses('primary', true)}>
            {t('today.start')}
          </Link>
        </Card>
      )}
    </div>
  );
}
