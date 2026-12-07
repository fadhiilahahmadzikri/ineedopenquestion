import fs from 'node:fs';
import path from 'node:path';
import { mergeArchiveZips } from '../src/entities/session';

function parseArgs(argv: string[]) {
  let outPath = '';
  const inputs: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg) continue;
    if (arg === '--out' || arg === '-o') {
      outPath = argv[i + 1] ?? '';
      i += 1;
      continue;
    }
    inputs.push(arg);
  }

  return { inputs, outPath };
}

function collectZipFiles(rawPaths: string[]): string[] {
  const result = new Set<string>();
  for (const raw of rawPaths) {
    const abs = path.resolve(process.cwd(), raw);
    if (!fs.existsSync(abs)) {
      throw new Error(`Path tidak ditemukan: ${abs}`);
    }
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(abs)) {
        if (entry.toLowerCase().endsWith('.zip')) {
          result.add(path.join(abs, entry));
        }
      }
    } else if (abs.toLowerCase().endsWith('.zip')) {
      result.add(abs);
    }
  }
  return Array.from(result).sort();
}

async function main() {
  const { inputs, outPath } = parseArgs(process.argv.slice(2));
  if (inputs.length === 0) {
    console.error(
      'Penggunaan: bun run archive:merge <folder-atau-file-zip...> [--out master-archive.zip]',
    );
    process.exit(1);
  }

  const zipPaths = collectZipFiles(inputs);
  if (zipPaths.length === 0) {
    throw new Error('Tidak ada file .zip yang ditemukan pada path yang diberikan.');
  }

  const resolvedOut = path.resolve(
    process.cwd(),
    outPath || path.join(path.dirname(zipPaths[0]!), 'master-archive-merged.zip'),
  );
  const filteredPaths = zipPaths.filter((p) => p !== resolvedOut);
  if (filteredPaths.length === 0) {
    throw new Error('Minimal diperlukan 1 file ZIP sumber selain file output.');
  }

  console.log(`Menggabungkan ${filteredPaths.length} file ZIP...`);
  const loaded = filteredPaths.map((p) => ({
    filename: path.basename(p),
    bytes: new Uint8Array(fs.readFileSync(p)),
  }));

  const merged = await mergeArchiveZips(loaded);
  fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
  fs.writeFileSync(resolvedOut, merged.masterZipBytes);

  console.log(`Selesai -> ${resolvedOut}`);
  console.log(
    `Ringkasan: ${merged.report.totalSessions} sesi, ${merged.report.totalAnswers} jawaban, ${merged.report.totalAudioFiles} file audio.`,
  );
  if (merged.report.warnings.length > 0) {
    console.warn('Peringatan:');
    for (const w of merged.report.warnings) {
      console.warn(`- ${w}`);
    }
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
