import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { clearPriceOverride, setPriceOverride } from '@/data';
import { useLanguage } from '@/lib/i18n';
import { parseNumber } from '@/features/onboarding/draft';
import { Button, NumberField, Sheet, SheetClose, SheetContent, SheetTrigger } from '@/ui';
import { formatPesos } from './text';

/** Enter the price you actually pay for a purchasable unit (food-prices spec). */
export function PriceSheet({
  unitId,
  unitName,
  referenceCentavos,
  userCentavos,
}: {
  unitId: string;
  unitName: string;
  referenceCentavos: number | undefined;
  userCentavos: number | undefined;
}) {
  const { t } = useTranslation('plan');
  const { t: tc } = useTranslation();
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | undefined>();

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setValue(userCentavos !== undefined ? String(userCentavos / 100) : '');
      setError(undefined);
    }
  };
  const save = async () => {
    const pesos = parseNumber(value);
    if (pesos === undefined || Number.isNaN(pesos) || pesos <= 0 || pesos > 100_000) {
      setError(t('onboarding.errors.range', { min: 1, max: 100000 }));
      return;
    }
    await setPriceOverride(unitId, Math.round(pesos * 100));
    setOpen(false);
  };
  const clear = async () => {
    await clearPriceOverride(unitId);
    setOpen(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <Button variant="tertiary">
          {userCentavos !== undefined ? t('groceries.yourPrice') : t('groceries.setPrice')}
        </Button>
      </SheetTrigger>
      <SheetContent title={t('groceries.priceTitle', { unit: unitName })} closeLabel={tc('actions.close')}>
        {referenceCentavos !== undefined ? (
          <p className="text-sm text-text-muted">
            {t('groceries.reference', { amount: formatPesos(referenceCentavos, language) })}
          </p>
        ) : null}
        <NumberField
          label={t('groceries.priceLabel')}
          decimal
          value={value}
          onValueChange={setValue}
          error={error}
        />
        <Button variant="primary" block onClick={() => void save()}>
          {t('groceries.savePrice')}
        </Button>
        {userCentavos !== undefined ? (
          <Button block onClick={() => void clear()}>
            {t('groceries.clearPrice')}
          </Button>
        ) : (
          <SheetClose asChild>
            <Button block>{tc('actions.cancel')}</Button>
          </SheetClose>
        )}
      </SheetContent>
    </Sheet>
  );
}
