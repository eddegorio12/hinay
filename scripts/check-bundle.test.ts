// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { checkBundle, initialFiles, type Manifest } from './check-bundle.ts';

const manifest: Manifest = {
  'index.html': {
    file: 'assets/index.js',
    isEntry: true,
    imports: ['_vendor.js'],
    dynamicImports: ['src/plan.tsx'],
  },
  '_vendor.js': { file: 'assets/vendor.js', imports: ['_shared.js'] },
  '_shared.js': { file: 'assets/shared.js' },
  'src/plan.tsx': { file: 'assets/plan.js', isDynamicEntry: true, imports: ['_shared.js'] },
  'index.css': { file: 'assets/index.css' },
};

describe('check-bundle', () => {
  it('counts only the entry and its static imports as initial', () => {
    expect([...initialFiles(manifest)].sort()).toEqual([
      'assets/index.js',
      'assets/shared.js',
      'assets/vendor.js',
    ]);
  });

  it('passes when within budget', () => {
    const report = checkBundle(manifest, () => 10 * 1024);
    expect(report.initialBytes).toBe(30 * 1024);
    expect(report.lazy).toEqual([{ file: 'assets/plan.js', bytes: 10 * 1024 }]);
    expect(report.problems).toEqual([]);
  });

  it('fails when initial JS or a lazy chunk is over budget', () => {
    const sizes: Record<string, number> = {
      'assets/index.js': 150 * 1024,
      'assets/vendor.js': 60 * 1024,
      'assets/shared.js': 1024,
      'assets/plan.js': 61 * 1024,
    };
    const report = checkBundle(manifest, (f) => sizes[f] ?? 0);
    expect(report.problems).toHaveLength(2);
  });
});
