import { resolve } from 'node:path';

const spikeRoot = resolve(import.meta.dirname, '..');
const repoRoot = resolve(spikeRoot, '..');

export const paths = {
  spikeRoot,
  repoRoot,
  buildSpecs: resolve(spikeRoot, 'build', 'specs'),
  results: resolve(spikeRoot, 'results'),
  report: resolve(spikeRoot, 'spike-report.md'),
  // Self-built calculators: safe to commit.
  synthetic: resolve(repoRoot, 'fixtures', 'workbooks', 'synthetic'),
  // Real customer files: never commit (see .gitignore).
  private: resolve(repoRoot, 'fixtures', 'workbooks', 'private'),
};

export const corpusDirs = [paths.synthetic, paths.private];
