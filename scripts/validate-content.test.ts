// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { validateContentDir } from './validate-content.ts';

const valid = {
  id: 'ph',
  country: 'PH',
  locales: ['en', 'fil'],
  currency: 'PHP',
  license: 'CC-BY-SA-4.0',
  sources: [{ id: 'test-source', name: 'Test source', retrieved: '2026-12-21' }],
  lastUpdated: '2026-12-21',
};

let dir: string;
function collection(name: string, manifest: unknown) {
  mkdirSync(join(dir, name), { recursive: true });
  writeFileSync(join(dir, name, 'manifest.json'), JSON.stringify(manifest));
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'hinay-content-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('validateContentDir', () => {
  it('accepts the real content folder', () => {
    expect(validateContentDir('content')).toEqual([]);
  });

  it('accepts a valid collection', () => {
    collection('ph', valid);
    expect(validateContentDir(dir)).toEqual([]);
  });

  it('rejects a manifest with a missing source and a bad currency', () => {
    collection('ph', { ...valid, sources: [], currency: 'peso' });
    const messages = validateContentDir(dir).map((p) => p.message);
    expect(messages.some((m) => m.startsWith('sources'))).toBe(true);
    expect(messages.some((m) => m.startsWith('currency'))).toBe(true);
  });

  it('rejects a wrong license, unknown fields and a folder/id mismatch', () => {
    collection('id', { ...valid, id: 'id', license: 'MIT' });
    collection('in', { ...valid, id: 'ph' });
    collection('jp', { ...valid, id: 'jp', extra: true });
    expect(validateContentDir(dir)).toHaveLength(3);
  });

  it('reports invalid JSON and a missing manifest', () => {
    mkdirSync(join(dir, 'vn'));
    mkdirSync(join(dir, 'th'));
    writeFileSync(join(dir, 'th', 'manifest.json'), '{ not json');
    const messages = validateContentDir(dir).map((p) => p.message);
    expect(messages).toContain('Collection is missing manifest.json');
    expect(messages.some((m) => m.startsWith('Invalid JSON'))).toBe(true);
  });
});
