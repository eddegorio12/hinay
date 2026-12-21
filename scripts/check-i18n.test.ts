// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkLocalesDir, compareMessages, placeholders } from './check-i18n.ts';

const en = {
  nav: { today: 'Today', plan: 'Plan' },
  backup: { lastBackup: 'Last backup: {{date}}' },
  snoozed_one: 'For {{count}} day',
  snoozed_other: 'For {{count}} days',
};
const fil = {
  nav: { today: 'Ngayon', plan: 'Plano' },
  backup: { lastBackup: 'Huling backup: {{date}}' },
  snoozed_one: 'Sa loob ng {{count}} araw',
  snoozed_other: 'Sa loob ng {{count}} araw',
};

let dir: string;
function locale(language: string, namespace: string, messages: unknown) {
  mkdirSync(join(dir, language), { recursive: true });
  writeFileSync(join(dir, language, `${namespace}.json`), JSON.stringify(messages));
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'forma-locales-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('checkLocalesDir', () => {
  it('passes on the real locales folder', () => {
    expect(checkLocalesDir('locales')).toEqual([]);
  });

  it('passes when keys, plurals and placeholders match', () => {
    locale('en', 'common', en);
    locale('fil', 'common', fil);
    expect(checkLocalesDir(dir)).toEqual([]);
  });

  it('fails when a key exists only in English', () => {
    locale('en', 'common', { ...en, nav: { ...en.nav, meals: 'Meals' } });
    locale('fil', 'common', fil);
    expect(checkLocalesDir(dir)).toEqual([
      { file: 'fil/common.json', key: 'nav.meals', message: 'Missing: this key exists in English only.' },
    ]);
  });

  it('fails when a key exists only in the translation', () => {
    locale('en', 'common', en);
    locale('fil', 'common', { ...fil, nav: { ...fil.nav, meals: 'Pagkain' } });
    expect(checkLocalesDir(dir)).toEqual([
      { file: 'fil/common.json', key: 'nav.meals', message: 'Extra: this key does not exist in English.' },
    ]);
  });

  it('fails on mismatched placeholders', () => {
    locale('en', 'common', en);
    locale('fil', 'common', { ...fil, backup: { lastBackup: 'Huling backup: {{petsa}}' } });
    const [problem] = checkLocalesDir(dir);
    expect(problem?.key).toBe('backup.lastBackup');
    expect(problem?.message).toMatch(/expected \{\{date\}\}, found \{\{petsa\}\}/);
  });

  it('fails on missing plural forms, missing and extra namespaces, empty strings and bad JSON', () => {
    locale('en', 'common', en);
    locale('en', 'meals', { title: 'Meals' });
    const { snoozed_one: _omit, ...withoutOne } = fil;
    locale('fil', 'common', { ...withoutOne, nav: { today: '', plan: 'Plano' } });
    locale('fil', 'extra', { x: 'y' });
    mkdirSync(join(dir, 'ceb'));
    writeFileSync(join(dir, 'ceb', 'common.json'), '{ not json');

    const messages = checkLocalesDir(dir).map((p) => `${p.file} ${p.key ?? ''} ${p.message}`);
    expect(messages).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^fil\/common\.json snoozed_one Missing plural form "one"/),
        expect.stringMatching(/^fil\/common\.json nav\.today Empty string/),
        expect.stringMatching(/^fil\/meals\.json\s+Missing namespace file/),
        expect.stringMatching(/^fil\/extra\.json\s+Extra namespace file/),
        expect.stringMatching(/^ceb\/common\.json\s+Invalid JSON/),
        expect.stringMatching(/^ceb\/meals\.json\s+Missing namespace file/),
      ]),
    );
  });

  it('fails when the English folder is missing', () => {
    locale('fil', 'common', fil);
    expect(checkLocalesDir(dir)[0]?.message).toMatch(/base language folder is missing/);
  });
});

describe('compareMessages', () => {
  it('flags plural forms the language does not use', () => {
    const problems = compareMessages(en, { ...fil, snoozed_few: 'x {{count}}' }, 'fil', 'common');
    expect(problems.map((p) => p.message)).toEqual(['Plural form "few" is not used by fil.']);
  });

  it('requires every plural form of languages with more categories', () => {
    const problems = compareMessages(
      en,
      { ...fil, snoozed_one: '{{count}}', snoozed_other: '{{count}}' },
      'pl',
      'common',
    );
    expect(problems.map((p) => p.key)).toEqual(['snoozed_few', 'snoozed_many']);
  });
});

describe('placeholders', () => {
  it('reads names with formats and unescaped prefixes', () => {
    expect([...placeholders('{{count}} of {{ total, number }} by {{- name}}')]).toEqual([
      'count',
      'total',
      'name',
    ]);
  });
});
