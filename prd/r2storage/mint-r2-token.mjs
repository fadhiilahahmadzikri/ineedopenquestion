#!/usr/bin/env node
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const API_BASE = process.env.CLOUDFLARE_API_BASE_URL ?? "https://api.cloudflare.com/client/v4";
const GROUP_NAME = "Workers R2 Storage Bucket Item Write";
const BUCKET_SCOPE = "com.cloudflare.edge.r2.bucket";

export function parseArgs(argv) {
  const options = { extra: [], jurisdiction: "default", force: false, dryRun: false };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === "--force") options.force = true;
    else if (flag === "--dry-run") options.dryRun = true;
    else if (flag === "--extra") options.extra.push(argv[++index] ?? "");
    else if (flag === "--name") options.name = argv[++index];
    else if (flag === "--buckets") {
      options.buckets = (argv[++index] ?? "").split(",").map((value) => value.trim()).filter(Boolean);
    } else if (flag === "--out") options.out = argv[++index];
    else if (flag === "--jurisdiction") options.jurisdiction = argv[++index];
    else if (flag === "--expires-days") options.expiresDays = Number(argv[++index]);
    else throw new Error(`Unknown argument: ${flag}`);
  }
  return options;
}

export function validateOptions(options, env) {
  const problems = [];
  if (!env.CLOUDFLARE_ACCOUNT_ID) problems.push("CLOUDFLARE_ACCOUNT_ID is not set");
  if (!env.CLOUDFLARE_API_TOKEN) problems.push("CLOUDFLARE_API_TOKEN is not set");
  if (!options.name) problems.push("--name is required");
  if (!options.buckets?.length) problems.push("--buckets is required");
  if (!options.out) problems.push("--out is required");
  if (options.expiresDays !== undefined && !(options.expiresDays > 0)) {
    problems.push("--expires-days must be a positive number");
  }
  for (const entry of options.extra) {
    if (!/^[A-Z][A-Z0-9_]*=.*$/.test(entry)) problems.push(`--extra must be KEY=VALUE: ${entry}`);
  }
  return problems;
}

export function pickPermissionGroup(groups) {
  const matches = groups.filter((group) => group.name === GROUP_NAME);
  if (matches.length === 0) {
    const related = groups.filter((group) => /r2/i.test(group.name ?? "")).map((group) => group.name);
    throw new Error(`Permission group "${GROUP_NAME}" not found. R2-related groups: ${related.join(", ") || "none"}`);
  }
  const scoped = matches.find((group) => (group.scopes ?? []).includes(BUCKET_SCOPE));
  return scoped ?? matches[0];
}

export function buildTokenRequest({ accountId, name, buckets, jurisdiction, groupId, expiresDays, now = new Date() }) {
  const resources = Object.fromEntries(
    buckets.map((bucket) => [`${BUCKET_SCOPE}.${accountId}_${jurisdiction}_${bucket}`, "*"]),
  );
  const request = {
    name,
    policies: [{ effect: "allow", resources, permission_groups: [{ id: groupId }] }],
  };
  if (expiresDays) {
    const expiry = new Date(now.getTime() + expiresDays * 86_400_000);
    request.expires_on = expiry.toISOString().replace(/\.\d{3}Z$/, "Z");
  }
  return request;
}

export function deriveSecretAccessKey(tokenValue) {
  return createHash("sha256").update(tokenValue).digest("hex");
}
