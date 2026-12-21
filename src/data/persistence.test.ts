import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getStoragePersistence, requestPersistentStorage } from './persistence';
import { getMeta } from './repositories';
import { resetDataLayer } from './test-helpers';

function stubStorage(storage: Partial<StorageManager> | undefined): void {
  Object.defineProperty(navigator, 'storage', { configurable: true, value: storage });
}

beforeEach(resetDataLayer);
afterEach(() => {
  Reflect.deleteProperty(navigator, 'storage');
});

describe('requestPersistentStorage (task 4.4)', () => {
  it('records "granted" when the browser grants persistence', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    stubStorage({ persist, persisted: vi.fn().mockResolvedValue(false) });

    expect(await requestPersistentStorage()).toBe('granted');
    expect(persist).toHaveBeenCalledOnce();
    expect(await getMeta('storagePersistence')).toBe('granted');
    expect(await getStoragePersistence()).toBe('granted');
  });

  it('records "denied" when the browser refuses', async () => {
    stubStorage({ persist: vi.fn().mockResolvedValue(false), persisted: vi.fn().mockResolvedValue(false) });
    expect(await requestPersistentStorage()).toBe('denied');
    expect(await getStoragePersistence()).toBe('denied');
  });

  it('records "denied" when the request throws', async () => {
    stubStorage({ persist: vi.fn().mockRejectedValue(new Error('nope')) });
    expect(await requestPersistentStorage()).toBe('denied');
  });

  it('records "unsupported" when the Storage API is missing', async () => {
    stubStorage(undefined);
    expect(await requestPersistentStorage()).toBe('unsupported');
    expect(await getStoragePersistence()).toBe('unsupported');
  });

  it('records "unsupported" when persist() is missing', async () => {
    stubStorage({ estimate: vi.fn() });
    expect(await requestPersistentStorage()).toBe('unsupported');
  });

  it('does not prompt again when storage is already persisted', async () => {
    const persist = vi.fn().mockResolvedValue(false);
    stubStorage({ persist, persisted: vi.fn().mockResolvedValue(true) });
    expect(await requestPersistentStorage()).toBe('granted');
    expect(persist).not.toHaveBeenCalled();
  });

  it('reports undefined before persistence was ever requested', async () => {
    expect(await getStoragePersistence()).toBeUndefined();
  });
});
