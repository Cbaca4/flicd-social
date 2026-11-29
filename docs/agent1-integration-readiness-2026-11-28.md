# Agent 1 — Integration and Security Readiness

Verdict: NOT MERGE-READY. A reproducible backend View Once expiration gap remains. Local integration and regression validation are complete; live staging acceptance and independent security approval are blocked/pending. No remote write, PR merge, deployment, hosted migration, or production operation was performed.

## Candidate and preservation

- Worktree: `C:/Users/Baco/Downloads/flicd/flicd-agent1-integration-20261128`.
- Branch: `agent1/integration-security-20261128` (local only).
- Assembled upstream candidate: PR #31, `04fbe3b8f55a1a4461f7e9eceb9f89e90173e966`.
- Validated source commit: `27c79e9d48ec80388406f5cbfe369f9e55d56875` — adds only `.gitattributes`.
- The following documentation/evidence commit does not change application, SQL, dependency, or test source.
- Existing candidate already contains reviewed Security `e2129c604af78654c5d6851c3a7c82cdbd015388`, Companion `b1d03508d4bb1326e8f29df98ea2b8fe0453c36a`, and PR #26–#30 ancestry. No duplicate cherry-picks or additional merges were needed.
- Security tree `a0ee3672817e2443f8dfbd1d80267d8261bcefef` and combined Companion tree `d1b1de55fd3a4d4e6b6ae1ae36f030f6d67f5cab` match their published review records.
- Companion source/assets are unchanged from the reviewed #13 delta. All eight approved reference hashes match. AppShell's later global-color additions preserve Companion readiness, user ID and unread navigation props.
- A3-R3-001 creation cancellation, `boardApi.js`, and cancellation regressions retain the reviewed guards. Later Board changes degrade media outages without granting access or changing cancellation dispatch.
- Original checkout remains on `02355c2daac581006634542af577cca4615bd32e` with its existing AppShell edit excluded. HEAD/status/index snapshots of the original, security staging, Agent 2 and Agent 3 worktrees remained unchanged. No files were written in those worktrees.

## Dependency order and PR state

| PR | Exact head | Base | Changed paths | Observed hosted checks |
| --- | --- | --- | --- | --- |
| #26 | `13f983d0777a9d5f41c5652c03cb170c4c46eec9` | #24 / `072d2336ab9fda147268238847fd16699ed48c4b` | 26 | Verification FAIL; SQL PASS |
| #27 | `5d83adf49e4698afd7a791e2a47529e61a37e203` | #26 | 17 | Verification + SQL PASS |
| #28 | `e9c96e95ecdf218d2ce02166d9edfb9be843f2d0` | #27 | 4 | Verification + SQL PASS |
| #29 | `de44d236032f53c83f86a02d9389701500b17fdd` | #28 | 4 | Verification + SQL PASS |
| #30 | `5a216c13078ab6688f7c97c2cf2aef5176ba3e65` | #29 | 5 | Verification + SQL PASS |
| #31 | `04fbe3b8f55a1a4461f7e9eceb9f89e90173e966` | main `06dac0f3add2d2019dd8446adb56db8ac5b24756` | consolidated | Verification + SQL PASS |

GitHub paginated inventories for #26–#30 match declared counts and local Git comparisons exactly; no missing paths were found. All listed PRs are draft with no formal GitHub review approvals. Historical independent local Security/Companion reviews are separately recorded by #12/#13; they do not approve new integrated changes.

The logical stack is #11 → #12 (Security) → #13 (Companion) → #14 → #15 → #16 → #17 → #18 → #19 → #20 → #21 → #22 → #23 → #24 → #26 → #27 → #28 → #29 → #30. #25's creator-generation fix was ported by #27; do not blindly merge that sibling again.

#31 already reconciles the eight divergent historical main commits using a two-parent merge. It is zero commits behind the fetched main. Relative to #30 its substantive changes are limited to server-returned `commentFeed.user_id` preservation, corresponding tests, and the integration gate document. New authenticated comment/GIF tests supersede the historical pre-refactor versions.

