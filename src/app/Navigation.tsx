import { NavLink } from 'react-router';
import { useTranslation } from 'react-i18next';
import { cn } from '@/ui';
import { SECTIONS } from './sections';

/**
 * Primary navigation: a bottom bar on phones, a side rail from 768 px up.
 * The set and order of sections never change (app-shell spec).
 */
export function Navigation() {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('nav.label')}
      className={cn(
        'fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]',
        'md:inset-y-0 md:right-auto md:left-0 md:w-24 md:border-t-0 md:border-r md:pt-6 md:pb-0',
      )}
    >
      <ul className="mx-auto flex max-w-xl justify-around md:h-full md:flex-col md:justify-start md:gap-2">
        {SECTIONS.map(({ key, path, icon: Icon }) => (
          <li key={key} className="flex-1 md:flex-none">
            <NavLink
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[var(--size-target)] min-w-[var(--size-target)] flex-col items-center justify-center gap-1 rounded-md px-1 py-2',
                  'text-xs font-semibold transition-colors',
                  isActive ? 'text-accent' : 'text-text-muted hover:text-text',
                )
              }
            >
              <Icon aria-hidden="true" className="size-6" strokeWidth={2.25} />
              <span>{t(`nav.${key}`)}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
