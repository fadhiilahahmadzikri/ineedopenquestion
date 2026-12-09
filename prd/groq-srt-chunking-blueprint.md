# Groq Whisper → SRT: Chunked Transcription Blueprint

**Paradigm:** Budgeted Scatter-Gather on a Global Timeline
**Audience:** autonomous coding agent
**Stack:** TypeScript, Next.js, plus a Node worker with `ffmpeg` / `ffprobe`
**Facts verified:** against Groq's official docs (copies retrieved 7–8 Dec 2026). Re-verify §3 before shipping.

**Conventions.** MUST / SHOULD / MAY follow RFC 2119. **[Official]** = stated by Groq's docs. **[Ours]** = engineering judgment, tunable. Times are integer milliseconds unless stated.

---

## 1. Philosophy

1. **A job is the unit of work, not a request.** "Seamless, as if processed in one turn" describes the *outcome*: one upload, one progress bar, one SRT. It never means one API call. A 1 GB source cannot pass through one request, and free-tier quota cannot pay for a long file inside one hour.
2. **Seconds, not bytes, are the currency.** Groq limits audio *seconds* per hour and per day. File size only decides whether a chunk fits the upload cap. Plan from duration.
3. **Raw is sacred, derived is disposable.** Persist every raw API response verbatim. Merging, cue building and SRT rendering are pure functions that can be re-run at zero quota cost.
4. **Determinism beats cleverness.** Same source + same config ⇒ byte-identical SRT. Plan once, freeze the plan, never re-plan during retries.
5. **One global timeline.** Chunk-local time exists only inside the chunk adapter. Everything after that is global integer milliseconds.
6. **Seams are designed, not patched.** Overlap gives both neighbours context; a cut placed inside a silence *both* neighbours agree on decides ownership. Text matching is an audit and a fallback, never the primary mechanism.
7. **SRT is a view, not the database.** SRT cannot carry confidence, provenance or word timing. A canonical IR (JSON) carries everything; SRT / VTT / TXT are renderers.
8. **Fail small, resume exactly.** The failure unit is one chunk. State is durable. A crash costs at most one chunk of quota.
9. **Be honest about limits.** Show budget, ETA, pause/resume. Never promise a free-tier job that the quota math says is impossible today.

---

## 2. Paradigm

**Name:** *Budgeted Scatter-Gather on a Global Timeline* (Plan → Extract → Scatter → Reconcile → Render).

[Official] Groq's own name for the underlying technique is **audio chunking**: break audio into overlapping segments, process each independently, combine the results while handling the overlap. This blueprint adds four things on top: a **budget governor**, **silence-snapped boundaries**, a **common-gap seam cut**, and **durable resumable state**.

```
Source (~1 GB)
   │ ffprobe
   ▼
 PLAN ──► frozen manifest (chunk boundaries, pad, hashes)
   │
   ▼
 EXTRACT ──► lossless 16 kHz mono chunks (FLAC) cut from a normalized master audio
   │
   ▼
 SCATTER ──► Budget Governor ──► Groq /audio/transcriptions (verbose_json)
   │                                   │ raw JSON stored verbatim (immutable)
   ▼                                   ▼
 RECONCILE ◄───────────────────────────┘
   │  local→global time · common-gap seam cuts · ownership · audits
   ▼
 RENDER ──► cues ──► final.srt  (+ final.vtt / final.txt / ir.json)
```

---

## 3. Verified platform facts

