import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postgres from 'postgres';

const ARCHIVE_CRYPTO_INFO = Buffer.from('open-question:archive-secrets:v1', 'utf8');
const ARCHIVE_CRYPTO_VERSION = 'v1';

function readEnvValue(filePath: string, key: string): string | undefined {
  if (!existsSync(filePath)) return undefined;
  const lines = readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    if (!line.startsWith(`${key}=`)) continue;
    let raw = line.slice(key.length + 1).trim();
    if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
      raw = raw.slice(1, -1);
    }
    return raw;
  }
  return undefined;
}

function upsertEnvValue(filePath: string, key: string, value: string): void {
  const existing = existsSync(filePath) ? readFileSync(filePath, 'utf8') : '';
  const lineBreak = existing.includes('\r\n') ? '\r\n' : '\n';
  const lines = existing ? existing.split(/\r?\n/) : [];
  let replaced = false;
  const updated = lines.map((line) => {
    if (line.startsWith(`${key}=`)) {
      replaced = true;
      return `${key}=${value}`;
    }
    return line;
  });
  if (!replaced) {
    updated.push(`${key}=${value}`);
  }
  writeFileSync(filePath, updated.join(lineBreak), 'utf8');
}

function deriveKey(pepper: string): Buffer {
  return Buffer.from(
    hkdfSync('sha256', Buffer.from(pepper, 'utf8'), Buffer.alloc(0), ARCHIVE_CRYPTO_INFO, 32),
  );
}

function decryptWithPepper(encoded: string, pepper: string): string {
  const parts = encoded.split('.');
  if (parts.length !== 4 || parts[0] !== ARCHIVE_CRYPTO_VERSION) {
    throw new Error('Unsupported encrypted archive secret format.');
  }
  const [, ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error('Malformed encrypted archive secret.');
  }
  const decipher = createDecipheriv('aes-256-gcm', deriveKey(pepper), Buffer.from(ivB64, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}

function encryptWithPepper(plaintext: string, pepper: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', deriveKey(pepper), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    ARCHIVE_CRYPTO_VERSION,
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

function fingerprintPepper(pepper: string): string {
  return createHash('sha256').update(pepper, 'utf8').digest('hex').slice(0, 12);
}

async function main() {
  const rootDir = process.cwd();
  const localEnvPath = resolve(rootDir, '.env.local');
  const prodEnvPath = resolve(rootDir, '.env.production.local');

  const targetPepper =
    process.env.TARGET_SESSION_TOKEN_PEPPER?.trim() ||
    readEnvValue(prodEnvPath, 'SESSION_TOKEN_PEPPER')?.trim();
  const legacyPepper =
    process.env.LEGACY_SESSION_TOKEN_PEPPER?.trim() ||
    readEnvValue(localEnvPath, 'SESSION_TOKEN_PEPPER')?.trim();
  const databaseUrl =
    process.env.DATABASE_URL?.trim() ||
    readEnvValue(prodEnvPath, 'DATABASE_URL')?.trim() ||
    readEnvValue(localEnvPath, 'DATABASE_URL')?.trim();

  if (!targetPepper || targetPepper.length < 32) {
    throw new Error('Canonical production SESSION_TOKEN_PEPPER (>= 32 chars) not found.');
  }
  if (!databaseUrl) {
    throw new Error('DATABASE_URL not found in environment or .env files.');
  }

  const sql = postgres(databaseUrl, { ssl: 'require', prepare: false, max: 1 });
  try {
    const rows = await sql<
      Array<{ id: string; tenant_id: string; name: string; platform: string; encrypted_config: string }>
    >`SELECT id, tenant_id, name, platform, encrypted_config FROM archive_destinations ORDER BY created_at`;

    let alreadyCanonical = 0;
    let reencryptedCount = 0;

    for (const row of rows) {
      try {
        decryptWithPepper(row.encrypted_config, targetPepper);
        alreadyCanonical += 1;
        continue;
      } catch {
        if (!legacyPepper) {
          throw new Error(
            `Row "${row.name}" (${row.platform}) failed decryption with target pepper and no legacy pepper is available.`,
          );
        }
      }

      const plaintext = decryptWithPepper(row.encrypted_config, legacyPepper);
      JSON.parse(plaintext);
      const nextCiphertext = encryptWithPepper(plaintext, targetPepper);
      decryptWithPepper(nextCiphertext, targetPepper);

      await sql`
        UPDATE archive_destinations
        SET encrypted_config = ${nextCiphertext}, updated_at = now()
        WHERE id = ${row.id}
      `;
      reencryptedCount += 1;
      console.log(`Re-encrypted: ${row.name} (${row.platform}) [${row.id}]`);
    }

    if (legacyPepper !== targetPepper && existsSync(localEnvPath)) {
      upsertEnvValue(localEnvPath, 'SESSION_TOKEN_PEPPER', targetPepper);
      console.log('Synchronized .env.local SESSION_TOKEN_PEPPER -> canonical production fingerprint.');
    }

    console.log({
      targetPepperSha12: fingerprintPepper(targetPepper),
      totalRows: rows.length,
      alreadyCanonical,
      reencryptedCount,
    });
  } finally {
    await sql.end();
  }
}

void main();
