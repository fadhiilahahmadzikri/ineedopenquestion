import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { interviewSchema } from '../src/entities/interview/model/schema';

const OUT_PATH = path.resolve(process.cwd(), 'interviews', '_schema', 'interview.schema.json');

function main() {
  const jsonSchema = z.toJSONSchema(interviewSchema, { target: 'draft-2020-12' });
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(jsonSchema, null, 2) + '\n', 'utf8');
  console.log(`Wrote JSON Schema: ${path.relative(process.cwd(), OUT_PATH)}`);
}

main();
