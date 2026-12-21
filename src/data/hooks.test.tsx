import { Profiler } from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeDatabase } from './db';
import { useMeta, useSettings, useStorageStatus } from './hooks';
import { setMeta, updateSettings } from './repositories';
import { resetDataLayer } from './test-helpers';

let renders = 0;

function SettingsConsumer() {
  const { settings, isLoading } = useSettings();
  return <p data-testid="settings">{isLoading ? 'loading' : `${settings.theme}/${settings.accent}`}</p>;
}

function MetaConsumer() {
  const { value, isLoading } = useMeta('lastBackupAt');
  return <p data-testid="meta">{isLoading ? 'loading' : (value ?? 'never')}</p>;
}

function StatusConsumer() {
  return <p data-testid="status">{useStorageStatus() ?? 'opening'}</p>;
}

function countRender() {
  renders += 1;
}

function Screen() {
  return (
    <>
      <Profiler id="settings" onRender={countRender}>
        <SettingsConsumer />
      </Profiler>
      <MetaConsumer />
      <StatusConsumer />
    </>
  );
}

beforeEach(async () => {
  await resetDataLayer();
  renders = 0;
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await closeDatabase();
});

describe.each([
  ['IndexedDB', 'ready', () => {}],
  [
    'in-memory fallback',
    'unavailable',
    () => {
      vi.stubGlobal('indexedDB', undefined);
    },
  ],
] as const)('data hooks with %s (task 4.5)', (_label, expectedStatus, setup) => {
  it('re-renders consumers after a settings change without a manual refresh', async () => {
    setup();
    render(<Screen />);

    expect(await screen.findByText('system/lime')).toBeInTheDocument();
    expect(screen.getByTestId('status')).toHaveTextContent(expectedStatus);
    const rendersBefore = renders;

    await act(() => updateSettings({ theme: 'dark', accent: 'mint' }));

    expect(await screen.findByText('dark/mint')).toBeInTheDocument();
    expect(renders).toBeGreaterThan(rendersBefore);
  });

  it('re-renders meta consumers after a meta change', async () => {
    setup();
    render(<Screen />);
    expect(await screen.findByText('never')).toBeInTheDocument();

    await act(() => setMeta('lastBackupAt', '2026-12-21T09:00:00.000Z'));

    expect(await screen.findByText('2026-12-21T09:00:00.000Z')).toBeInTheDocument();
  });
});

describe('useSettings', () => {
  it('starts with a loading state', () => {
    render(<SettingsConsumer />);
    expect(screen.getByTestId('settings')).toHaveTextContent('loading');
  });
});