| Topic | Value | Tag |
|---|---|---|
| Endpoint | `POST https://api.groq.com/openai/v1/audio/transcriptions` (OpenAI-compatible) | Official |
| Models | `whisper-large-v3` ($0.111/h, WER 10.3%, transcription + translation); `whisper-large-v3-turbo` ($0.04/h, WER 12%, transcription only) | Official |
| Max file size | 25 MB free tier, 100 MB dev tier. Direct attachment 25 MB; larger needs the `url` parameter | Official |
| Min file / min billed | 0.01 s file minimum; every request is **billed at least 10 s** | Official |
| Short audio | Older ASR guide: audio < 30 s is padded with silence; fastest above ~4 min | Official (guide PDF) |
| File types | `flac mp3 mp4 mpeg mpga m4a ogg wav webm` | Official |
| Multi-track | Only the **first** audio track is transcribed | Official |
| **Response formats** | `json`, `verbose_json`, `text`. **No `srt` / `vtt`.** SRT must be rendered by us | Official |
| Timestamp granularity | `segment`, `word` (requires `verbose_json`); both may be requested together | Official |
| Segment metadata | `id, seek, start, end, text, tokens, temperature, avg_logprob, compression_ratio, no_speech_prob` | Official |
| `prompt` | ≤ 224 tokens; guides style/spelling, not actions | Official |
| `language` | ISO-639-1; improves accuracy and latency | Official |
| `temperature` | default 0, recommended | Official |
| Preprocessing | Groq downsamples to 16 kHz mono; do it client-side to shrink payload; FLAC recommended for lossless size reduction; WAV for lower latency | Official |
| Rate limits (both Whisper models) | **20 RPM, 2K RPD, 7.2K ASH (audio-sec/hour), 28.8K ASD (audio-sec/day)** | Official |
| Scope | Limits apply at **organization** level; whichever threshold hits first applies | Official |
| On exceed | HTTP `429` with `retry-after`. Documented `x-ratelimit-*` headers cover RPD/TPM only; no audio-seconds header is documented | Official |

**Caveat (read this).** The official table is labelled "base limits for the Developer plan", while secondary sources report the same numbers for the free tier. The docs say the exact values for an account live at `console.groq.com/settings/limits`. Therefore: **never hardcode limits; load them from config, default to the conservative values above.**

---

## 4. Budget model

Definitions: `D` = media duration (s), `S` = core chunk length, `P` = pad on each side, `N = ceil(D / S)`.

- Each internal seam sends `2P` seconds twice. **Billed seconds ≈ D + 2P·(N−1)** (each request also has a 10 s billing floor, irrelevant at S ≥ 300 s).
- With S = 600, P = 10, overhead ≈ 2P/S ≈ **3.3%**.
- **Binding constraint order** at free limits: `ASD` (8 h/day) → `ASH` (2 h/hour) → RPM/RPD. At 10-minute chunks, 20 RPM and 2K RPD are never the problem.
- **Bytes say nothing about cost.** 1 GiB ≈ 8.59 Gbit, so duration = 8.59e9 / bitrate.

| 1 GB source at… | ≈ D | N (S=600) | Billed ≈ | Hourly-window waiting* | Fits one day (28.8K)? |
|---|---|---|---|---|---|
| 8 Mbps video | 18 min | 2 | 1,094 s | none | yes |
| 2 Mbps video | 71 min | 8 | 4,435 s | none | yes |
| 0.5 Mbps video | 4.8 h | 29 | 17,740 s | ≈ 1.5 h | yes (62%) |
| 8 h of audio | 8 h | 48 | 29,740 s | ≈ 3 h | **no, spills into day 2** |

\* ≈ `max(0, billed/7200 − 1)` hours, assuming the hourly allowance refills smoothly. Window semantics (fixed vs rolling) are not documented; verify empirically.

**Chunk byte size [Ours]:** raw 16 kHz mono 16-bit PCM is 19.2 MB per 10 min; FLAC on speech is typically ~55–70% of that. A 10-minute chunk plus pad should land around 10–14 MB. **Measure and assert; never assume.**

**Rules of thumb that follow:**
- A job above 7,200 billed seconds MUST pause for hourly recovery. Above 28,800 it MUST span days.
- Concurrency does not help. Whisper on Groq runs ~190–215× real time [Official], so 10 minutes of audio takes a few seconds; the wait is quota, not compute.

---

## 5. Architecture

**Planes**
- **Control plane (Next.js route handlers / server actions):** create job, issue upload target, expose status, serve results. Orchestration only.
- **Media plane (long-running Node worker with native `ffmpeg`):** probe, normalize, detect silence, extract chunks.
- **Budget plane:** a single governor with a persistent ledger, shared by all jobs in the org.
- **Stores:** object storage or disk for blobs; a database for job + chunk state.

