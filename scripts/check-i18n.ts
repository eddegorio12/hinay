/**
 * Checks that every language under locales/ has exactly the strings English has.
 * Usage: pnpm check:i18n [localesDir]
 *
 * For each language folder and namespace file it reports:
 * - keys missing from the translation, or present only in the translation;
 * - missing or extra namespace files, and invalid JSON;
 * - plural keys (key_one, key_other, ...) missing a form the language's plural rules need;
 * - {{placeholders}} that differ from English;
 * - empty strings and values that are not strings or nested objects.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const BASE_LANGUAGE = 'en';

export interface I18nProblem {
  /** e.g. "fil/common.json" */
  file: string;
  key?: string;
  message: string;
}

/** namespace -> parsed JSON */
export type Catalog = Record<string, unknown>;

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;
const PLACEHOLDER = /\{\{\s*-?\s*([^\s,}]+)[^}]*\}\}/g;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Flattens nested messages to "a.b.c" -> string, reporting values that are not strings. */
export function flattenMessages(
  messages: unknown,
  file: string,
  problems: I18nProblem[],
  prefix = '',
): Map<string, string> {
  const flat = new Map<string, string>();
  if (!isObject(messages)) {
    problems.push({ file, message: 'The file must contain a JSON object.' });
    return flat;
  }
  for (const [name, value] of Object.entries(messages)) {
    const key = prefix ? `${prefix}.${name}` : name;
    if (typeof value === 'string') {
      if (value.trim() === '') problems.push({ file, key, message: 'Empty string.' });
      flat.set(key, value);
    } else if (isObject(value)) {
      for (const [k, v] of flattenMessages(value, file, problems, key)) flat.set(k, v);
    } else {
      problems.push({ file, key, message: 'Value must be a string or a nested object.' });
    }
  }
  return flat;
}

/** Names used in {{placeholders}}, e.g. "{{count}} of {{total, number}}" -> count, total. */
export function placeholders(text: string): Set<string> {
  return new Set([...text.matchAll(PLACEHOLDER)].map((match) => match[1] ?? ''));
}

function pluralCategories(language: string): string[] {
  try {
    return new Intl.PluralRules(language).resolvedOptions().pluralCategories;
  } catch {
    return ['one', 'other'];
  }
}

const sameSet = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x));
const show = (set: Set<string>) => (set.size ? [...set].map((p) => `{{${p}}}`).join(', ') : 'none');

/** Compares one namespace of a translation against the same namespace in English. */
export function compareMessages(
  base: unknown,
  target: unknown,
  language: string,
  namespace: string,
): I18nProblem[] {
  const file = `${language}/${namespace}.json`;
  const problems: I18nProblem[] = [];
  const baseFlat = flattenMessages(base, `${BASE_LANGUAGE}/${namespace}.json`, problems);
  const targetFlat = flattenMessages(target, file, problems);

  // Plural groups are defined by English: a base key with an "_other" form.
  const pluralBases = new Set(
    [...baseFlat.keys()].filter((k) => k.endsWith('_other')).map((k) => k.replace(PLURAL_SUFFIX, '')),
  );
  const pluralBaseOf = (key: string) => {
    const stripped = key.replace(PLURAL_SUFFIX, '');
    return stripped !== key && pluralBases.has(stripped) ? stripped : null;
  };
  const required = pluralCategories(language);

  const comparePlaceholders = (key: string, baseTexts: string[], targetTexts: string[]) => {
    const expected = new Set(baseTexts.flatMap((t) => [...placeholders(t)]));
    const actual = new Set(targetTexts.flatMap((t) => [...placeholders(t)]));
    if (!sameSet(expected, actual)) {
      problems.push({
        file,
        key,
        message: `Placeholders differ from English: expected ${show(expected)}, found ${show(actual)}.`,
      });
    }
  };

  for (const [key, text] of baseFlat) {
    if (pluralBaseOf(key)) continue;
    const translated = targetFlat.get(key);
    if (translated === undefined) {
      problems.push({ file, key, message: 'Missing: this key exists in English only.' });
    } else {
      comparePlaceholders(key, [text], [translated]);
    }
  }

  for (const pluralBase of pluralBases) {
    const forms = (flat: Map<string, string>) =>
      [...flat].filter(([key]) => pluralBaseOf(key) === pluralBase).map(([, text]) => text);
    const targetForms = forms(targetFlat);
    if (targetForms.length === 0) {
      problems.push({ file, key: pluralBase, message: 'Missing: this plural key exists in English only.' });
      continue;
    }
    for (const category of required) {
      if (!targetFlat.has(`${pluralBase}_${category}`)) {
        problems.push({
          file,
          key: `${pluralBase}_${category}`,
          message: `Missing plural form "${category}" required by ${language} plural rules.`,
        });
      }
    }
    comparePlaceholders(pluralBase, forms(baseFlat), targetForms);
  }

  for (const key of targetFlat.keys()) {
    const pluralBase = pluralBaseOf(key);
    if (pluralBase) {
      const category = key.slice(pluralBase.length + 1);
      if (!required.includes(category)) {
        problems.push({ file, key, message: `Plural form "${category}" is not used by ${language}.` });
      }
    } else if (!baseFlat.has(key)) {
      problems.push({ file, key, message: 'Extra: this key does not exist in English.' });
    }
  }

  return problems;
}

