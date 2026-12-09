# R2 Media Kit: images and audio on Cloudflare R2 for Next.js (Vercel) + Supabase

Purpose: everything an AI coding agent needs to set up Cloudflare R2 object storage for a Next.js App Router app deployed on Vercel, with Supabase Postgres as the metadata store. The agent provisions the infrastructure and writes the code. The human supplies one bootstrap credential and pastes the resulting environment variables into Vercel.

Scope: images and audio. Video is out of scope.
Research date: 2026-12-09. Facts, limits and sources are in `03-facts-and-sources.md`. Prices and limits change, re-verify before relying on them.

## Reading order for the agent

1. `00-human-checklist.md` what the human provides and what the human receives.
2. `02-paradigm.md` the rules and the reasons. Read before writing any code.
3. `01-blueprint.md` the phased plan with exit gates.
4. `skills/` task-level instructions. Load the one that matches the current phase.
5. `03-facts-and-sources.md` reference only.

## Layout

```
r2-media-kit/
  README.md
  00-human-checklist.md
  01-blueprint.md
  02-paradigm.md
  03-facts-and-sources.md
  skills/
    r2-provision/        SKILL.md, scripts/mint-r2-token.mjs, scripts/smoke-r2.mjs, templates/
    r2-upload-pipeline/  SKILL.md, templates/media_assets.sql
    r2-media-policy/     SKILL.md
    r2-verify/           SKILL.md
    r2-operate/          SKILL.md
```

## Install the skills (Claude Code)

Copy `skills/*` into `<repo>/.claude/skills/` (project scope) or `~/.claude/skills/` (user scope). Copy `skills/r2-provision/scripts/` to `<repo>/scripts/r2/`; the scripts contain no secrets and may be committed.

## Conventions the agent must follow in the target repository

These are the owner's standing rules.

- Maximum 500 lines per file. Split by responsibility.
- No code comments. No emojis anywhere (code, docs, logs, commit messages).
- Layered architecture: domain, application, ports, infrastructure. No nested-if pyramids or callback towers. Prefer early returns.
- Presentation components contain no logic. Logic lives in hooks and services. Do not change existing UI, theme or fonts.
- Text shown to users is Indonesian and comes from one message map. Internal code, logs and error codes are English. Statuses are explicit enums with one meaning each.
- Do not over-engineer. Prefer database constraints and queries over application-side manipulation. Database migrations are allowed.
- Read only what the task needs from the repository. Once the pattern is known, edit.
- Tests must exercise data in and out, mutations, real user flows and edge cases. No cosmetic tests. If a meaningful test needs a credential, ask for it instead of mocking the point of the test away.
- Never claim that something is "100% working". Report what was run, the evidence, and what is NOT VERIFIED.

## Operating rules

- Never print, log, commit or paste secret values (API tokens, secret access keys) into chat, git-tracked files or commit messages. The scripts in this kit write secrets only to git-ignored files with mode 0600.
- Never put the bootstrap token in `.env` or `.env.local`. Next.js and Wrangler load those files automatically.
- Never modify or delete buckets or tokens that this kit did not create.
- Production changes stop for human confirmation.
- When a step is blocked by a missing permission, name the exact permission and stop. Do not widen scope silently.