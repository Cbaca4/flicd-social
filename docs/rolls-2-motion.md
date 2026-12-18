# Rolls 2.0: Motion (draft)
Base: PR #31 at 6d4771d8c01d5e9c7c305b263a30a182cf9622f5. Port/rebase after Hermes' local December posting-integrity fixes; do not merge or deploy this candidate independently.

- Preserve Classic (manual), add Echo (previous photograph shrinks into current composition) and Cinema (slow camera push). Explicit play/pause; no loop, no video export, no new music source, no changes to permissions.
- New capture only: choose 1–8 frames; accept camera or gallery; use temporary object URLs for local preview and revoke them. Historical Rolls remain viewable at their original lengths.
- Persist non-Classic style as additive, constrained metadata. Migration must be reviewed and applied to isolated staging before testing publication; never run hosted SQL automatically. Old posts default to Classic, unknown styles fall back safely.
- Viewer reuses slide navigation and existing authorized media resolution. The previous-frame inset is disabled while View Once is locked, and removed on session end. Motion pauses when interacting with swipe, opening comments, hiding the document or closing the viewer. No background rendering or replay across sessions.
- Test style normalization, frame bounds, draft preview and object URL cleanup, explicit playback and timing, media readiness, View Once locked/after claim, and compatibility for old posts. Exercise author/recipient account switching and real mobile devices after P0 integration. Existing posting reconciliation defects remain a release blocker.

## Verification (2026-12-17)
Reconstructed the public PR #31 source/test checkout from its exact GitHub revision and installed the locked dependencies using the CI placeholder Supabase configuration only. Strict ESLint passed, production build passed (existing bundler size/module-directive warnings), and Vitest passed 690 tests across 102 files. The Echo inset is bounded to two prior loaded frames and reuses existing displayed URLs; it makes no extra media signing/claim requests. DB migration execution, real-device visual review, protected staging A/B and the P0 posting reconciliation remain unverified. Do not merge until those gates are satisfied.
