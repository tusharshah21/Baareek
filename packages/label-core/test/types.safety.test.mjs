import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { expect, it } from 'vitest';

// The proof that an unconfirmed value cannot reach speech: the compiler refuses it.
it('passing an unconfirmed value to speech does not compile', { timeout: 60_000 }, () => {
  const folder = fileURLToPath(new URL('..', import.meta.url));
  const fixture = fileURLToPath(new URL('./compile-fail/speech.ts', import.meta.url));
  const { config } = ts.readConfigFile(folder + 'tsconfig.json', ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, folder);
  const program = ts.createProgram([fixture], { ...options, noEmit: true, noUnusedLocals: false });
  const found = ts.getPreEmitDiagnostics(program).map(({ file, start }) => file?.fileName.split('/').pop() + ':' + ((file?.getLineAndCharacterOfPosition(start ?? 0).line ?? 0) + 1));

  const lines = readFileSync(fixture, 'utf8').split('\n');
  const expected = lines.flatMap((line, index) => (line.endsWith('// must not compile') ? ['speech.ts:' + (index + 1)] : []));
  expect(expected.length).toBeGreaterThan(10);
  expect([...new Set(found)]).toEqual(expected);
});
