# Agent 1 → Agent 3: expiry correction and dependency maintenance

Status: LOCAL IMPLEMENTATION AND VALIDATION COMPLETE. Final release readiness remains PENDING independent review of the integrated head and hosted staging acceptance. This report is not independent security approval, merge authorization or deployment approval.

## Candidate identity

- Worktree: `C:/Users/Baco/Downloads/flicd/flicd-agent1-integration-20261128`.
- Branch: `agent1/integration-security-20261128` (local only).
- Agent 3 reviewed baseline: `a7bcdc603fc05fd900de803dbc0eb57ed3092e11`.
- SQL/testing commit: `c555c83ff8303a83086bfc7ae0bcbd8d49b8aebe`.
- Validated source/dependency commit: `0722721636a8935b8ff03c4fe319fa9d07c4ac66`.
- The following handoff/evidence commit changes documentation only. Resolve its exact final SHA with `git rev-parse HEAD`; the completion response records it without a circular self-hash.
- PR #31 remains draft at `04fbe3b8f55a1a4461f7e9eceb9f89e90173e966`; no remote changes were made. Preserve its existing consolidation and reviewed ancestry. Do not duplicate PRs #26–#30.

## Authenticated review input and scope

All 106 entries in Agent 3's `agent3-expiry-review-20261128/SHA256.json` were verified against exact raw bytes. Both complete new function definitions match the supplied recommendation SQL after line-ending normalization. The report and original evidence remain unchanged; previous negative results are retained as baseline evidence, not relabelled as current failures.

Only one new migration was added: `supabase/migrations/20261129010000_enforce_private_media_post_lifetime.sql`.

1. `private.media_post_visible` retains identity, ownership, bilateral block, privacy and accepted-follow conditions. Non-authors need `created_at > clock_timestamp() - interval '24 hours'` for `24h` and `once` modes. Authors and existing nonexpiring modes retain their prior access.
2. `media_claim_view_once` rechecks actor validity and post visibility immediately before returning, after post/claim/compatibility-row work. A rejection rolls back this statement's new claim/view rows; accepted claims are not deleted, refunded or rewritten.
3. Existing ACLs, synthetic staging guard, owner/frame authorization, source identity/provenance, private Archive, durable Keep semantics and protected media delivery remain intact. No age condition was added to `media_source_location`.

No historical migration or immutable migration payload was edited. Every previously tracked Companion source/asset hash remains unchanged, including the eight approved reference hashes. Other agents' worktrees and the original AppShell edit were not modified; recorded HEAD/status/index observations remain unchanged.

## Regression integration and results

- Ported Agent 3's actual 21-case SQL/gateway matrix into `scripts/verify-local-media-expiry.mjs`, replacing reviewer-specific paths/injection with repository-local fixture setup. The original candidate reproduced **9 PASS / 12 FAIL** before implementation.
- Added three regressions: actor-session expiry across a row-lock wait; denied recovery preserving a previously accepted claim/view; forward migration ACL/claim preservation and missing-marker rollback.
- Final matrix: **24 PASS / 0 FAIL**, including a rerun at source commit `0722721`.
- The post-row-lock case also asserts zero new compatibility view rows. Tests prove live-before/expired-after transitions with real independent PostgreSQL connections; they do not pretend to freeze database time.
- Reconciled the historical edge case: live-age per-account backfill and global-timestamp isolation remain positive controls; a separate unconsumed 40-day post must deny access without creating a claim.
- Added the matrix to the SQL CI workflow and `npm run test:security:expiry`. Five additional normal Vitest tests guard forward-only order, two-function scope, unchanged ACL policy, database-clock/author predicates, final recheck placement and workflow wiring.
- Local fixture setup applies the new migration after the five historical media migrations. Specialized upgrade/archive fixtures also apply it. The artifact verifier still authenticates all five old payloads and now checks/reports the sixth migration separately.

## Dependency maintenance

| Package | Before | Validated lockfile |
| --- | --- | --- |
| vite | 8.3.0 | 8.4.0 |
| vitest / @vitest/mocker | 5.0.0 | 5.1.2 |
| eslint | 10.10.0 | 10.16.0 |
| @eslint/config-array | 0.23.5 | 0.23.7 |
| minimatch | 10.2.6 | 11.0.9 |
| source-map-js | 1.2.1 | 1.2.4 |
| undici | 8.10.2 | 8.14.0 |
| zod | 4.6.5 | 4.6.7 |

Registry metadata was retrieved for the assessed Vite/Vitest/ESLint versions and minimum transitive targets. Their engine/peer ranges support the verified Node 22.23.2 environment. Top-level Vite/Vitest/ESLint versions are pinned, not floating `latest`.

`@vitejs/plugin-react` remains at the previously installed 6.1.1 and was moved to devDependencies. Targeted transitive updates used supported parent ranges. No forced audit fix, package override or unrelated direct runtime upgrade was used. Coordinated Vitest/ESLint/Vite graph changes, including their native/optional tooling packages, are recorded in the dependency delta evidence. Runtime application package versions are unchanged.