/** Compares every namespace of a translation against English. */
export function compareCatalogs(base: Catalog, target: Catalog, language: string): I18nProblem[] {
  const problems: I18nProblem[] = [];
  for (const namespace of Object.keys(base)) {
    if (!(namespace in target)) {
      problems.push({ file: `${language}/${namespace}.json`, message: 'Missing namespace file.' });
    } else {
      problems.push(...compareMessages(base[namespace], target[namespace], language, namespace));
    }
  }
  for (const namespace of Object.keys(target)) {
    if (!(namespace in base)) {
      problems.push({
        file: `${language}/${namespace}.json`,
        message: `Extra namespace file: ${BASE_LANGUAGE}/${namespace}.json does not exist.`,
      });
    }
  }
  return problems;
}

function readCatalog(dir: string, language: string, problems: I18nProblem[]): Catalog {
  const catalog: Catalog = {};
  for (const name of readdirSync(join(dir, language)).filter((n) => n.endsWith('.json'))) {
    const namespace = name.slice(0, -'.json'.length);
    try {
      catalog[namespace] = JSON.parse(readFileSync(join(dir, language, name), 'utf8'));
    } catch (error) {
      problems.push({ file: `${language}/${name}`, message: `Invalid JSON: ${(error as Error).message}` });
    }
  }
  return catalog;
}

/** Checks every language folder in a locales directory against its English folder. */
export function checkLocalesDir(localesDir: string): I18nProblem[] {
  const problems: I18nProblem[] = [];
  if (!existsSync(join(localesDir, BASE_LANGUAGE))) {
    return [{ file: `${BASE_LANGUAGE}/`, message: `The base language folder is missing in ${localesDir}.` }];
  }
  const languages = readdirSync(localesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  const base = readCatalog(localesDir, BASE_LANGUAGE, problems);
  for (const namespace of Object.keys(base)) {
    // Validates the English values themselves (empty strings, non-string values).
    flattenMessages(base[namespace], `${BASE_LANGUAGE}/${namespace}.json`, problems);
  }

  for (const language of languages) {
    if (language === BASE_LANGUAGE) continue;
    try {
      Intl.getCanonicalLocales(language);
    } catch {
      problems.push({ file: `${language}/`, message: 'Folder name is not a valid language code.' });
      continue;
    }
    const target = readCatalog(localesDir, language, problems);
    // English-side value problems are reported once above, so keep only this language's.
    problems.push(
      ...compareCatalogs(base, target, language).filter((p) => !p.file.startsWith(`${BASE_LANGUAGE}/`)),
    );
  }
  return problems;
}

const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const dir = resolve(process.argv[2] ?? 'locales');
  const problems = checkLocalesDir(dir);
  if (problems.length > 0) {
    for (const p of problems) console.error(`✗ ${p.file}${p.key ? ` ${p.key}` : ''}\n    ${p.message}`);
    console.error(`\n${problems.length} translation problem(s) found.`);
    process.exit(1);
  }
  console.log('✓ All translations match the English keys and placeholders.');
}
