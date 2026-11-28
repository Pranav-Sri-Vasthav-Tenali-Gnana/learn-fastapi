# Build plan & resume notes: Routewise (FastAPI course)

Static site, no build step, no backend. GitHub Pages from `main` (root).
Live: https://pranav-sri-vasthav-tenali-gnana.github.io/learn-fastapi/
Preview locally: `node tools/serve.mjs 5182` → http://localhost:5182 · Validate: `node tools/check.mjs`

Same engine and lesson schema as the sister projects (C:\Users\tgpra\Documents\learn-docker-linux, learn-rest-api, learn-ai-engineering); see learn-rest-api/BUILD_PLAN.md for the full schema description. localStorage prefix: `routewise:`.
- `js/course.js`: syllabus (54 lessons, 12 modules). `js/lessons/mXX.js`: `export default { '<lessonId>': {...} }`.

## Quality bar (user request)
Lessons must be DETAILED, not compact: about 8-11 steps each, 2-3 substantial paragraphs per step, a callout, "What changed" lists, live metrics with '!'/'+' markers, a rich node diagram with per-step overrides and flows, a recap table, a "Build it" code tab with real, runnable FastAPI/Python code, and 3 quiz questions. Reference lessons: learn-rest-api/js/lessons/m10.js 'idempotency-keys', learn-docker-linux/js/lessons/m05.js. Content must be accurate for current FastAPI, Pydantic v2 and SQLAlchemy 2.0.
Beware: lesson text is in single-quoted JS strings. Avoid raw apostrophes (use \u2019) and raw single quotes inside code snippets in text (code tabs use backtick template strings; escape backticks and ${ there).

## Status
- [x] Engine copied and rebranded (Routewise, `routewise:` storage keys)
- [x] js/course.js syllabus (54 lessons, 12 modules)
- [x] js/playground.js: request simulator (path/query/header/body resolution, Pydantic v2 lax conversion, exact 422 detail format, 404/405) + status code chooser
- [x] js/lab.js: Endpoint Lab (choices → latency/throughput, security, maintainability, review, generated router + tests)
- [x] m01 Python for APIs (detailed)
- [x] m02 FastAPI Basics (detailed)
- [x] m03 Dependency Injection (detailed)
- [x] m04 Databases (detailed)
- [x] m05 Errors, Validation & Middleware (detailed)
- [x] m06 Authentication & Authorization (detailed)
- [x] m07 API Security (detailed)
- [x] m08 Beyond Request/Response (detailed)
- [x] m09 Testing (detailed)
- [x] m10 Performance (detailed)
- [x] m11 Deployment & Operations (detailed)
- [x] m12 Capstone Projects (detailed)
- [x] GitHub Pages enabled (main, root)
- [x] Live URL checked 2026-11-28 (lesson async-await, playground request simulator, Endpoint Lab: render, no console errors)

Commit and push after each module (`git push` uses Git Credential Manager; the `gh` CLI login is expired).

## Resume notes (2026-11-28)
Paused at 7/54 lessons because the 5-hour usage window reached its limit. Next: finish m02 (response-models, status-codes-routers) by appending to js/lessons/m02.js, then m03..m12 in order, one file per module, `node tools/check.mjs` → 0 problems, commit + push per module.
