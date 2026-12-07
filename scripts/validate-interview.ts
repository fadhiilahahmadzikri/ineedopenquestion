import fs from 'node:fs';
import path from 'node:path';
import { validateInterview } from '../src/entities/interview/model/validate';

const INTERVIEWS_DIR = path.resolve(process.cwd(), 'interviews');

function main() {
  const argPath = process.argv[2];
  const targets = argPath
    ? [path.resolve(process.cwd(), argPath)]
    : fs
        .readdirSync(INTERVIEWS_DIR)
        .filter((f) => f.endsWith('.json'))
        .map((f) => path.join(INTERVIEWS_DIR, f));

  if (targets.length === 0) {
    console.error('No interview JSON files found.');
    process.exit(1);
  }

  let hasErrors = false;
  for (const filePath of targets) {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const res = validateInterview(raw);
    const rel = path.relative(process.cwd(), filePath);

    if (!res.ok) {
      hasErrors = true;
      console.error(`INVALID: ${rel}`);
      for (const issue of res.error) {
        console.error(
          `  [${issue.rule}] ${issue.path}: ${issue.message}${issue.hint ? ` (${issue.hint})` : ''}`,
        );
      }
      continue;
    }

    console.log(
      `VALID: ${rel} (${res.value.definition.slug}, ${res.value.definition.questions.length} nodes)`,
    );
    for (const warn of res.value.warnings) {
      console.warn(`  WARN [${warn.rule}] ${warn.path}: ${warn.message}`);
    }
  }

  if (hasErrors) process.exit(1);
}

main();
