// Runs before every commit. Anything that fails, or cannot run, blocks the commit.
import { execFileSync, spawnSync } from 'node:child_process';

const FORBIDDEN = /^private\/|(^|\/)\.env(?!\.example$)|\.(wav|mp3|m4a|ogg|opus|flac)$/i;

const staged = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);
const forbidden = staged.filter((name) => FORBIDDEN.test(name));
if (forbidden.length > 0) {
  console.error('These files must never be committed:\n  ' + forbidden.join('\n  '));
  process.exit(1);
}

const steps = [
  ['gitleaks', ['git', '--pre-commit', '--redact', '--staged', '--no-banner']],
  [process.execPath, ['scripts/floor-guard.mjs']],
];
for (const [command, args] of steps) {
  const { status, error } = spawnSync(command, args, { stdio: 'inherit' });
  if (error) console.error(`Could not run ${command}: ${error.message}. Install it, then open a new terminal.`);
  if (status !== 0) process.exit(1);
}