Recommended eventual merge sequence:

1. Resolve the expiration finding below in a separately reviewed local security delta; preserve all original reviewed commits, permanent claims and owner access. Do not weaken or refund claims.
2. Review/include the narrow LF checkout fix from `27c79e9` in the consolidation candidate, only after publication authorization. Rerun exact-head CI and staging acceptance after any change.
3. After independent security sign-off, live two-account acceptance and explicit merge authorization, merge the consolidated #31 candidate into main using an ancestry-preserving merge. Do not separately merge the already included draft stacks as a second integration.
4. If the operator instead elects stack-by-stack integration, the dependency order for the requested PRs is strictly #26 → #27 → #28 → #29 → #30, after their upstream Security/Companion prerequisites. #26 must not land as a standalone release: #27 repairs its known failures. Each PR must be reviewed against its then-current target.

No merge is recommended now. Existing #31 remains unchanged; the local commits have not been published or added to that PR.

## Safe repair

A Windows `core.autocrlf=true` checkout converted approved reference text and source CSS to CRLF. The first full suite reported 674 passing / 2 failing tests. Git blob SHA-256 values matched all approved reference values, isolating checkout conversion rather than changed artwork.

`.gitattributes` pins LF only for the five hash-bound Companion text references and `src/styles.css`. Canonical bytes were restored from verified Git blobs in this owned checkout, not regenerated. No manifest, test expectation, SQL, runtime code or dependency was changed. A fresh-prefix checkout with the Windows Git configuration also preserves the approved hashes and exact CSS bytes. Subsequent full suite passes 676/676.

## Executed verification

Commands and sanitized output are retained in `docs/evidence/agent1-integration-20261128/`. Console evidence has normalized line endings; one trailing space from Vite's reporter line was removed for Git whitespace validation, without changing any result. `SHA256SUMS.json` records canonical-LF text hashes (normalize CRLF to LF before verification); it excludes itself. Approved Companion reference checks remain raw-byte SHA-256, without normalization.

- `npm ci`: PASS; locked dependencies installed in this worktree only. No lockfile change.
- `npm run lint`: PASS, strict `--max-warnings=0`.
- `npm test`: PASS, 676 tests / 99 files after LF repair; repeated before source commit.
- CI account-generation/credential-dispatch selection: PASS, 210 tests / 22 files.
- Companion + AppShell dock/theme selection: PASS, 130 tests / 13 files.
- `npm run build`: PASS. Existing large-chunk warning remains (739.11 kB JS / 206.51 kB gzip); it was not suppressed.
- `node scripts/verify-media-migration-artifacts.mjs`: PASS, all five complete migration payloads match tracked SQL and dependency order.
- Disposable PostgreSQL 17.11: workflow bootstrap, private-media/DM integrity/private-helper migrations, RLS assertions, profile-media migration and profile-media assertions PASS.
- Eight existing local PostgreSQL/HTTP suites PASS: `verify-local-media-security`, `verify-local-keeps`, `verify-local-keep-library`, `verify-local-media-edge-cases`, `verify-local-media-blocking`, `verify-local-media-boundaries`, `verify-local-media-upgrade`, `verify-local-media-http`.
- Chrome account browser matrix PASS, 8 desktop/mobile cases (real FlicdApp/BoardStudio, synthetic Auth/API seams).
- Chrome media/Board matrix PASS, 32 cases (real components/HTTP/PostgreSQL; synthetic Auth/Storage), including eight A3-R3-001 cancellation cases, concurrent once claims/replay, stale credential acquisition, account switching, sparse owner Archive, legacy retention and cleanup.
- Companion Chrome verification PASS: 264 raster cases, 36 reference-frame comparisons, responsive settings/interaction checks; calendar PASS 5 scenarios; native focus PASS 4 cases; keyboard costume/animation checks PASS. These runs use source CSS, not a hosted app or physical device.
- Additional SQL acceptance probe: author repeat-open twice with zero claims PASS; recipient claim then replay-denial PASS; fresh claim after 25-hour View Once age FAIL (see below).
- `npm audit --json`: FAIL, 9 affected packages (5 moderate, 4 high). High packages: `vite`, `source-map-js`, `undici`, `zod`. `npm audit --omit=dev` still reports 2 high packages (`vite`, `source-map-js`; Vite is installed through the production dependency graph). This is an advisory finding, not proof of a browser-bundle exploit. No automatic audit fix or dependency upgrade was performed.
- `git diff --check`, staged-path allowlist and immutable reference/hash checks PASS for the narrow source commit.

