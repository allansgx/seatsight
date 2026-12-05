import { describe, expect, it } from 'vitest';

/**
 * The folder rules from CLAUDE.md, checked on every test run so the structure can't drift.
 * Paths below are relative to src/ (e.g. "domain/layout.ts").
 */

const raw = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/__tests__/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
});
const tests = import.meta.glob<string>('../**/__tests__/*.test.ts', { query: '?raw', import: 'default', eager: true });

const strip = (key: string) => key.replace(/^\.\.\//, '');
const sources = Object.entries(raw).map(([key, text]) => ({ path: strip(key), text }));
const known = new Set(sources.map((s) => s.path));

/** Folders a source file may live in. A new one needs a line in CLAUDE.md first. */
const FOLDERS = ['config', 'domain', 'store', 'three', 'ui', 'copy', 'design', 'audio', 'hooks', 'input'];
const ROOT_FILES = ['main.tsx', 'App.tsx', 'vite-env.d.ts'];

type Import = { spec: string; target: string | null; dynamic: boolean };

function resolve(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const parts = from.split('/').slice(0, -1);
  for (const p of spec.split('/')) {
    if (p === '..') parts.pop();
    else if (p !== '.') parts.push(p);
  }
  const base = parts.join('/');
  for (const ext of ['', '.ts', '.tsx', '/index.ts']) if (known.has(base + ext)) return base + ext;
  return base; // a non-TS asset (json, css)
}

function importsOf(path: string, text: string): Import[] {
  const out: Import[] = [];
  for (const m of text.matchAll(/(?:\bfrom\s+|^\s*import\s+)['"]([^'"]+)['"]/gm))
    out.push({ spec: m[1], target: resolve(path, m[1]), dynamic: false });
  for (const m of text.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g))
    out.push({ spec: m[1], target: resolve(path, m[1]), dynamic: true });
  return out;
}

const folderOf = (path: string) => (path.includes('/') ? path.split('/')[0] : '');
const inFolder = (folder: string) => sources.filter((s) => folderOf(s.path) === folder);

/** Every import of `folder` that `allowed` rejects, as "file → spec" lines (empty = rule holds). */
function violations(folder: string, allowed: (imp: Import, path: string) => boolean): string[] {
  return inFolder(folder).flatMap(({ path, text }) =>
    importsOf(path, text)
      .filter((imp) => !allowed(imp, path))
      .map((imp) => `${path} → ${imp.spec}`),
  );
}

describe('folder structure', () => {
  it('every source file lives in a known folder', () => {
    const stray = sources
      .map((s) => s.path)
      .filter((p) => (p.includes('/') ? !FOLDERS.includes(folderOf(p)) : !ROOT_FILES.includes(p)));
    expect(stray).toEqual([]);
  });

  it('domain is pure: it imports only domain and config', () => {
    const bad = violations('domain', (imp) => imp.target !== null && ['domain', 'config'].includes(folderOf(imp.target)));
    expect(bad).toEqual([]);
  });

  it('config imports only zod and its own room files', () => {
    const bad = violations('config', (imp) => imp.spec.startsWith('zod') || folderOf(imp.target ?? '') === 'config');
    expect(bad).toEqual([]);
  });

  it('the store never reaches into the scene, the interface or the audio engine', () => {
    const bad = violations('store', (imp) => !['three', 'ui', 'audio'].includes(folderOf(imp.target ?? '')));
    expect(bad).toEqual([]);
  });

  it('the 3D scene never imports the 2D interface', () => {
    expect(violations('three', (imp) => folderOf(imp.target ?? '') !== 'ui')).toEqual([]);
  });

  it('the 2D interface loads 3D only lazily, so it ships without three.js', () => {
    const bad = violations('ui', (imp) => {
      if (/^(three|@react-three|gsap)/.test(imp.spec)) return false;
      if (folderOf(imp.target ?? '') !== 'three') return true;
      return imp.dynamic && imp.target === 'three/CinemaCanvas.tsx';
    });
    expect(bad).toEqual([]);
  });

  it('copy is read through copy/index.ts only', () => {
    const bad = sources.flatMap(({ path, text }) =>
      path === 'copy/index.ts'
        ? []
        : importsOf(path, text)
            .filter((imp) => imp.target === 'copy/en.ts' || imp.target === 'copy/pt.ts')
            .map((imp) => `${path} → ${imp.spec}`),
    );
    expect(bad).toEqual([]);
  });
});

describe('tests', () => {
  it('every domain module is covered by a test', () => {
    const tested = new Set(
      Object.entries(tests).flatMap(([key, text]) =>
        importsOf(strip(key), text).map((imp) => imp.target).filter((t): t is string => t !== null),
      ),
    );
    const untested = inFolder('domain')
      .map((s) => s.path)
      .filter((p) => !tested.has(p));
    expect(untested).toEqual([]);
  });
});
