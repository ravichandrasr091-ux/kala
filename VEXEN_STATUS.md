# KALA VEXEN 1-6 Status Ledger

Updated: 2026-12-30 (Worker Version `42366633-18d9-40cb-99d5-0a1d02b3c02d`)

| Stage | Scope | Status | Primary Artifacts | Real Gap / Notes |
| :--- | :--- | :--- | :--- | :--- |
| VEXEN 1 | Core API & Honesty Rules | VERIFIED | `src/index.js` (`/v1/chat`) | Uses `@cf/meta/llama-3.3-70b-instruct-fp8-fast` with honesty rules in system prompt. |
| VEXEN 2 | Persistent Memory (D1) | VERIFIED | `schema.sql`, `src/index.js` (`/v1/memory`) | CRUD, revisions, `memory_audit`, and chat injection verified. |
| VEXEN 3 | Validated Corrections | VERIFIED | `corrections_schema.sql`, `src/index.js` (`/v1/corrections`) | Provenance, revisions, conflict flag, and `correction_audit` verified. |
| VEXEN 4 | Deterministic Math & Exec Audit | VERIFIED | `src/index.js` (`/v1/verify/math`), `run_verified.py`, `execution_audit.jsonl` | Local Python runner logs `exit_code`, `stdout`, `stderr`, `elapsed_ms`. |
| VEXEN 5 | Auth Hardening | PARTIAL | `src/index.js`, `MEMORY_API_KEY` | Write/delete guarded (`401` without token); `GET` routes remain unauthenticated. |
| VEXEN 6 | Schema-Attested Routing | PARTIAL | `src/index.js` | Reynolds prompt injection works, but structured `verified_math` field and remote sandbox are missing. |
