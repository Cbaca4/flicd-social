# flicd — integration and private-media acceptance gate (2026-11-28)

**Status:** DRAFT release candidate for controlled staging validation. **NOT production-release approval.**

## Scope and lineage
- Candidate starts from `fix/owner-media-gateway-diagnostics-20261125` at `5a216c13078ab6688f7c97c2cf2aef5176ba3e65`.
- The candidate already descends from the independently reviewed `review/security-privacy-round3` and `review/companion-on-security` commits. Preserve their ancestry and verified feature files; do not cherry-pick those branches a second time.
- The successive UI/media fixes in draft PRs #26 → #27 → #28 → #29 → #30 are ancestors of this candidate, but remain separate draft review records.
- `main` diverged by eight historical commits (2026-09-17), touching four comment/GIF test/mapping files. The current candidate restores the substantive `appendSavedComment` server-provided `user_id` mapping with a regression test. Newer GIF composer and auth-scoped comment action tests supersede the original pre-refactor versions. A reviewer should specifically confirm this reconciliation before main integration.
- No history was force-pushed, no `main` merge, no production Supabase settings, no media deletions, no external gateway deployment.

## Gate A — current candidate automation
- [ ] Confirm exact head SHA and rerun CI **at that head** (not just historical PR #30):
  - ESLint and production build.
  - Full Vitest suite and focused account, media, privacy and cancellation tests.
  - Staging SQL/privacy policy verification workflow.
- [ ] Independent reviewer checks the candidate is additive to reviewed Security/Companion ancestry, with expected changed-file inventory.
- [ ] Verify `appendSavedComment` retains `user_id` for action ownership and never fabricates an ID when the backend does not provide one.
- [ ] Resolve any main divergence conflict against a fresh `main` SHA; do not use `--force` or `-X theirs` blindly.

## Gate B — two-account View Once live acceptance (staging only)
**Operator:** Use two dedicated synthetic staging accounts, A (author) and B (recipient). Work with a new, valid multi-frame View Once Dump; record browser + commit SHA. Never use other users' data.

Preparation:
1. On the isolated local test checkout run `git status --short` and `git rev-parse HEAD`; confirm this candidate's exact SHA. If tracked local work exists, preserve it before checking out the candidate.
2. Run the existing **localhost-only** gateway with `node --env-file=.env.gateway scripts/run-local-staging-media-gateway.mjs`. It MUST stay on `127.0.0.1:8787`; do not port-forward, tunnel, LAN-bind or publish service credentials.
3. In another terminal run `npm.cmd run dev -- --host 127.0.0.1 --strictPort` and open the local Vite site. Use distinct profiles/incognito windows for A and B.
4. Keep evidence limited to SHA, browser/device, result and HTTP **status only**; do not paste tokens, session IDs, private object paths or screenshots of private media.

Acceptance:
- [ ] A publishes a fresh multi-frame View Once Dump; it appears in the expected Home / Explore / Profile active-space surfaces, with no public preview of original bytes.
- [ ] A opens all frames, closes, reopens multiple times, and does **not** consume B's one-view claim.
- [ ] B opens the same post once, navigates between available frames, closes, and cannot reopen the media from Home, Explore, direct post navigation or stale UI.
- [ ] On B's other browser tab, concurrent duplicate claim cannot produce a second durable view. Server consumption must remain authoritative.
- [ ] Switching B → A or A → B invalidates prior in-memory viewing sessions and blob URLs; one account cannot access the other's protected media.
- [ ] Private account / follow / block changes invalidate access through every surface (Home, Explore, deep link, Board/Keep, DMs) rather than only hiding a UI card.
- [ ] At 24-hour expiry, the active card disappears; recipient authorization remains denied **on the backend**. Verify on staging seeded/controlled old posts or approved synthetic SQL fixtures; visual filtering alone does not count.
- [ ] A's expired items appear in the authenticated private Archive under the intended retention rules; B cannot access A's Archive. Verify cleanup separately.
- [ ] Record creator/recipient HTTP status, expected-vs-actual and any blockers. No security-policy bypass or RLS weakening to make the UI appear to work.

**Existing scoped evidence:** On 2026-11-25 the operator reported creator reopen PASS on PR #30's diagnostic checkout. Earlier two-account recipient privacy checks passed, but are **not** a substitute for this integrated-head retest.

## Gate C — hosted private-media transport (before public or invited remote beta)
The present `server/media/gateway.mjs` is a trusted adapter library, and `scripts/run-local-staging-media-gateway.mjs` is explicitly localhost-only. Neither is an Internet-ready service.

Follow `docs/media-gateway-deployment-contract.md`; independently implement and hostile-test:
- [ ] Hosted TLS ingress with exact host/path/method restrictions, protected origin and no bypass to the private process.
- [ ] Streaming request byte caps (8 KiB before `Request.text()`), 16 KiB headers, framing/encoding validation, header/body/idle timeouts and true stream cancellation.
- [ ] Upstream egress allowlist to only approved Supabase Auth/RPC/Storage operations. Reject redirects and SSRF. Enforce 20 MiB actual streamed response cap **before** any SDK Blob allocation.
- [ ] Total 30 s request deadline; 5 s Auth/RPC deadlines; abort live upstream work on client disconnect, not only reject the waiting promise.
- [ ] Bounded per-account/instance frame concurrency, queues, distributed fail-closed rate limits keyed to server-verified identity, memory/socket budgets.
- [ ] Preserve server-side View Once claim consumption, source-location recheck, block/session/expiry checks, private `no-store` response headers on successes/errors, and no leaked keys, paths or tokens.
- [ ] Private bounded cleanup worker with retries, alerting, retention/lease enforcement and no unapproved real-media purge.
- [ ] Demonstrate adversarial tests for oversize/chunked bodies and streams; slow/no-response upstreams; client abort; concurrent claims; rate-limit bypass; proxy/CDN cache behavior and permissions changing mid-download.
- [ ] Audit staging migration history and isolated migration parity before touching production. Any remote schema rollout requires its own review/approval.

## Merge criteria
A green GitHub Actions run alone is **not** enough. Merge to `main` only after Gates A+B and a separate security reviewer approve the exact candidate SHA. Gate C must pass **before public hosted media or external beta activation**. For now, leave PR in draft, gateway bound to localhost, and production untouched.

After merge, verify final `main` SHA with CI, make staging deployment explicit, and rerun a focused QA smoke test. Do not delete historical draft PRs until audit links and branch dependencies are reconciled.
