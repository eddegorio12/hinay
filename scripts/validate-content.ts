/**
 * Validates every community content collection under content/.
 * Usage: pnpm validate:content [contentDir]
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { collectionManifest } from '../content/schema/manifest.ts';

export interface ValidationProblem {
  file: string;
  message: string;
}

export function validateContentDir(contentDir: string): ValidationProblem[] {
  const problems: ValidationProblem[] = [];
  const collections = readdirSync(contentDir, { withFileTypes: true }).filter(
    (entry) => entry.isDirectory() && entry.name !== 'schema',
  );

  for (const collection of collections) {
    const file = join(contentDir, collection.name, 'manifest.json');
    if (!existsSync(file)) {
      problems.push({ file, message: 'Collection is missing manifest.json' });
      continue;
    }

    let data: unknown;
    try {
      data = JSON.parse(readFileSync(file, 'utf8'));
    } catch (error) {
      problems.push({ file, message: `Invalid JSON: ${(error as Error).message}` });
      continue;
    }

    const result = collectionManifest.safeParse(data);
    if (!result.success) {
      for (const issue of result.error.issues) {
        problems.push({ file, message: `${issue.path.join('.') || '(root)'}: ${issue.message}` });
      }
      continue;
    }

    if (result.data.id !== collection.name) {
      problems.push({ file, message: `id "${result.data.id}" must match folder name "${collection.name}"` });
    }
  }

  return problems;
}

const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const dir = resolve(process.argv[2] ?? 'content');
  const problems = validateContentDir(dir);
  if (problems.length > 0) {
    for (const p of problems) console.error(`✗ ${p.file}\n    ${p.message}`);
    console.error(`\n${problems.length} content problem(s) found.`);
    process.exit(1);
  }
  console.log('✓ All content collections are valid.');
}
