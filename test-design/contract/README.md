# API contract snapshot

A dated local copy of the dev API contract, for the read-only test designer (rule 45, T7). The designer has no web or shell tools; the main conversation fetched this file once with the person's approval (Week 3 T08).

## openapi-dev-2026-12-23.json
- Source URL: `https://dev.ai-orchestration-courses.com/api/docs/json`, built from `getTarget().baseURL` with `APP_ENV=dev` (env/target.ts). Not hard-coded in any script.
- Requested: 2026-12-22T17:46:09.639Z (2026-12-23 local, UTC+7). Server `Date` header: Tue, 22 Dec 2026 17:46:10 GMT. HTTP 200. No `Last-Modified` or `ETag`.
- Content: OpenAPI 3.0.3, "Codemify QA Sandbox API" 1.0.0. 46 paths, 58 operations: 31 under `/api/*` and 27 page routes (`/login`, `/shop`, `/cart` and others).
- Auth operations: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
- Size 16335 bytes. SHA-256 `8f2ef6955633222799ab685067bd0c44d32066a6ce8ee4298ce6ddc680c83350`. (Corrected 2026-12-23: the size first recorded, 16323, counted characters, not bytes; the hash was always correct.)
- Saved byte for byte as served; never edited by hand. A newer read is saved as a new dated file, not over this one.
- **Not committed (decision 2026-12-23).** The served document's login example contains the course demo account's email and password, and CLAUDE.md forbids copying those values into other files. The JSON stays local and untracked; only this README is committed. To get it in another checkout, repeat the approved read below and compare the SHA-256.

## Change note (2026-12-23)
- Rule 45 T7 first said only to save the snapshot unchanged. At the commit review the snapshot was found to contain the course demo account's email and password in its login example.
- The existing CLAUDE.md rule ("never copy its values into other files") decided it: the JSON stays local. T7 was tightened ("never commit a snapshot JSON"), not loosened, in commit 674c2ed.
- `.gitignore` then gained `test-design/contract/*.json` (a CRITICAL file, its own commit), proven by `safety-tests/test-design.test.mjs`.
- T7's ⚠️ line still says "no `.gitignore` entry"; that wording is out of date and is left for the next reviewed update of rule 45. The remaining gaps: `git add -f`, or a snapshot saved under another name or folder.

## Compared with the catalog's read
The [test catalog](../../vault/sources/test-catalog/index.md) recorded a read of the same URL on 2026-12-19 17:13:57 UTC: OpenAPI 3.0.3, 1.0.0, 31 `/api/*` operations. This snapshot has the same version and the same `/api/*` operation count. The 2026-12-19 document was not stored, so the two cannot be compared line by line.

## Command used
```bash
APP_ENV=dev node --input-type=module -e '
import { getTarget } from "./env/target.ts";
const r = await fetch(new URL("/api/docs/json", getTarget().baseURL));
...'   # wrote the body to this folder and printed the status and headers above
shasum -a 256 test-design/contract/openapi-dev-2026-12-23.json
```
