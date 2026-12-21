import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { buttonClasses } from '@/ui';
import { ScreenHeading } from './ScreenHeading';

export function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-4">
      <ScreenHeading>{t('notFound.title')}</ScreenHeading>
      <p className="text-text-muted">{t('notFound.body')}</p>
      <Link to="/" className={buttonClasses('primary')}>
        {t('notFound.action')}
      </Link>
    </div>
  );
}
