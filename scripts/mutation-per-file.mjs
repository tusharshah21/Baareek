// Stryker checks the average. CONSTRAINTS.md asks for the score in every file, so read its report and check each one.
import { readFileSync } from 'node:fs';

const [report, minimum] = [process.argv[2], Number(process.argv[3])];
const { files } = JSON.parse(readFileSync(report, 'utf8'));
let failed = Object.keys(files).length === 0;
for (const [name, { mutants }] of Object.entries(files)) {
  const count = (...states) => mutants.filter((mutant) => states.includes(mutant.status)).length;
  const caught = count('Killed', 'Timeout');
  const total = caught + count('Survived', 'NoCoverage');
  const score = total === 0 ? 100 : (100 * caught) / total;
  if (score < minimum) failed = true;
  console.log(`${score < minimum ? 'BELOW' : 'ok   '} ${score.toFixed(2)} (${caught} of ${total}) ${name}`);
}
if (failed) {
  console.error(`Every file needs ${minimum} or more.`);
  process.exit(1);
}
