# BUILD 1.0.5 — Konan defect round (2026-12-19)

Cycle: MAP (Graphify --code-only, 497 nodes) → SPEC (this file) → BUILD
(TDD: tests/dom/konan-1.0.5.test.ts RED 20/20 → GREEN) → PUSH → DEPLOY
(android-release.yml on push to main; release v1.0.5 + delta from 1.0.4).
No independent review/QA/live/byte verification (Ali's standing order);
builder compiled and ran the suite. Integrated skill applied; Context7 not
needed (no new library API), 21st/Strix not needed (manual security pass:
no network, no secrets, no new dependency in the app; CI delta tooling
pinned — see below).

## Fixed in 1.0.5 (each with a regression test)
1. Star plural Arabic form everywhere (starWord: 1 نجمة، 2 نجمتان،
   3–10 نجوم، 11+ نجمة) — star bar, home, stars screen.
2. Surah prev/next buttons disabled with a clear faded style at the ends.
3. Ayah progress dot turns «done» the moment its recitation ends, with
   no autoplay and no navigation.
4. Last letter (ي) button says «عودة إلى الحروف» (static + game panel).
5. Feature: «أكمل من حيث وقفت» at the top of home → first unfinished
   lesson (letters → numbers → surahs); congratulation when all done.
6. Delta step pinned: tools/make-delta.py copied into this repo verbatim
   from apps-showcase scripts/make-delta.py (sha256
   d617227e36461f02c72f31f62cda54a6ea6dab4c6362e4ca156e4cd811d93524),
   bsdiff4==1.4.4 installed with --require-hashes
   (tools/delta-requirements.txt). No unpinned download into the
   contents:write job. Verified locally in a venv: hash install OK,
   delta generated.
7. Star bar total (and the number title star) refresh the moment a star
   is earned — numbers, letter game, surah completion.
8. Fractional timeLimitMinutes (0.5) falls back to the 30 default
   instead of flooring to a 0 limit that locks lessons forever.
9. Surah autoplay advances whenever a next ayah exists, even after the
   surah was already heard in full / completed out of order.
10. Interrupting «عدّ معي» clears the demo-counted highlight (only a
    newer demo keeps it).
11. recordLessonTime carries the sub-second remainder across records
    and navigations; rapid hops accumulate.
12. «استمع لاسم الرقم» with a missing clip no longer erases the
    completion/count message.
13. ✓ with an empty/short entry at the parents gate shows «أكمل الأرقام»
    and counts no attempt (PIN and recovery answer).
14. Color cards carry aria-label with the color name (label stays hidden
    visually for 3–5).

## Verified already closed before this round (no change needed)
- Parent-gate lock persisted (1.0.3/1.0.4), parents→gate re-locks
  (exact-hash check in main.ts), «عدّ معي» earns no star by itself
  (1.0.4), setup route closed once age group is set, double-tap play
  generation guard, matching restart cancels timers, matching restart
  at the final answer keeps the earned star, SVG duplicate attributes
  0/40, progress shape validation on load, card touch styles,
  background time not counted, parents section requires PIN.

## Version
1.0.5 / versionCode 6 (package.json, package-lock, build.gradle,
workflow guard + tag default v1.0.5, delta from 1.0.4).
Tests: 170/170 (was 150), tsc clean, vite build clean.
Deferred by Ali, untouched: human voice recordings, surah text review.
