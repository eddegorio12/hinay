import { useTranslation } from 'react-i18next';
import { HelpCircle } from 'lucide-react';
import type { PlanRecord } from '@/data';
import type { Reason } from '@/engine';
import { Button, Sheet, SheetContent, SheetTrigger } from '@/ui';
import { useReasonText } from './text';

/** "Why this?": the reasons behind a meal or a target (meal-planning and nutrition-targets specs). */
export function WhySheet({
  title,
  reasons,
  record,
  triggerLabel,
}: {
  title: string;
  reasons: readonly Reason[];
  record: PlanRecord | null;
  triggerLabel: string;
}) {
  const { t } = useTranslation();
  const text = useReasonText(record);
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="tertiary" className="self-start">
          <HelpCircle aria-hidden="true" className="size-5" />
          {triggerLabel}
        </Button>
      </SheetTrigger>
      <SheetContent title={title} closeLabel={t('actions.close')}>
        <ul className="flex list-disc flex-col gap-2 pl-5" data-testid="why-reasons">
          {reasons.map((reason, index) => (
            <li key={index}>{text(reason)}</li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
