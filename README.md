# Routewise: learn FastAPI, one request at a time

An interactive, step-by-step course on building production APIs with FastAPI: Python type hints, async/await and Pydantic v2, routing and parameters, dependency injection, SQLAlchemy 2.0 and Alembic, errors and middleware, authentication (OAuth2, JWT, scopes, API keys), API security, background work, WebSockets and streaming, testing, performance, deployment and observability, and five end-to-end capstones.

**Live site:** https://pranav-sri-vasthav-tenali-gnana.github.io/learn-fastapi/

## What's inside
- **54 lessons in 12 modules**, grouped into tracks: Foundations · Data · Security · Real-time · Quality · Production · Capstone.
- Each lesson is an animated step-by-step story (setup → problem → solution → trade-off → recap) with a diagram, live metrics, "what changed", a recap table, a quiz, and a "Build it" tab with real, runnable FastAPI / Python code.
- **Playground:**
  - a request simulator: send requests to a pretend FastAPI app and see how each value maps to a path, query, header or body parameter, how it is converted, and the exact 422 body FastAPI + Pydantic v2 would return (plus 404 / 405 routing behaviour),
  - a status code chooser with the FastAPI code for each situation.
- **Endpoint Lab:** choose operation, sync/async, database access, schemas, auth, pagination, error handling, side work, rate limiting and tests, and get latency/throughput estimates, security and maintainability scores, a review with the lesson behind each finding, and the generated router code plus tests.
- **Cheatsheets:** one page per module, generated from the lessons.
- Progress is saved in your browser. No account, no backend.

## Run locally
```
node tools/serve.mjs 5182     # then open http://localhost:5182
node tools/check.mjs          # validate lesson data
```
Sister projects: [learn-rest-api](https://github.com/Pranav-Sri-Vasthav-Tenali-Gnana/learn-rest-api) · [learn-docker-linux](https://github.com/Pranav-Sri-Vasthav-Tenali-Gnana/learn-docker-linux) · [learn-ai-engineering](https://github.com/Pranav-Sri-Vasthav-Tenali-Gnana/learn-ai-engineering).
