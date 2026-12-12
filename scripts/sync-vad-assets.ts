import { createRequire } from 'node:module';
import { copyFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';

// Keep self-hosted browser Silero VAD v5 and ORT single-thread WASM runtime assets synced with node_modules.
const require = createRequire(import.meta.url);

interface AssetMapping {
  from: string;
  to: string;
}

async function main() {
  const vadPkgDir = path.dirname(require.resolve('@ricky0123/vad-web/package.json'));
  const ortPkgDir = path.dirname(require.resolve('onnxruntime-web/package.json'));
  const projectRoot = process.cwd();

  const assets: AssetMapping[] = [
    {
      from: path.join(vadPkgDir, 'dist', 'silero_vad_v5.onnx'),
      to: path.join(projectRoot, 'public', 'vad', 'silero_vad_v5.onnx'),
    },
    {
      from: path.join(ortPkgDir, 'dist', 'ort-wasm-simd-threaded.wasm'),
      to: path.join(projectRoot, 'public', 'vad', 'ort', 'ort-wasm-simd-threaded.wasm'),
    },
    {
      from: path.join(ortPkgDir, 'dist', 'ort-wasm-simd-threaded.mjs'),
      to: path.join(projectRoot, 'public', 'vad', 'ort', 'ort-wasm-simd-threaded.mjs'),
    },
  ];

  for (const item of assets) {
    await mkdir(path.dirname(item.to), { recursive: true });
    await copyFile(item.from, item.to);
    const meta = await stat(item.to);
    console.log(`Synced ${path.relative(projectRoot, item.to)} (${meta.size} bytes)`);
  }
}

void main().catch((error) => {
  console.error('Failed to sync VAD assets:', error);
  process.exit(1);
});
