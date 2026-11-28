// Syllabus: tracks (g), modules and lesson outlines. Lesson content lives in js/lessons/<id>.js.
export const MODULES = [
  { g: 'Foundations', id: 'm01', t: 'Python for APIs', c: '#fbbf24', lv: 'Beginner', d: 'The Python features FastAPI is built on: type hints, async/await and Pydantic v2.', ls: [
    ['type-hints', 'Type Hints That Do Work', 'Annotations, Optional, unions, generics and Annotated: the language FastAPI reads.'],
    ['async-await', 'async / await and the Event Loop', 'Coroutines, awaiting I/O and why one thread can serve many requests.'],
    ['pydantic-models', 'Pydantic v2 Models', 'BaseModel, validation, coercion, strict mode and serialization.'],
    ['pydantic-advanced', 'Pydantic Validators & Settings', 'field_validator, model_validator, computed fields and pydantic-settings.'] ] },
  { g: 'Foundations', id: 'm02', t: 'FastAPI Basics', c: '#2dd4bf', lv: 'Beginner', d: 'From a first app to path, query and body parameters with automatic docs.', ls: [
    ['first-app', 'Your First FastAPI App', 'ASGI, Uvicorn, routes, the interactive docs and the OpenAPI schema.'],
    ['path-query-params', 'Path & Query Parameters', 'How FastAPI decides where each value comes from and validates it.'],
    ['request-body', 'Request Bodies', 'Pydantic models as bodies, nested models, multiple bodies and Body().'],
    ['response-models', 'Response Models', 'response_model, filtering secrets, input vs output schemas.'],
    ['status-codes-routers', 'Status Codes & APIRouter', 'Correct status codes, tags, prefixes and splitting the app into routers.'] ] },
  { g: 'Foundations', id: 'm03', t: 'Dependency Injection', c: '#60a5fa', lv: 'Intermediate', d: 'Depends(): sharing logic, resources and rules across endpoints.', ls: [
    ['depends-basics', 'Depends() Basics', 'Functions as dependencies, Annotated aliases and the dependency graph.'],
    ['yield-dependencies', 'Dependencies with yield', 'Opening and closing resources per request: sessions, clients, locks.'],
    ['class-dependencies', 'Class & Parameterized Dependencies', 'Callable classes, factories and reusable pagination or permission checks.'],
    ['global-dependencies', 'Router & App Dependencies', 'Applying dependencies to whole routers, caching and lifespan state.'] ] },

  { g: 'Data', id: 'm04', t: 'Databases', c: '#34d399', lv: 'Intermediate', d: 'Persisting data with SQLAlchemy 2.0, SQLModel and Alembic.', ls: [
    ['sqlalchemy-setup', 'SQLAlchemy 2.0 with FastAPI', 'Engine, Session, typed ORM models and a session-per-request dependency.'],
    ['crud-endpoints', 'CRUD Endpoints', 'Create, read, update, delete with select(), 404s and partial updates.'],
    ['relationships', 'Relationships & N+1 Queries', 'One-to-many, many-to-many, selectinload and joinedload.'],
    ['alembic-migrations', 'Alembic Migrations', 'Autogenerate, review, upgrade and safe schema changes.'],
    ['async-db', 'Async Databases', 'AsyncSession, asyncpg, expire_on_commit and when async helps.'],
    ['transactions', 'Transactions & Concurrency', 'Atomic units of work, row locks, optimistic locking and unique constraints.'] ] },
  { g: 'Data', id: 'm05', t: 'Errors, Validation & Middleware', c: '#f472b6', lv: 'Intermediate', d: 'What happens when things go wrong, and code that runs around every request.', ls: [
    ['http-exceptions', 'HTTPException & Custom Errors', 'Raising errors, domain exceptions and exception handlers.'],
    ['validation-errors', 'Validation Errors (422)', 'Reading 422 bodies, customising them and returning Problem Details.'],
    ['middleware', 'Middleware', 'Request IDs, timing, CORS, GZip and pure ASGI middleware.'],
    ['lifespan-events', 'Lifespan & Startup', 'The lifespan context manager, shared clients and graceful shutdown.'] ] },

  { g: 'Security', id: 'm06', t: 'Authentication & Authorization', c: '#a78bfa', lv: 'Intermediate', d: 'Who is calling and what they may do.', ls: [
    ['password-hashing', 'Users & Password Hashing', 'Storing passwords with Argon2/bcrypt, sign-up and login.'],
    ['oauth2-password-jwt', 'OAuth2 Password Flow & JWT', 'OAuth2PasswordBearer, issuing and verifying JWT access tokens.'],
    ['current-user', 'Current User & Permissions', 'get_current_user, roles, ownership checks and 401 vs 403.'],
    ['scopes-refresh', 'Scopes & Refresh Tokens', 'Security scopes, short-lived access tokens and rotation.'],
    ['api-keys', 'API Keys for Services', 'APIKeyHeader, hashed keys, rotation and per-key limits.'] ] },
  { g: 'Security', id: 'm07', t: 'API Security', c: '#f87171', lv: 'Advanced', d: 'Hardening a FastAPI service against real attacks.', ls: [
    ['cors-csrf', 'CORS, Cookies & CSRF', 'What CORS protects, credentialed requests and cookie-based auth.'],
    ['rate-limiting', 'Rate Limiting', 'Token buckets in Redis, per-user limits and 429 with Retry-After.'],
    ['input-security', 'Injection, Mass Assignment & Uploads', 'SQL injection, over-posting, path traversal and safe file handling.'],
    ['secrets-config', 'Secrets & Security Headers', 'Settings from env, secret stores, HTTPS, headers and docs exposure.'] ] },

  { g: 'Real-time', id: 'm08', t: 'Beyond Request/Response', c: '#38bdf8', lv: 'Intermediate', d: 'Work after the response, live connections, streams and files.', ls: [
    ['background-tasks', 'Background Tasks & Job Queues', 'BackgroundTasks for small jobs, a queue (Celery/ARQ) for real ones.'],
    ['websockets', 'WebSockets', 'Accept, receive, broadcast, disconnects and auth on sockets.'],
    ['streaming-sse', 'Streaming & Server-Sent Events', 'StreamingResponse, SSE for live updates and token streaming.'],
    ['file-uploads', 'File Uploads & Downloads', 'UploadFile, size limits, object storage and FileResponse.'] ] },

  { g: 'Quality', id: 'm09', t: 'Testing', c: '#4ade80', lv: 'Intermediate', d: 'Fast, reliable tests for every layer of a FastAPI app.', ls: [
    ['testclient-pytest', 'pytest & TestClient', 'Arrange-act-assert, fixtures and testing status codes and bodies.'],
    ['dependency-overrides', 'Dependency Overrides', 'Replacing auth, clocks and external clients in tests.'],
    ['test-database', 'Testing with a Real Database', 'Transactions rolled back per test, factories and Testcontainers.'],
    ['async-tests', 'Async Tests & Mocking HTTP', 'httpx.AsyncClient, ASGITransport, respx and testing WebSockets.'] ] },
  { g: 'Quality', id: 'm10', t: 'Performance', c: '#fb923c', lv: 'Advanced', d: 'Making FastAPI fast, and keeping it fast under load.', ls: [
    ['async-pitfalls', 'Async Pitfalls', 'Blocking the event loop, def vs async def, threadpools and to_thread.'],
    ['caching', 'Caching', 'HTTP caching, ETags, Redis cache-aside and invalidation.'],
    ['pagination-performance', 'Pagination & Query Performance', 'Offset vs keyset, indexes, counts and response size.'],
    ['profiling-load', 'Profiling & Load Testing', 'Finding the slow part with py-spy and testing with Locust.'] ] },

  { g: 'Production', id: 'm11', t: 'Deployment & Operations', c: '#c084fc', lv: 'Advanced', d: 'Running FastAPI in production and knowing when it is unhappy.', ls: [
    ['uvicorn-workers', 'Uvicorn, Workers & Gunicorn', 'Processes, workers, concurrency and proxy headers.'],
    ['docker-fastapi', 'Dockerizing FastAPI', 'A slim, non-root image with uv, migrations and health checks.'],
    ['settings-environments', 'Settings & Environments', 'pydantic-settings, .env files and one image for every environment.'],
    ['health-observability', 'Health Checks & Observability', 'Liveness vs readiness, structured logs, metrics and OpenTelemetry traces.'],
    ['versioning-docs', 'Versioning & OpenAPI Docs', 'Versioned routers, deprecation, rich docs and client generation.'] ] },

  { g: 'Capstone', id: 'm12', t: 'Capstone Projects', c: '#94a3b8', lv: 'Capstone', d: 'End-to-end FastAPI services that combine everything.', ls: [
    ['capstone-tasks-api', 'Tasks API with Auth', 'Users, JWT, owned resources, filtering, tests and Docker.'],
    ['capstone-orders-api', 'E-commerce Orders API', 'Products, carts, stock reservations, idempotent checkout and webhooks.'],
    ['capstone-chat', 'Real-time Chat with WebSockets', 'Rooms, presence, Redis pub/sub fan-out and message history.'],
    ['capstone-rag-api', 'AI / RAG Endpoint with Streaming', 'Ingest, embed, retrieve and stream an LLM answer with citations.'],
    ['capstone-production-review', 'Production Readiness Review', 'A checklist walk-through: security, data, performance and operations.'] ] },
];

export const LESSONS = [];
MODULES.forEach((m, mi) => m.ls.forEach(([id, t, sub], li) => LESSONS.push({ id, t, sub, m, mi, li })));
export const byId = Object.fromEntries(LESSONS.map(l => [l.id, l]));
export const files = m => m.f || [m.id];
