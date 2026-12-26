// Exceptions in the floor guard: one exact line, in one file, once. Each test builds a small throwaway repo.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const GUARD = readFileSync(new URL('./floor-guard.mjs', import.meta.url), 'utf8');
const OLD = "  expect(tank(15)).toBe('15 ml');";
const row = ({ file = 'a.test.ts', line = OLD, expires = '2999-01-01' } = {}) => `| E1 | ${file} | \`${line}\` | the rule changed | project owner | ${expires} |`;
const hash = (text) => createHash('sha256').update(text).digest('hex');

/** Runs the guard on a change from `before` to `after`, with `rows` in the table and `approved` rows known to the guard. */
function guard({ before, after, gone = [], rows = [row()], approved = rows }) {
  const dir = mkdtempSync(join(tmpdir(), 'floor-guard-'));
  try {
    const git = (...args) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'core.autocrlf=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, stdio: 'pipe' });
    const put = (files) => Object.entries(files).forEach(([name, lines]) => writeFileSync(join(dir, name), lines.join('\n') + '\n'));
    mkdirSync(join(dir, 'scripts'));
    const list = /const APPROVED = \[[^\]]*\]/;
    assert.match(GUARD, list);
    writeFileSync(join(dir, 'scripts', 'floor-guard.mjs'), GUARD.replace(list, () => `const APPROVED = ${JSON.stringify(approved.map(hash))}`));
    git('init', '-q', '-b', 'main');
    put({ ...before, 'CONSTRAINTS.md': ['## Exceptions'] });
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    put({ ...after, 'CONSTRAINTS.md': ['## Exceptions', ...rows] });
    for (const name of gone) rmSync(join(dir, name));
    if (gone.length > 0) git('add', '-A');
    const { status, stderr } = spawnSync(process.execPath, ['scripts/floor-guard.mjs', '--base', 'main'], { cwd: dir, encoding: 'utf8' });
    return { status, stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const blocks = (change, rule) => {
  const { status, stderr } = guard(change);
  assert.equal(status, 1, stderr);
  assert.match(stderr, new RegExp(`1 floor violation[^]*\\[${rule}\\]`));
};

test('allows the exact approved line in the exact file', () => {
  assert.deepEqual(guard({ before: { 'a.test.ts': ['x', OLD] }, after: { 'a.test.ts': ['x'] } }), { status: 0, stderr: '' });
});

test('blocks the same removal without an exception', () => {
  blocks({ before: { 'a.test.ts': ['x', OLD] }, after: { 'a.test.ts': ['x'] }, rows: [] }, 'assertion-removed');
});

test('blocks a second removal of the same line', () => {
  blocks({ before: { 'a.test.ts': [OLD, 'x', OLD] }, after: { 'a.test.ts': ['x'] } }, 'assertion-removed');
});

test('blocks a similar line, even beside the approved one', () => {
  for (const similar of [OLD.replaceAll('15', '16'), OLD.trim(), OLD + ' ', OLD.toUpperCase().replace('EXPECT', 'expect')]) {
    blocks({ before: { 'a.test.ts': [OLD, 'x', similar] }, after: { 'a.test.ts': ['x'] } }, 'assertion-removed');
  }
});

test('blocks the approved line in another file', () => {
  blocks({ before: { 'b.test.ts': ['x', OLD] }, after: { 'b.test.ts': ['x'] } }, 'assertion-removed');
});

test('an exception that was added without approval allows nothing and is reported', () => {
  const { status, stderr } = guard({ before: { 'a.test.ts': ['x', OLD] }, after: { 'a.test.ts': ['x'] }, approved: [] });
  assert.equal(status, 1);
  assert.match(stderr, /\[new-exception\][^]*\[assertion-removed\]/);
});

test('an approved exception that was edited afterwards allows nothing', () => {
  const { status, stderr } = guard({ before: { 'a.test.ts': ['x', OLD] }, after: { 'a.test.ts': ['x'] }, rows: [row({ expires: '2999-12-31' })], approved: [row()] });
  assert.equal(status, 1);
  assert.match(stderr, /\[new-exception\][^]*\[assertion-removed\]/);
});

test('an expired exception allows nothing', () => {
  blocks({ before: { 'a.test.ts': ['x', OLD] }, after: { 'a.test.ts': ['x'] }, rows: [row({ expires: '2020-01-01' })] }, 'assertion-removed');
});

test('an exception does not cover a deleted test file or a skipped test', () => {
  blocks({ before: { 'a.test.ts': ['x', OLD] }, after: { 'a.test.ts': ['x', ['it', 'skip()'].join('.')] } }, 'test-made-easier');
});

test('blocks a test that is skipped on a condition, or runs alone', () => {
  for (const how of ['skipIf(true)', 'runIf(false)', 'only']) {
    blocks({ before: { 'a.test.ts': ['x'] }, after: { 'a.test.ts': ['x', ['it', `${how}('x', y);`].join('.')] } }, 'test-made-easier');
  }
});

test('blocks a test file that is renamed so that it no longer runs', () => {
  const { status, stderr } = guard({ before: { 'a.test.ts': ['x', OLD] }, after: { 'a.old.ts': ['x', OLD] }, gone: ['a.test.ts'], rows: [] });
  assert.equal(status, 1);
  assert.match(stderr, /\[test-deleted\]/);
});