**Job states:** `CREATED → UPLOADED → PROBED → PLANNED → RUNNING → RECONCILING → RENDERED → DONE`; side states `PAUSED_BUDGET(resumeAt)`, `PAUSED_USER`, `FAILED_PARTIAL`.
**Chunk states:** `PLANNED → EXTRACTED → SUBMITTED → TRANSCRIBED(raw stored) → VALIDATED | NEEDS_ATTENTION`.

**Storage layout**
```
jobs/{jobId}/source.*                 # original upload
jobs/{jobId}/master.flac              # normalized master audio
jobs/{jobId}/manifest.json            # immutable once PLANNED
jobs/{jobId}/chunks/{i}.flac          # ephemeral; deletable after TRANSCRIBED
jobs/{jobId}/raw/{i}.{attempt}.json   # immutable verbatim API responses
jobs/{jobId}/ir.json                  # derived
jobs/{jobId}/out/final.srt|vtt|txt    # derived
```

---

## 6. Rules

### A. Ingest and normalization
- **A1 MUST** run `ffprobe` first: duration, streams, per-stream `start_time`, codec, channels. Budget decisions use duration, never bytes.
- **A2 MUST** select the audio stream explicitly (`-map 0:a:N`). [Official] Only the first track is transcribed, so a dubbed file could silently pick the wrong language. Ask the user when more than one audio stream exists.
- **A3 MUST** normalize once into a **master audio**: 16 kHz, mono, lossless (FLAC or WAV). Align master `t=0` with the *video's* `t=0` by applying the audio stream's `start_time` offset (pad or trim). Chunks are cut from the master, never from the source. [Ours] Wrong offsets here cause subtitle drift that no later step can detect.
- **A4 MUST** assert master duration matches the probed audio duration within 100 ms; otherwise fail loudly.
- **A5 MUST** stream media through ffmpeg and disk. MUST NOT buffer the source in memory or in a request body.

### B. Planning
- **B1 MUST** freeze an immutable **manifest** before the first API call: chunk list, core and extraction windows, per-chunk file hash, `planHash`. Retries and resumes reuse it. Never re-plan mid-job.
- **B2 MUST** use integer milliseconds for all times. No float-second arithmetic anywhere.
- **B3 MUST** make core windows **tile** `[0, D)` exactly: no gaps, no overlaps.
- **B4 SHOULD** snap each nominal boundary to the longest silence (≥ 300 ms, via `ffmpeg silencedetect` or energy minima) within ±20 s. If none exists, keep the nominal boundary. [Ours] This is the main defense against mid-word cuts.
- **B5 MUST** run a dry-run extraction during PLAN and enforce **each chunk file ≤ 20 MB** (80% of the 25 MB cap). If violated, subdivide that range *before* freezing.
- **B6 MUST** keep chunks ≥ 60 s: merge a short tail into its predecessor. Pad is clipped at file edges (no pre-pad on chunk 0, no post-pad on the last chunk).
- **B7 SHOULD** show a feasibility report before running: billed seconds, number of hourly windows, number of days, ETA.