The portable PostgreSQL archive checksum was independently rechecked against the vendor-repository checksum reference: `4b8db0930c38f6ef845db919551dedda3b6b845aeb0927b3d79a6e8e9e4537cf`. Tooling/cluster remained scratch-only, loopback-bound; no service installation. Zero generated fixture databases remained; the owned cluster was stopped and fixed browser/Vite/DB ports verified closed.

## Confirmed blocker: backend View Once age enforcement

Severity: HIGH release privacy gate. Evidence: real disposable PostgreSQL using the candidate's actual migrations; not a claim about hosted schema state.

- `supabase/migrations/20261019010000_per_account_view_once.sql:57` defines `media_post_visible` with account/follow/block checks but no post-age limit.
- Final claim implementation at `supabase/migrations/20261020011000_media_authority_final_boundaries.sql:37` checks visibility and mode, not 24-hour age; final frame authorization at line 74 also delegates to that age-unbounded visibility check.
- `scripts/verify-local-media-edge-cases.mjs:7`–12 explicitly expects an unconsumed account to obtain a claim on a 40-day-old View Once post. A green legacy suite therefore does not prove the newer 24-hour release gate.
- The additional probe creates only synthetic posts, ages a fresh unconsumed View Once post to 25 hours, and calls the actual `media_claim_view_once`. It succeeds instead of rejecting. The assertion exits 1 with `Missing expected rejection`.
- Prerequisites/impact: an eligible authenticated recipient with a valid session and retained post UUID can obtain a fresh claim after the UI lifetime, if the deployed authority matches this migration chain. UI filtering does not enforce this boundary.
- Required follow-up: independently reviewed backend expiry policy plus regression coverage for expired fresh claims, an active claim crossing the deadline, metadata/direct-link authorization, author reopen and private Archive. Preserve per-account consumption and accepted-work cancellation semantics.

No SQL/product lifetime rule was silently changed to make acceptance green. This policy conflicts with the stated integrated release gate and its historical tests, so it requires explicit security/product adjudication and independent review. The first version of the acceptance probe had an incorrect owner-frame response-field assertion; that harness error is retained separately from the corrected, reproducible expiry failure.

## Remaining gates and evidence limits

1. Live staging two-account browser tests NOT RUN: no dedicated staging accounts/sessions or approved runnable credential configuration were supplied to this isolated worktree. No `.env` or credential-store discovery was performed. Historical user-reported creator success on #30 is not an exact-candidate retest.
2. Independent integrated-head security approval is PENDING; this implementation/validation session does not substitute for Agent 3 or human review.
3. Hosted migration/function/RLS parity, private follower/following direct-table access, provider session revocation, backend 24-hour expiry and cleanup, and staging Archive behavior remain unverified on the provider. Synthetic Auth/Storage results cannot establish those claims.
4. Dependency advisories require a separately reviewed update and rerun; the candidate is not vulnerability-free.
5. Hosted gateway ingress/egress/streaming limits remain prohibited for public exposure under `docs/media-gateway-deployment-contract.md` and issue #32. Local HTTP success is not deployment readiness. No Internet binding, tunnel or port forwarding occurred.
6. Physical mobile devices, other browser engines, comprehensive accessibility and production-build browser parity are not certified by these source-CSS Chrome tests.
7. Hosted CI is green at upstream `04fbe3b`; there is no hosted CI for local `27c79e9` or the documentation commit because no push was authorized or attempted.

Retain the draft PR and this local candidate for review; do not merge, deploy, apply hosted migrations or clean up real media on the strength of these results.
