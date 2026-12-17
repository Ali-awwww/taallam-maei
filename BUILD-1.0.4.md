# BUILD 1.0.4 — Konan defect round (merged, 2026-12-17)

One unpublished release merging: triple-tap matching fix, parents-gate
lockout persistence (1.0.3 local), midnight lesson-time split, PIN pad
4-digit cap, numbers completion-repeat guard, parents session re-lock
on return to gate, «عدّ معي» demo-only (no star without child taps).

## Integrated skill record
- Spec-first: SPEC-1.0.0.md S3/S7/S8 acceptance read before coding;
  each defect got a failing acceptance test first (RED: 7 failures),
  then the fix (GREEN).
- TDD / thin slices: one defect per slice, tests in
  tests/dom/konan-1.0.4.test.ts, tests/dom/konan-1.0.4-round2.test.ts,
  tests/unit/timer.test.ts; stale acceptance tests encoding the old
  buggy behaviour (adversarial Q3/Q3c/Q7, flows count-with-me) updated
  to the defect spec, not weakened.
- Five-axis review (self): correctness — interval split walks day
  boundaries, session lock is exact-hash, demo never touches the
  counting session; readability — Konan comments at each fix site;
  architecture — no new modules, timer owns day attribution;
  security — manual pass below; performance — O(days) loop bounded
  by the router 30s cap, no new timers/network.
- Context7 (~/workspace/tools/ctx7): binary present; no new library
  or API used this round, so no doc lookup was needed.
- Graphify --code-only (~/workspace/venv-skill/bin/graphify): binary
  present; codebase is small and was mapped by direct reading of
  src/screens/numbers.ts, parents-gate.ts, main.ts, services/timer.ts.
- Manual security pass: PIN entry capped at 4 (recovery answer <=3
  digits still fits), parents session re-locks on any hash that is
  not exactly #/parents, lockout counters persist (1.0.3), no secrets
  in repo, no network, no music/ads/account, faceless art unchanged,
  no invented religious text.

## Verification (builder)
- npm run test: 150/150 passed (14 files).
- npm run lint: clean. npm run build: OK.
- Version: package.json / package-lock / build.gradle = 1.0.4,
  versionCode 5. Workflow android-release.yml creates release v1.0.4
  + delta from 1.0.1 in the same run (Actions-created releases do not
  trigger a separate delta workflow).
