import { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Settings as SettingsIcon } from 'lucide-react';
import { useMeta, useStorageStatus } from '@/data';
import { IconButton, SectionTransition } from '@/ui';
import { InstallSuggestion } from '@/features/install/InstallSuggestion';
import { markInAppNavigation } from './focus';
import { Navigation } from './Navigation';

/** Shell around every primary section and settings: header, content, navigation. */
export function Layout() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const welcome = useMeta('welcomeCompletedAt');
  const storageStatus = useStorageStatus();
  const firstPath = useRef(location.pathname);

  useEffect(() => {
    if (location.pathname !== firstPath.current) markInAppNavigation();
  }, [location.pathname]);

  if (welcome.isLoading) return null;
  if (!welcome.value && storageStatus !== 'unavailable') return <Navigate to="/welcome" replace />;

  return (
    <div className="min-h-dvh md:pl-24">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-accent px-4 py-3 font-semibold text-on-accent focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t('a11y.skipToContent')}
      </a>

      {storageStatus === 'unavailable' && (
        <p role="status" className="bg-surface-2 px-4 py-3 text-sm text-text">
          {t('notices.storageUnavailable')}
        </p>
      )}

      <header className="mx-auto flex max-w-2xl items-center justify-between px-4 pt-4 md:px-8">
        <span className="text-xl font-extrabold tracking-tight text-text italic">{t('app.name')}</span>
        {location.pathname !== '/settings' && (
          <IconButton
            icon={SettingsIcon}
            label={t('nav.settings')}
            variant="tertiary"
            onClick={() => navigate('/settings')}
          />
        )}
      </header>

      <main id="main" className="mx-auto max-w-2xl px-4 pt-4 pb-28 md:px-8 md:pb-12">
        {location.pathname === '/' && <InstallSuggestion />}
        <SectionTransition sectionKey={location.pathname}>
          <Outlet />
        </SectionTransition>
      </main>

      <Navigation />
    </div>
  );
}
