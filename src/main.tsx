import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Root } from '@/app/Root';
import { getSettings, openDatabase } from '@/data';
import { captureInstallPrompt } from '@/features/install/installPrompt';
import { initI18n, initialLanguage } from '@/lib/i18n';
import { DEFAULT_SETTINGS } from '@/lib/preferences';
import './index.css';

// Must run before anything awaits: Chromium can fire beforeinstallprompt early.
captureInstallPrompt();

// Open storage and load the language before the first render, so the first screen
// appears in the right language without a flash of English. openDatabase never
// rejects; when data is blocked (needs an update) settings fall back to defaults.
await openDatabase();
const settings = await getSettings().catch(() => DEFAULT_SETTINGS);
await initI18n(initialLanguage(settings.language));

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root is missing from index.html');

createRoot(container).render(
  <StrictMode>
    <Root initialSettings={settings} />
  </StrictMode>,
);
