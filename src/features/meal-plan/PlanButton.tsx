import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlannedMeal } from '@/engine';
import type { Profile } from '@/lib/profile';
import { Button } from '@/ui';
import { planForProfile } from './actions';

/** Makes a plan starting today. Shows progress and an error the user can retry. */
export function PlanButton({
  profile,
  label,
  avoid,
  variant = 'primary',
  onDone,
}: {
  profile: Profile;
  label: string;
  avoid?: readonly Pick<PlannedMeal, 'day' | 'slot' | 'recipeId'>[];
  variant?: 'primary' | 'secondary';
  onDone?: () => void;
}) {
  const { t } = useTranslation('plan');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await planForProfile(profile, { avoid });
      onDone?.();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <Button variant={variant} block onClick={() => void run()} disabled={busy}>
        {busy ? t('onboarding.saving') : label}
      </Button>
      {failed ? (
        <p role="alert" className="font-semibold text-danger">
          {t('today.error')}
        </p>
      ) : null}
    </div>
  );
}
