/**
 * JavaScript bundle budget (design.md, decision 11).
 *
 * Reads Vite's build manifest so that "initial JS" means exactly what a first
 * visit downloads: the entry chunk plus everything it imports statically.
 * Lazily loaded chunks (routes, the Filipino locale, animation features) are
 * checked one by one against a smaller budget.
 *
 * Usage: pnpm build && pnpm check:bundle [distDir]
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

export const INITIAL_JS_BUDGET = 200 * 1024;
export const LAZY_CHUNK_BUDGET = 60 * 1024;

export interface ManifestChunk {
  file: string;
  isEntry?: boolean;
  isDynamicEntry?: boolean;
  imports?: string[];
  dynamicImports?: string[];
}
export type Manifest = Record<string, ManifestChunk>;

export interface BundleReport {
  initialFiles: string[];
  initialBytes: number;
  lazy: { file: string; bytes: number }[];
  problems: string[];
}

/** Files reachable from the entries through static imports only. */
export function initialFiles(manifest: Manifest): Set<string> {
  const seen = new Set<string>();
  const visit = (key: string) => {
    const chunk = manifest[key];
    if (!chunk || seen.has(chunk.file)) return;
    seen.add(chunk.file);
    for (const imported of chunk.imports ?? []) visit(imported);
  };
  for (const [key, chunk] of Object.entries(manifest)) if (chunk.isEntry) visit(key);
  return seen;
}

export function checkBundle(manifest: Manifest, gzipSize: (file: string) => number): BundleReport {
  const initial = [...initialFiles(manifest)].filter((f) => f.endsWith('.js'));
  const initialBytes = initial.reduce((sum, f) => sum + gzipSize(f), 0);
  const lazyFiles = new Set(
    Object.values(manifest)
      .map((c) => c.file)
      .filter((f) => f.endsWith('.js') && !initial.includes(f)),
  );
  const lazy = [...lazyFiles].map((file) => ({ file, bytes: gzipSize(file) }));

  const problems: string[] = [];
  if (initialBytes > INITIAL_JS_BUDGET) {
    problems.push(`Initial JS is ${kb(initialBytes)} gzip, over the ${kb(INITIAL_JS_BUDGET)} budget`);
  }
  for (const chunk of lazy) {
    if (chunk.bytes > LAZY_CHUNK_BUDGET) {
      problems.push(
        `${chunk.file} is ${kb(chunk.bytes)} gzip, over the ${kb(LAZY_CHUNK_BUDGET)} lazy-chunk budget`,
      );
    }
  }
  return { initialFiles: initial, initialBytes, lazy, problems };
}

export const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const dist = resolve(process.argv[2] ?? 'dist');
  const manifest = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8')) as Manifest;
  const report = checkBundle(
    manifest,
    (file) => gzipSync(readFileSync(join(dist, file)), { level: 9 }).length,
  );

  console.log(`Initial JS: ${kb(report.initialBytes)} gzip (budget ${kb(INITIAL_JS_BUDGET)})`);
  for (const f of report.initialFiles) console.log(`  ${f}`);
  console.log(`Lazy chunks (budget ${kb(LAZY_CHUNK_BUDGET)} each):`);
  for (const c of [...report.lazy].sort((a, b) => b.bytes - a.bytes))
    console.log(`  ${kb(c.bytes).padStart(9)}  ${c.file}`);

  if (report.problems.length > 0) {
    for (const p of report.problems) console.error(`✗ ${p}`);
    process.exit(1);
  }
  console.log('✓ Bundle is within budget.');
}
