# Provenance: Claude STT Engine

## Source
- Local project: `prd/my-stt/antropic-mic` (author-owned repository, branch `feat/panning-stt-bun`, commit `df0904f`)
- License: MIT (`UPSTREAM-LICENSE`)
- Copied / ported components:
  - WebSocket endpoint and query specification (`src/constants/endpoints.js`, `src/constants/protocol.js`, `src/constants/audio.js`)
  - Binary PCM chunk validation & message contracts (`src/contracts/protocol.contract.js`)
  - Streaming client & transcript/endpoint accumulation (`src/client/claudeSttClient.js`)

## Local adaptations
- Ported from CommonJS (`require`) to strict TypeScript ES modules with Zod v4 validation (`claude-ws-protocol.ts`).
- Replaced Windows desktop `ffmpeg dshow` / `sox` mic capture, PowerShell mouse hook, clipboard utilities, and `context.md` secret fallback with a pure `SttProvider` server adapter (`claude-ws.ts`) + `ffmpeg-static` / WAV `ArrayBuffer` transcoder (`pcm-transcoder.ts`) and `ws` client compatible with Next.js Node runtime and Bun.