Actual isolated `npm ci --omit=dev --ignore-scripts` installed the runtime graph without Vite, plugin-react, source-map-js, Vitest or ESLint. Full `npm ci` also passed. Fresh `npm audit --json` and `npm audit --omit=dev --json` both report **0 known vulnerabilities**, down from 9 affected packages (4 high / 5 moderate) in the authenticated baseline. This is an audit result, not proof that every dependency is defect-free. Updating npm's jsdom-owned undici does not update Node's independently bundled fetch implementation.

## Complete local validation

Commands, exit codes, RED/GREEN output, dependency deltas, raw-review identity and browser JSON are retained in `docs/evidence/agent1-expiry-maintenance-20261128/`.

- Clean install: PASS (`npm ci`).
- Strict lint: PASS (`npm run lint`, zero warnings allowed).
- Full application tests: PASS, **681 tests / 100 files** under Vitest 5.1.2, compared with baseline 676 / 99.
- Focused account/security selection: PASS, **210 / 22 files**.
- Focused Companion/dock/theme selection: PASS, **130 / 13 files**. Subset totals are not added to full-suite totals.
- Build: PASS, Vite 8.4.0; JS 738.19 kB / 206.32 kB gzip. Large-chunk warning remains. New bundler warnings identify upstream lucide-react `use client` directives in two modules; they were not suppressed or treated as failed build output.
- Migration guard: PASS, five immutable payloads plus one new forward migration; all modified MJS runners pass `node --check`.
- Actual PostgreSQL workflow baseline RLS, DM integrity/private helper and profile-media assertions: PASS.
- Nine PostgreSQL/HTTP suites: PASS — media-security, media-expiry, keeps, keep-library, media-edge-cases, media-blocking, media-boundaries, media-upgrade, media-http.
- Chrome media/Boards: PASS, **32 cases**, including **8 A3-R3-001** delayed-identity/credential cancellation cases. Real React/components, loopback HTTP and PostgreSQL; synthetic Auth/Storage.
- Chrome account isolation: PASS, **8 desktop/mobile cases**, with real FlicdApp/BoardStudio and synthetic API/Auth seams.
- Companion Chrome source-CSS AND actual production-build-CSS runs: PASS. In each mode: **264 raster cases**, **36 approved reference-frame comparisons**, interaction/mobile settings checks, **5 calendar cases**, **4 native-keyboard focus cases**, and keyboard costume/animation checks. Physical devices and other browser engines are not implied.
- Historical/source preservation, Git diff/staged whitespace checks and scoped credential-pattern scan: PASS. Environment/credential files were not read.
- Local synthetic fixture databases were removed by their owners; the owned loopback PostgreSQL cluster was stopped and its listeners verified closed. No hosted database or service was used.

Evidence text logs normalize line endings and trim terminal trailing whitespace for repository hygiene. Original execution logs and screenshots remain under the owned scratch prefix. `SHA256SUMS.json` identifies canonical-LF text hashes and excludes itself; immutable Companion/review checks remain raw-byte hashes.

## Independent-review checklist

1. Review `git diff a7bcdc6..0722721` and the later documentation-only delta; confirm exactly one new migration and no edits to approved history, Companion, production data or secrets.
2. Compare the two new function definitions with the checksum-verified Agent 3 recommendations. Review the final recheck after every potentially blocking operation, statement rollback and permanent-claim preservation.
3. Run `npm ci`, `npm run lint`, `npm test`, `npm run build`, and the SQL workflow against a new disposable synthetic PostgreSQL instance. Set `FLICD_LOCAL_PSQL` and a loopback `FLICD_LOCAL_PG_PORT`; then run `npm run test:security:expiry` without bypass flags.
4. Review the new 24-case runner, fixture-chain wiring, historical 40-day split and lockfile/runtime packaging delta. Inspect the captured pre-fix failures separately from final green results.
5. Approve or reject the exact final integrated head independently. Agent 3's prior recommendation validation is not approval of this implementation, dependency graph or documentation commit.

## Remaining release gates

- Independent integrated-head security approval: PENDING.
- Hosted Linux/GitHub Actions at the new SHA: NOT RUN; nothing was pushed and no workflow was dispatched.
- Hosted migration-history/function/RLS/Storage parity: NOT RUN. The new SQL remains synthetic-marker guarded; applying hosted migrations requires separate review, an approved plan and explicit operator authorization.
- Dedicated two-account staging acceptance: NOT RUN; no credentials or real accounts were inspected. Verify fresh multi-frame Dump/Roll author reopen, recipient once-only/replay/concurrency, account switching/blob invalidation, server-side expiry at and across deadlines, Archive ownership and existing Keep behavior on the actual final staging build.
- Review hosted private follower/following access and all Home/Explore/deep-link/DM/Board paths. Local fixtures do not establish provider schema or session-revocation parity.
- Hosted media transport remains a separate gate under `docs/media-gateway-deployment-contract.md` and issue #32. Do not expose the localhost runner or perform real-media cleanup.
- Physical devices, comprehensive accessibility and other browser engines remain outside these local Chrome claims.

The earlier expiration/audit blockers are repaired and validated locally, not certified as resolved in a hosted environment. Retain PR #31 consolidation. Only after independent approval, hosted staging validation and explicit publication/merge authorization should these local commits be proposed for that candidate. No push, PR edit, merge, deployment or hosted Supabase operation was performed.