### C. Budget governor
- **C1 MUST** load limits from config with conservative defaults (§11). They are org-level, so the governor is global, not per job.
- **C2 MUST** keep a **persistent ledger** (survives restarts) of `{time, billedSeconds, requests}` per attempt. Count failed attempts as billed (conservative).
- **C3 MUST** do admission control before every send: RPM token available ∧ ASH remaining ≥ billed + headroom ∧ ASD remaining ≥ billed + headroom ∧ RPD remaining. Otherwise persist `resumeAt` and sleep.
- **C4 SHOULD** keep **15% headroom** on every limit (other jobs or apps may share the org's quota).
- **C5 MUST** treat `429` as ground truth: honour `retry-after`, then correct the local ledger downward. For 5xx/network errors use exponential backoff with full jitter, max 5 attempts. Do not retry other 4xx; investigate.
- **C6 SHOULD** run concurrency 1 (max 2). Parallel blasts burn the burst allowance and trigger 429 storms for no wall-clock gain.
- **C7 SHOULD** process chronologically so completed prefixes can be previewed as a partial SRT.
- **C8 MUST NOT** rotate keys or accounts to evade limits. They are enforced per organization, and doing so is circumvention.
- **C9 Cost reducers, in order of value:** (1) never re-transcribe: cache by `sha256(chunk) + model + paramsHash`; (2) skip chunks that VAD says are pure silence; (3) keep pad small; (4) optional silence compression (§7.5). Speeding audio up to save seconds is NOT a default; it costs accuracy.
- **C10 SHOULD** use one model per job. Models differ in segmentation and timing style. On free tier both share the same limits, so prefer `whisper-large-v3` for accuracy and `-turbo` only when speed matters or translation is not needed.

### D. Transcription calls
- **D1 MUST** request `response_format=verbose_json` and `timestamp_granularities[]=word` **and** `segment`.
- **D2 MUST** fix `language` per job (user-provided, or detected once by majority over the first few speech-bearing chunks) and pass ISO-639-1. Prevents per-chunk language flapping.
- **D3 MUST** use `temperature=0`.
- **D4 MUST** use a static `prompt` (glossary, names, style; ≤ 224 tokens), identical for every chunk. MUST NOT feed the previous chunk's output into the next prompt: it breaks independence, so a retry of chunk *k* would change chunk *k+1*.
- **D5 MUST** persist request params + raw response verbatim **before** any processing.
- **D6 MUST** validate shape: segments present, times within `[0, extDuration + 500 ms]`, monotonic. Otherwise `NEEDS_ATTENTION` and retry within the attempt cap.
- **D7 SHOULD** send FLAC. [Official] recommends FLAC for lossless size reduction. [Ours] Lossy codecs add encoder delay that shifts timestamps by a few tens of ms.
- **D8 MUST** flag low-quality segments using the returned metadata ([Official] recommends setting thresholds and monitoring). Starting values from the original Whisper reference implementation [Ours, tune on your data]: `compression_ratio > 2.4` (repetition loops), `avg_logprob < −1.0` (low confidence), `no_speech_prob > 0.6` (silence). Drop a segment automatically **only** if `no_speech_prob > 0.6 AND avg_logprob < −1.0`; log every drop.
- **D9 MUST NOT** treat per-response `id` or `seek` as global. They restart in each chunk. Keep them only as provenance.

### E. Reconciliation
See §7. Summary: convert to global time → cut each seam inside a silence shared by both neighbours → each chunk contributes only words between its cuts → audit seams.

### F. SRT rendering
- **F1 MUST** build cues from the merged **global** stream, never by shifting and concatenating per-chunk SRT files.
- **F2 SHOULD** apply commonly used subtitle constraints [Ours, tunable]: ≤ 2 lines × 42 characters, cue duration 1.0–7.0 s, reading speed ≤ 20 chars/s, minimum gap between cues 80 ms. Break preference: sentence end → pause > 300 ms → comma → word boundary near the line limit.
- **F3 MUST** emit strict SRT: sequential indices from 1, `HH:MM:SS,mmm --> HH:MM:SS,mmm` (comma, from integer ms), one blank line between cues, UTF-8, consistent line endings, trailing newline. No empty cues. No overlaps; clamp `end ≤ next.start − minGap`.
- **F4 MUST** keep SRT pure. All metadata (provenance, confidence, flags, word timing) goes to `ir.json`.

### G. Durability and operations
- **G1 MUST** persist state transitions atomically. Resume = find the first non-terminal chunk.
- **G2 MUST** be idempotent: if a raw response exists for `(chunkHash, model, paramsHash)`, never call the API again.
- **G3 SHOULD** delete chunk files once `TRANSCRIBED`; keep master audio + raw JSON until job TTL.
- **G4 SHOULD** log per attempt: billed seconds, latency, status, `retry-after`, remaining budget estimates.
- **G5 MUST** keep `GROQ_API_KEY` server-side only (never `NEXT_PUBLIC_*`, never in the client bundle).
- **G6 SHOULD** tell the user their audio is sent to a third-party API, and delete artifacts after the retention window.

### H. Next.js specifics
- **H1 MUST** keep route handlers short: create/inspect/cancel jobs only. No ffmpeg, no long loops, no sleeping inside a request.
- **H2 MUST** upload a 1 GB source straight to storage (resumable or multipart upload), or stream it to disk if self-hosted. It cannot pass through a normal route-handler body.
- **H3** The media plane needs a real `ffmpeg` binary and long-running execution. Use a self-hosted worker or container. Verify your host's function duration, body size and binary availability before choosing serverless. (Browser-side `ffmpeg.wasm` extraction is a possible bandwidth saver but unverified for ≥ 1 GB inputs.)
- **H4 SHOULD** report progress via DB polling or SSE: chunk grid, budget remaining, ETA, `resumeAt`, partial SRT preview.
- **H5 SHOULD** run a **drain loop**: pick next eligible chunk → governor → call → persist → repeat; wake at `resumeAt`. Every iteration is small and restartable.

---

## 7. Reassembly algorithm

### 7.1 Inputs
`manifest.json`, `raw/{i}.json` for every chunk. Output: merged global word stream → cues → SRT + `ir.json`.

### 7.2 Step 1: normalize to global time
For every segment and word in chunk *i*: `global = ext_start_i + round(local_seconds × 1000)`.
Keep `(chunk, segmentId, wordIndex)` as provenance. Attach each word to its parent segment by time containment (`word midpoint ∈ [seg.start, seg.end]`) so quality metadata can follow it.

### 7.3 Step 2: restore display text
Word entries may lack punctuation and casing (as in OpenAI-compatible responses; verify on a real response). Re-attach them by aligning the whitespace tokens of the segment text to the word entries **in order** (normalize case and punctuation for comparison). If alignment fails for a segment, treat that segment as a single indivisible unit and add flag `unaligned`.

### 7.4 Step 3: compute seam cuts (the core idea: **Common-Gap Cut**)
For each seam *k* between chunk *k* and *k+1*, with nominal boundary `b = core_end_k`:

```
G  = 5 s                                  # search half-window (≤ P/2)
A  = words of chunk k   with time in [b−G, b+G]
B  = words of chunk k+1 with time in [b−G, b+G]
gaps = silences of the UNION of A and B intervals, each ≥ 120 ms
       # i.e. instants where NEITHER transcript has a word
cut[k] = center of the gap nearest to b
if no gap: widen G up to P−1 and retry
if still none: text-alignment cut (7.6) and flag seam "degraded"
```

**Why this works.** Both chunks heard the same audio in `[b−P, b+P]`. At `b`, each is `P` seconds away from its own edge, so both are at their most reliable. A cut placed in an instant where *both* transcripts agree there is a pause cannot split a word, and small timestamp disagreements between the two chunks stop mattering. Silence-snapped boundaries (B4) make a common gap near `b` almost guaranteed.

### 7.5 Step 4: ownership and merge
```
lo_i = (i == 0)     ? 0 : cut[i-1]
hi_i = (i == N-1)   ? D : cut[i]
keep from chunk i: words with start ≥ lo_i AND end ≤ hi_i
merged = concat(kept words of chunk 0 … N-1)
```
By construction no word straddles a cut, every instant has exactly one owner, and no text comparison was needed.

**Segment-level fallback** (if word timestamps are absent): use the same steps with segments as units. If no inter-segment gap exists near `b`, use midpoint ownership (`midpoint < b` → chunk *k*) and flag the seam `degraded`.

### 7.6 Fallback: text-alignment cut (cookbook-style)
Normalize (lowercase, strip punctuation) the words of A and B, align the two sequences (LCS or Needleman–Wunsch), find the longest common run, and cut at its center. Always flag `degraded`. This is the approach Groq's cookbook tutorial describes for merging overlaps by sequence alignment; here it is demoted to a fallback because timestamp-based cutting is deterministic and cheaper.

### 7.7 Step 5: seam audit (always run)
1. **Duplicate guard:** if ≥ 3 identical consecutive normalized words appear on both sides of a cut, drop the duplicates from the later chunk.
2. **Divergence metric:** compare chunk *k* and chunk *k+1* transcripts over `[cut−G, cut+G]`; similarity below ~0.6 ⇒ flag `seam_divergence`.
3. **Possible loss:** a hole > 8 s between consecutive merged words where either chunk reported `no_speech_prob < 0.3` ⇒ flag `possible_loss`.

### 7.8 Step 6: cue building
From the merged word stream: split at sentence ends, then pauses, then commas, then length limits (F2). Cue `start` = first word start; `end` = last word end, extended up to 300 ms if needed for reading speed and the next gap allows. Enforce F3 invariants. Each cue records `provenance.chunks` and `flags`.

### 7.9 Optional tier 3: silence compression with a time map
To save quota, long silences (> 2 s) may be removed before chunking. Maintain a piecewise-linear **TimeMap** `[(origStart, origEnd, compStart), …]`, strictly increasing, with an exact inverse. Plan and transcribe in compressed time; apply the inverse map as the **last** step before cue building. Invariant: `inverse(forward(t)) == t` for every kept instant (test it). Skip this tier until tiers 1–2 are green.

---

## 8. Data contracts (sketch)

```ts
type Ms = number; // integer milliseconds on the GLOBAL timeline

interface ChunkPlan {
  index: number;
  coreStart: Ms; coreEnd: Ms;   // cores tile [0, D)
  extStart: Ms;  extEnd: Ms;    // core ± pad, clipped to [0, D]
  bytes: number; sha256: string;
}

interface Manifest {
  jobId: string; sourceSha256: string; durationMs: Ms;
  audioStreamIndex: number; startOffsetMs: Ms;
  model: string; language: string; paramsHash: string; planHash: string;
  chunks: ChunkPlan[];
}

interface Word {
  text: string; start: Ms; end: Ms;
  chunk: number; segmentId: number; wordIndex: number;
}

interface SegmentMeta {
  chunk: number; id: number;
  avgLogprob: number; compressionRatio: number; noSpeechProb: number;
  flags: string[];
}

interface Cue {
  index: number; start: Ms; end: Ms; lines: string[];
  provenance: { chunks: number[] }; flags: string[];
}

interface SeamReport {
  index: number; cut: Ms; method: "common-gap" | "text-align" | "midpoint";
  degraded: boolean; divergence?: number; flags: string[];
}
```

---

## 9. Quality gates and acceptance

**Machine-checkable invariants**
- **I1** Cues sorted; `start < end`; no overlaps; gap ≥ minGap.
- **I2** First cue ≥ 0; last cue end ≤ `D + 200 ms`.
- **I3** Manifest cores tile `[0, D)` exactly.
- **I4** Every word appears exactly once (unique provenance triple).
- **I5** No ≥ 3-word n-gram duplicated across any seam.
- **I6** Determinism: reassemble twice → byte-identical SRT.
- **I7** Resume equivalence: kill the worker at a random chunk, resume → output identical to an uninterrupted run.
- **I8** Raw-only rebuild: delete all derived files, rebuild from `raw/` + manifest → identical bytes, zero API calls.

**Tests**
- **T1 Chunking equivalence:** take a ~20-minute file (under 25 MB as FLAC). Transcribe whole vs chunked with S = 3 min. Compare text (WER delta) and cue start times (median deviation). Suggested pass bars [Ours]: WER delta ≤ 2% absolute, median start deviation ≤ 250 ms.
- **T2 Drift:** a file with beeps at known times; reassembled cues align within ±150 ms at start, middle and end.
- **T3 Budget simulation:** mock Groq with tiny ASH and injected 429s; assert zero sends over budget and correct pause/resume.
- **T4 Seam stress:** disable silence snapping so seams land mid-speech; the pipeline must still satisfy I5 and report `degraded` seams.
- **T5 Silence hallucination:** a 5-minute silent chunk yields no cues, or flagged ones.

---

## 10. Failure modes

| Symptom | Likely cause | Response |
|---|---|---|
| 413 / payload too large | chunk over cap | B5 should prevent it; subdivide that range, record manifest revision |
| 429 | RPM/ASH/ASD/RPD hit | honour `retry-after`; shrink local ledger; persist `resumeAt` |
| 5xx / timeout | transient | backoff + jitter; retry the *same* chunk; count as billed |
| Repeating text / phantom lines in silence | Whisper hallucination | D8 flags; VAD-skip silent chunks; fixed language |
| Language flips mid-file | auto-detect on weak chunk | D2 fixed language |
| Cues drift progressively | offset or encoder delay | A3 normalization; FLAC/WAV chunks; T2 |
| Duplicate / missing words at seams | timestamp jitter, mid-word cut | B4 snapping, §7.4 common-gap cut, §7.7 audit |
| Wrong language track | multi-track source | A2 explicit stream selection |
| Daily budget exhausted | ASD reached | `PAUSED_BUDGET(resumeAt)`, partial SRT preview |
| Worker crash | any | G1/G2 resume; ≤ 1 chunk lost |

---

## 11. Default configuration (all tunable)

| Key | Default | Notes |
|---|---|---|
| `limits.rpm / rpd / ash / asd` | 20 / 2000 / 7200 / 28800 | load from config; org-level |
| `limits.headroom` | 15% | applied to every limit |
| `limits.maxUploadBytes` | 25 MB (hard), 20 MB (guard) | dev tier: 100 MB |
| `chunk.coreSeconds (S)` | 600 | range 300–900 |
| `chunk.padSeconds (P)` | 10 | overhead ≈ 2P/S |
| `chunk.minSeconds` | 60 | tail merge |
| `snap.windowSeconds` | ±20 | B4 |
| `snap.minSilenceMs` | 300 | B4 |
| `seam.searchHalfWindowSeconds (G)` | 5 | widen to P−1 |
| `seam.minGapMs` | 120 | common-gap detection |
| `concurrency` | 1 | max 2 |
| `retry.maxAttempts` | 5 | full jitter |
| `groq.model` | `whisper-large-v3` | turbo optional |
| `groq.temperature` | 0 | |
| `groq.responseFormat` | `verbose_json` | + word & segment granularity |
| `chunk.codec` | FLAC, 16 kHz, mono | WAV acceptable |
| `cue.maxLines / maxChars` | 2 / 42 | |
| `cue.minDur / maxDur` | 1.0 s / 7.0 s | |
| `cue.maxCps` | 20 | |
| `cue.minGapMs` | 80 | |

---

## 12. Anti-patterns (do not do these)

- Splitting by **bytes** instead of time at silence points.
- Cutting with stream copy (`-c copy`) or at arbitrary instants without silence snapping.
- Transcribing per chunk, then concatenating SRT files with a timestamp shift (duplicate cues, lost cues, broken indices).
- Float-second arithmetic for offsets.
- Holding a 1 GB file in memory or in a request body.
- Re-planning chunks on retry.
- Firing all chunks in parallel.
- Using the previous chunk's output as the next `prompt`.
- Treating per-response segment `id` / `seek` as global.
- Mutating stored raw responses.
- Hardcoding quota numbers.

---

## 13. Suggested implementation order

1. **Tier 1 (MVP):** probe → master audio → fixed-length chunks with silence snapping → sequential governor → `verbose_json` → segment-level midpoint ownership → SRT. Invariants I1–I6.
2. **Tier 2:** word-level common-gap cut, punctuation re-attachment, seam audit, cue builder with F2 constraints, `ir.json`. Add T1, T2, T4.
3. **Tier 3:** persistent ledger + pause/resume across hours and days, partial previews, resume equivalence (I7, I8), T3.
4. **Tier 4 (optional):** silence compression with TimeMap; browser-side extraction.

---

## 14. Sources and re-verify checklist

**Official sources used**
- Speech to Text: https://console.groq.com/docs/speech-to-text
- Rate Limits: https://console.groq.com/docs/rate-limits
- Model pages: https://console.groq.com/docs/model/whisper-large-v3 and https://console.groq.com/docs/model/whisper-large-v3-turbo
- Audio chunking tutorial (Groq API Cookbook): https://github.com/groq/groq-api-cookbook/tree/main/tutorials/audio-chunking
- Groq ASR Model Guide (PDF): https://groq.com/GroqDocs/Groq%20ASR%20Model%20Guide.pdf
- Your account's real limits: https://console.groq.com/settings/limits

**Re-verify before shipping**
- [ ] Current RPM / RPD / ASH / ASD and which plan they apply to.
- [ ] Max upload size on your plan.
- [ ] Supported `response_format` values. If `srt` / `vtt` ever appears, still keep the IR pipeline: chunking, budgeting and seam handling are unchanged.
- [ ] Whether `words` entries in a real response include punctuation (§7.3).
- [ ] How the audio-seconds windows behave (fixed vs rolling) by measurement.
- [ ] Your hosting platform's function duration, body-size and binary limits (H2, H3).
