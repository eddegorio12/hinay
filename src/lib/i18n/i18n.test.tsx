import { act, render, screen } from '@testing-library/react';
import { useTranslation } from 'react-i18next';
import { beforeEach, describe, expect, it } from 'vitest';
import { i18n, initI18n, setLanguage } from './i18n';
import { I18nProvider } from './provider';
import { useLanguage } from './hooks';

function TodayHeading() {
  const { t } = useTranslation();
  const language = useLanguage();
  return (
    <main>
      <h1>{t('nav.today')}</h1>
      <p data-testid="language">{language}</p>
      <p data-testid="snoozed">{t('pwa.install.snoozed', { count: 30 })}</p>
    </main>
  );
}

beforeEach(async () => {
  await initI18n('en');
});

describe('i18n', () => {
  it('starts in English with bundled resources and sets <html lang>', () => {
    render(<TodayHeading />);
    expect(screen.getByRole('heading')).toHaveTextContent('Today');
    expect(document.documentElement.lang).toBe('en');
  });

  it('switches to Filipino without a reload: same DOM node, new text, new lang', async () => {
    render(
      <I18nProvider>
        <TodayHeading />
      </I18nProvider>,
    );
    const heading = screen.getByRole('heading');
    expect(heading).toHaveTextContent('Today');

    await act(() => setLanguage('fil'));

    expect(screen.getByRole('heading')).toBe(heading);
    expect(heading).toHaveTextContent('Ngayon');
    expect(screen.getByTestId('language')).toHaveTextContent('fil');
    expect(screen.getByTestId('snoozed')).toHaveTextContent('sa loob ng 30 araw');
    expect(document.documentElement.lang).toBe('fil');

    await act(() => setLanguage('en'));
    expect(heading).toHaveTextContent('Today');
    expect(document.documentElement.lang).toBe('en');
  });

  it('shows English when a Filipino string is missing, never the key', async () => {
    i18n.addResource('en', 'common', 'testOnly.englishOnly', 'Only in English');
    await setLanguage('fil');
    expect(i18n.exists('testOnly.englishOnly', { lng: 'fil', fallbackLng: false })).toBe(false);

    function Label() {
      const { t } = useTranslation();
      // Key added at runtime, so it is not in the typed resources.
      return <p>{t('testOnly.englishOnly' as never)}</p>;
    }
    render(<Label />);
    expect(screen.getByText('Only in English')).toBeInTheDocument();
  });

  it('uses plural forms with interpolation', async () => {
    expect(i18n.t('backup.passphrase.tooShort', { count: 8 })).toBe(
      'The passphrase must be at least 8 characters long.',
    );
    expect(i18n.t('pwa.install.snoozed', { count: 1 })).toMatch(/for 1 day\./);
    await setLanguage('fil');
    expect(i18n.t('backup.passphrase.tooShort', { count: 8 })).toBe(
      'Dapat hindi bababa sa 8 character ang passphrase.',
    );
  });

  it('lets the last of two overlapping language changes win', async () => {
    await Promise.all([setLanguage('fil'), setLanguage('en')]);
    expect(i18n.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });
});
