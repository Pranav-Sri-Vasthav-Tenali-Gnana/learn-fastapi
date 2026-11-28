// Module 11 · Deployment & Operations (detailed)
export default {
'uvicorn-workers': {
  min: 15,
  learn: ['Explain processes, workers, threads and the event loop in a FastAPI deployment', 'Choose worker counts for CPU and memory', 'Run Uvicorn workers directly or under Gunicorn', 'Scale with one process per container in orchestrators', 'Configure proxy headers, timeouts and keep-alive', 'Avoid per-worker state surprises'],
  met: ['CPU cores used', 'Throughput', 'Memory', 'Restarts on crash'],
  nodes: {
    lb: { k: 'user', x: 100, y: 200, n: 3, l: 'Load balancer', sub: 'HTTPS' },
    master: { x: 380, y: 200, l: 'Process manager', i: 'gear', sub: 'uvicorn --workers / gunicorn', w: 230 },
    w1: { x: 700, y: 70, l: 'Worker 1', i: 'server', sub: 'event loop + threadpool', w: 220 },
    w2: { x: 700, y: 190, l: 'Worker 2', i: 'server', sub: 'event loop + threadpool', w: 220 },
    w3: { x: 700, y: 310, l: 'Worker 3', i: 'server', sub: 'event loop + threadpool', w: 220 },
    note: { k: 'text', x: 400, y: 440, w: 640, l: 'PROCESS', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'One process', h: 'One process on an 8-core machine',
      p: ['Ravi deploys with `uvicorn main:app --host 0.0.0.0`. The server has 8 cores. Under load, one core sits at 100% and the other seven are idle: one Uvicorn process runs one event loop on one core, and the GIL lets only one thread execute Python bytecode at a time.', 'Async gives concurrency within a process. Using multiple cores needs multiple processes.'],
      c: ['key', 'One Python process ≈ one core for Python code. Use more processes to use more cores.'],
      show: ['lb', 'w1', 'note'], o: { w1: { s: 'bad', sub: '1 core at 100%' }, note: { t: 'htop: 1 core 100%, 7 cores idle · 900 req/s max' } }, f: [['lb', 'w1', 'acc2', 'all traffic']], m: ['!1 of 8', '!900', '180 MB', '!no'] },
    { tag: 'CONCEPT', n: 'Layers', h: 'Processes, threads, event loop',
      p: ['A deployment has layers: **machines/containers** → **worker processes** (each a full copy of your app, with its own memory, lifespan, connection pools and caches) → inside each, one **event loop** for async endpoints plus a **threadpool** for sync work. Requests are distributed across workers by the OS (shared listening socket) or by a load balancer.', 'Because workers are separate processes, nothing in memory is shared between them: in-memory caches, rate limits, WebSocket registries and background task queues are per worker.'],
      c: ['warn', 'Each worker is a separate copy of the app. Shared state belongs in Redis or the database.'],
      add: ['master', 'w2', 'w3'], o: { note: { t: 'machine → N worker processes → each: event loop + threadpool + own pools/caches' } }, f: [['lb', 'master', 'acc2', ''], ['master', 'w1', 'good', ''], ['master', 'w2', 'good', ''], ['master', 'w3', 'good', '']] },
    { tag: 'SOLUTION', n: '--workers', h: 'Uvicorn with multiple workers',
      p: ['`uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4` (or `fastapi run --workers 4`) starts a supervisor that spawns 4 worker processes and restarts any that die. A common starting point is one worker per CPU core for I/O-bound async apps, then adjust with load tests; memory is often the real limit (each worker loads your models, caches and libraries).', 'Gunicorn with Uvicorn workers (`gunicorn main:app -k uvicorn.workers.UvicornWorker -w 4`) is the traditional alternative, adding features such as `--max-requests` to recycle workers that leak memory; recent Uvicorn versions cover most needs on their own.'],
      c: ['tip', 'Start with workers ≈ cores, then let load tests and memory decide.'],
      o: { w1: { s: 'good', sub: 'core 1' }, w2: { s: 'good', sub: 'core 2' }, w3: { s: 'good', sub: 'core 3' }, master: { s: 'good', sub: 'restarts crashed workers' }, note: { t: 'uvicorn main:app --workers 4 → 3,400 req/s · RAM 4 × 180 MB' } }, d: ['+ All cores used', '+ Crashed workers restarted'], m: ['+4 of 8', '+3,400', '720 MB', '+yes'] },
    { tag: 'CONCEPT', n: 'Containers', h: 'In Kubernetes: one process per container',
      p: ['With an orchestrator (Kubernetes, ECS, Cloud Run), the usual advice is **one Uvicorn process per container** and scale by running more replicas. The orchestrator already restarts failed containers, balances traffic, and scales on CPU or requests; multiple workers inside one container hide that information and make memory limits harder to set.', 'On a single VM or a simple Docker host without an orchestrator, `--workers N` (or Gunicorn) is the right way to use all cores.'],
      c: ['key', 'Orchestrator → 1 process per container, scale replicas. Plain VM → multiple workers per server.'],
      o: { note: { t: 'Kubernetes: 8 pods × 1 worker (CPU 1, RAM 256 Mi) · VM: 1 server × 8 workers' } } },
    { tag: 'SOLUTION', n: 'Proxy headers', h: 'Behind a proxy: forwarded headers',
      p: ['Behind a load balancer, the TCP peer is the proxy, and the original scheme is often HTTPS while Uvicorn sees HTTP. Start Uvicorn with `--proxy-headers --forwarded-allow-ips=<proxy CIDR>` so `request.client.host`, `request.url.scheme` and `url_for(...)` reflect the original request (`X-Forwarded-For`, `X-Forwarded-Proto`). If the app is served under a path prefix (`/api`), set `root_path` so docs and URLs are correct.', 'Only trust forwarded headers from your own proxy network; otherwise clients can spoof their IP and defeat rate limits and audit logs.'],
      c: ['warn', 'Wrong proxy settings break redirects to HTTPS, Location headers, rate limiting by IP and audit logs.'],
      add: [], o: { note: { t: 'uvicorn main:app --proxy-headers --forwarded-allow-ips=10.0.0.0/8 --root-path /api' } } },
    { tag: 'SOLUTION', n: 'Timeouts', h: 'Timeouts and keep-alive',
      p: ['Align timeouts from the outside in: the load balancer’s idle timeout should be **longer** than Uvicorn’s `--timeout-keep-alive` (default 5 s), or the LB may reuse a connection Uvicorn just closed, producing sporadic 502s. Set `--timeout-graceful-shutdown` so deploys drain in-flight requests, and keep request handling bounded with your own timeouts on outbound calls.', '`--limit-concurrency` makes Uvicorn return 503 when too many connections are open, protecting the process from overload instead of letting latency explode.'],
      c: ['tip', 'LB idle timeout > Uvicorn keep-alive timeout, to avoid random 502s.'],
      o: { note: { t: 'ALB idle 60 s · uvicorn --timeout-keep-alive 75 --timeout-graceful-shutdown 25 --limit-concurrency 1000' } } },
    { tag: 'TRADE-OFF', n: 'How many', h: 'Trade-off: more workers is not always better',
      p: ['More workers use more cores and more memory, and multiply connection pools (workers × pool size against database `max_connections`), lifespan work (loading models N times) and per-worker caches with low hit rates. Past the number of cores, extra workers just compete.', 'For heavy ML models, consider fewer workers with more async concurrency, a separate inference service, or preloading the app before forking (`gunicorn --preload`) to share read-only memory, aware that some libraries do not like forking.'],
      c: ['key', 'Workers × pool size must fit the database; workers × model size must fit RAM.'],
      o: { note: { t: '16 workers × pool 10 = 160 DB connections · 16 × 400 MB model = 6.4 GB RAM' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: workers and processes',
      table: [['Concept', 'Rule'], ['GIL', 'One process ≈ one core of Python'], ['Workers', 'Separate processes, no shared memory'], ['`--workers N`', 'Start ≈ cores; tune with load tests'], ['Orchestrators', '1 process per container, scale replicas'], ['Proxy', '`--proxy-headers --forwarded-allow-ips`, `root_path`'], ['Timeouts', 'LB idle > keep-alive; graceful shutdown'], ['Limits', 'Pools and memory multiply by workers']],
      c: ['tip', 'Next: packaging the app in a Docker image.'],
      o: { note: { t: 'Processes for cores, async for concurrency, shared state outside.' } }, m: ['4 of 8', '3,400', '720 MB', 'yes'] },
  ],
  code: { title: 'BASH', src: `# Development
fastapi dev app/main.py

# Single VM: one supervisor, several workers
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4 \\
  --proxy-headers --forwarded-allow-ips=10.0.0.0/8 \\
  --timeout-keep-alive 75 --timeout-graceful-shutdown 25 --limit-concurrency 1000

# Same with the FastAPI CLI
fastapi run app/main.py --workers 4 --proxy-headers

# Gunicorn managing Uvicorn workers (recycle workers every ~10k requests)
gunicorn app.main:app -k uvicorn.workers.UvicornWorker -w 4 -b 0.0.0.0:8000 \\
  --max-requests 10000 --max-requests-jitter 1000 --graceful-timeout 25 --keep-alive 75

# Kubernetes: one process per container, scale with replicas
#   containers:
#   - name: api
#     image: ghcr.io/acme/shop-api:1.8.0
#     command: ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000",
#               "--proxy-headers", "--forwarded-allow-ips=*"]   # only if the pod network is private
#     resources: {requests: {cpu: "500m", memory: "256Mi"}, limits: {memory: "512Mi"}}

# Check: are all cores used?
python - <<'EOF'
import os; print("cores:", os.cpu_count())
EOF` },
  quiz: [
    ['Why does one Uvicorn process use only one core for Python code?', ['Uvicorn is single-threaded by design only', 'The GIL lets one thread run Python bytecode at a time per process', 'Linux limits it'], 1, 'Use multiple processes for multiple cores.'],
    ['In Kubernetes, what is the usual recommendation?', ['Many workers per container', 'One Uvicorn process per container; scale replicas', 'Gunicorn with 64 workers'], 1, 'Let the orchestrator handle restarts and scaling.'],
    ['Why can more workers exhaust the database?', ['Workers send bigger queries', 'Each worker has its own connection pool', 'Workers disable pooling'], 1, 'Total connections = workers × (pool_size + overflow).'],
  ],
},

'docker-fastapi': {
  min: 16,
  learn: ['Write a production Dockerfile for FastAPI with uv', 'Order layers for fast rebuilds', 'Run as a non-root user with exec-form CMD', 'Run database migrations as a separate step', 'Add a container health check', 'Compose the app with Postgres and Redis for local development'],
  met: ['Image size', 'Rebuild after code change', 'Runs as root', 'Signals handled'],
  nodes: {
    src: { k: 'doc', x: 140, y: 100, l: 'Repo', i: 'code', sub: 'pyproject.toml + uv.lock + app/', w: 230 },
    build: { x: 460, y: 100, l: 'Build stage', i: 'gear', sub: 'uv sync --frozen', w: 200 },
    run: { x: 780, y: 100, l: 'Runtime stage', i: 'layers', sub: 'python:3.12-slim + .venv', w: 240 },
    migrate: { x: 460, y: 280, l: 'migrate job', i: 'db', sub: 'alembic upgrade head', w: 200 },
    api: { x: 780, y: 280, l: 'api container', i: 'server', sub: 'uid 10001, healthcheck', w: 220 },
    pg: { k: 'db', x: 780, y: 420, l: 'Postgres', i: 'db', sub: 'compose service', w: 170 },
    note: { k: 'text', x: 330, y: 430, w: 440, l: 'IMAGE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Naive image', h: 'A 1.3 GB image that rebuilds everything',
      p: ['Mei’s first Dockerfile: `FROM python:3.12`, `COPY . .`, `RUN pip install -r requirements.txt`, `CMD uvicorn main:app`. The image is 1.3 GB, every code change reinstalls all dependencies (3 minutes), it runs as root, includes `.git` and the local `.env`, and `docker stop` takes 10 seconds because shell-form CMD makes `/bin/sh` PID 1, which does not forward SIGTERM to Uvicorn.', 'Each of those is a small, well-known fix.'],
      c: ['key', 'A good image is small, rebuilds fast, runs as non-root, and shuts down cleanly.'],
      show: ['src', 'run', 'note'], o: { run: { s: 'bad', sub: 'python:3.12 · root · 1.3 GB' }, note: { t: '1.3 GB · rebuild 3 min · root · .env inside · stop 10 s (SIGKILL)' } }, f: [['src', 'run', 'bad', 'COPY . .']], m: ['!1.3 GB', '!3 min', '!yes', '!no'] },
    { tag: 'SOLUTION', n: 'uv + lock', h: 'Reproducible installs with uv and a lock file',
      p: ['Use a lock file so every build installs exactly the same versions. **uv** (fast Python package manager) reads `pyproject.toml` and `uv.lock`: `uv sync --frozen --no-dev` installs locked production dependencies into `.venv` in seconds. pip with a fully pinned, hashed `requirements.txt` (`pip-compile --generate-hashes`) is the classic alternative.', 'Copy the lock files **before** the code and install dependencies in their own layer. Code changes then reuse the cached dependency layer: rebuilds drop from 3 minutes to a few seconds.'],
      c: ['tip', 'Copy lock files first, install, then copy code: dependency layers stay cached.'],
      add: ['build'], o: { build: { s: 'good', sub: 'deps layer cached' }, note: { t: 'COPY pyproject.toml uv.lock ./ → RUN uv sync --frozen --no-dev --no-install-project → COPY app/ app/' } }, f: [['src', 'build', 'good', 'lock first']], m: ['1.3 GB', '+6 s', 'yes', 'no'] },
    { tag: 'SOLUTION', n: 'Multi-stage', h: 'Multi-stage: build tools stay behind',
      p: ['The build stage may need compilers for some wheels. The runtime stage starts from `python:3.12-slim`, copies only the finished `.venv` and the app code, and installs only runtime system libraries (for example `libpq5` if using psycopg without the binary wheel). Add a `.dockerignore` excluding `.git`, `.venv`, `__pycache__`, tests data and `.env`.', 'Result: ~180 MB instead of 1.3 GB, fewer packages and fewer CVEs.'],
      c: ['warn', 'Without .dockerignore, COPY sends .env and .git into the image.'],
      add: ['run'], o: { run: { s: 'good', sub: 'slim + .venv · 180 MB' }, note: { t: 'FROM python:3.12-slim AS runtime · COPY --from=build /app/.venv /app/.venv · .dockerignore: .env .git' } }, f: [['src', 'build', 'good', ''], ['build', 'run', 'good', 'copy .venv']], d: ['+ 1.3 GB → 180 MB', '+ No compilers or secrets in the image'], m: ['+180 MB', '6 s', 'yes', 'no'] },
    { tag: 'SOLUTION', n: 'Non-root + exec', h: 'Non-root user and exec-form CMD',
      p: ['Create a system user and switch to it: `RUN useradd --system --uid 10001 app` and `USER 10001`. A compromise of the app then does not get root inside the container. Use **exec form**: `CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]`, so Uvicorn is PID 1, receives SIGTERM directly, drains requests and runs lifespan shutdown.', 'Set `PYTHONDONTWRITEBYTECODE=1`, `PYTHONUNBUFFERED=1` (logs appear immediately) and put `.venv/bin` on `PATH`.'],
      c: ['key', 'Exec-form CMD → Uvicorn is PID 1 → graceful shutdown works. USER 10001 → no root.'],
      add: ['api'], o: { api: { s: 'good' }, note: { t: 'USER 10001 · CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0"] · docker stop → 0.4 s, clean' } }, m: ['180 MB', '6 s', '+no', '+yes'] },
    { tag: 'SOLUTION', n: 'Migrations', h: 'Migrations as a separate step',
      p: ['Do not run `alembic upgrade head` in the container’s CMD of every replica; replicas would race. Use the same image with a different command as a one-off job before rolling out the new version: `docker compose run --rm migrate`, a Kubernetes Job or Helm pre-upgrade hook, or a CI/CD step.', 'Because migrations must work with the old and new code at once (expand/contract), the order “migrate, then deploy” is safe.'],
      c: ['tip', 'Same image, different command: `alembic upgrade head` once per release, before the rollout.'],
      add: ['migrate', 'pg'], o: { migrate: { s: 'good' }, pg: { s: 'good' }, note: { t: 'release: run image with ["alembic", "upgrade", "head"] → then roll out api replicas' } }, f: [['migrate', 'pg', 'good', 'upgrade head'], ['api', 'pg', 'good', 'queries']] },
    { tag: 'SOLUTION', n: 'Healthcheck', h: 'A container health check',
      p: ['`HEALTHCHECK CMD ["python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen(’http://127.0.0.1:8000/health’, timeout=2).status == 200 else 1)"]` lets Docker and Compose know the app is actually serving, not just running. Compose can then start dependent services only when the API is healthy, and `docker ps` shows `(healthy)`.', 'Orchestrators use their own probes (Kubernetes liveness/readiness), covered in the observability lesson; the endpoint is the same.'],
      c: ['tip', 'Use Python (already in the image) for the health check instead of installing curl.'],
      o: { api: { sub: 'uid 10001 · (healthy)' }, note: { t: 'docker ps → shop-api   Up 2 minutes (healthy)' } } },
    { tag: 'CASE', n: 'Compose', h: 'Case: local development with Compose',
      p: ['`compose.yaml` runs the stack: `api` (built from the Dockerfile, with a bind mount and `fastapi dev` for hot reload in development), `db` (postgres:16 with a named volume and a `pg_isready` health check), `redis`, and a `migrate` service. `depends_on: db: condition: service_healthy` waits for Postgres to accept connections.', 'New developers run `docker compose up` and have the whole system in a minute, with the same Postgres version as production.'],
      c: ['tip', 'Use `depends_on` with `condition: service_healthy`; plain depends_on only waits for container start.'],
      o: { note: { t: 'docker compose up → db (healthy) → migrate (exited 0) → api (healthy) on :8000' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: Dockerizing FastAPI',
      table: [['Practice', 'Why'], ['Lock file + uv sync --frozen', 'Reproducible, fast installs'], ['Copy lock before code', 'Cached dependency layer'], ['Multi-stage, slim runtime', 'Small image, fewer CVEs'], ['.dockerignore', 'No .env/.git in images'], ['USER 10001', 'Not root'], ['Exec-form CMD', 'SIGTERM reaches Uvicorn'], ['Migrate job', 'Once per release, before rollout'], ['HEALTHCHECK', 'Running vs serving']],
      c: ['tip', 'Next: settings and environments.'],
      o: { note: { t: 'Small, cached, non-root, signal-aware, health-checked.' } }, m: ['180 MB', '6 s', 'no', 'yes'] },
  ],
  code: { title: 'DOCKERFILE + COMPOSE', src: `# syntax=docker/dockerfile:1
# ---- build stage ---------------------------------------------------------------
FROM python:3.12-slim-bookworm AS build
COPY --from=ghcr.io/astral-sh/uv:0.5 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv \\
    uv sync --frozen --no-dev --no-install-project
COPY app/ ./app/
COPY alembic.ini ./
COPY migrations/ ./migrations/

# ---- runtime stage -------------------------------------------------------------
FROM python:3.12-slim-bookworm AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PATH="/app/.venv/bin:$PATH"
WORKDIR /app
RUN useradd --system --uid 10001 app
COPY --from=build /app /app
USER 10001
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \\
  CMD ["python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2).status == 200 else 1)"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]

# ---- .dockerignore -------------------------------------------------------------
# .git
# .venv
# __pycache__/
# .env
# tests/data/

# ---- compose.yaml --------------------------------------------------------------
# services:
#   db:
#     image: postgres:16
#     environment: {POSTGRES_USER: app, POSTGRES_PASSWORD: dev, POSTGRES_DB: shop}
#     volumes: [pgdata:/var/lib/postgresql/data]
#     healthcheck: {test: ["CMD-SHELL", "pg_isready -U app -d shop"], interval: 3s, retries: 20}
#   redis:
#     image: redis:7
#   migrate:
#     build: .
#     command: ["alembic", "upgrade", "head"]
#     environment: {DATABASE_URL: "postgresql+psycopg://app:dev@db/shop"}
#     depends_on: {db: {condition: service_healthy}}
#   api:
#     build: .
#     command: ["fastapi", "dev", "app/main.py", "--host", "0.0.0.0"]   # hot reload in dev only
#     environment: {DATABASE_URL: "postgresql+psycopg://app:dev@db/shop", REDIS_URL: "redis://redis:6379/0"}
#     ports: ["8000:8000"]
#     volumes: ["./app:/app/app"]
#     depends_on:
#       db: {condition: service_healthy}
#       migrate: {condition: service_completed_successfully}
# volumes:
#   pgdata: {}

# docker build -t shop-api:dev . && docker compose up` },
  quiz: [
    ['Why copy `uv.lock`/`requirements.txt` before the application code?', ['Alphabetical order', 'So dependency installation is a cached layer that code changes do not invalidate', 'Docker requires it'], 1, 'Rebuilds after code changes take seconds.'],
    ['Why use exec-form CMD `["uvicorn", ...]`?', ['Shorter to write', 'Uvicorn becomes PID 1 and receives SIGTERM for graceful shutdown', 'It runs faster'], 1, 'Shell form puts /bin/sh in front, which does not forward signals.'],
    ['Where should `alembic upgrade head` run?', ['In every replica’s CMD', 'Once per release as a separate job before rolling out', 'Manually on a laptop'], 1, 'Replicas would race to migrate.'],
  ],
},

'settings-environments': {
  min: 14,
  learn: ['Build one image that runs in every environment', 'Model configuration with pydantic-settings, prefixes and nested settings', 'Use .env files for local development only', 'Inject settings as a dependency and override them in tests', 'Switch features per environment safely', 'Validate configuration at startup'],
  met: ['Images per env', 'Config errors found at', 'Hard-coded URLs', 'Test config isolation'],
  nodes: {
    img: { k: 'doc', x: 140, y: 200, l: 'shop-api:1.8.0', i: 'layers', sub: 'one image', w: 200 },
    dev: { x: 480, y: 80, l: 'dev', i: 'code', sub: '.env file', w: 160 },
    stg: { x: 480, y: 200, l: 'staging', i: 'gear', sub: 'env vars + secrets', w: 180 },
    prod: { x: 480, y: 320, l: 'production', i: 'server', sub: 'env vars + secrets', w: 180 },
    settings: { x: 800, y: 200, l: 'Settings()', i: 'filter', sub: 'validated at startup', w: 200 },
    note: { k: 'text', x: 470, y: 440, w: 640, l: 'CONFIG', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Config in code', h: 'if ENV == "prod" scattered everywhere',
      p: ['Mei’s code has `if os.getenv("ENV") == "prod": DB = "postgres://prod-db..." else: DB = "sqlite:///dev.db"` in three modules, a staging-specific image built with a different `config.py`, and `int(os.getenv("POOL_SIZE"))` that crashes with `TypeError` on the first request when the variable is missing.', 'Configuration should come from the environment, be typed and validated once, and the same image should run everywhere.'],
      c: ['key', 'Build once, configure per environment. Code should not know which environment it runs in.'],
      show: ['img', 'dev', 'stg', 'prod', 'note'], o: { stg: { s: 'bad', sub: 'separate image' }, note: { t: 'if os.getenv("ENV") == "prod": … ×14 · int(os.getenv("POOL_SIZE")) → TypeError at request time' } }, m: ['!3', '!runtime', '!14', '!no'] },
    { tag: 'SOLUTION', n: 'Settings model', h: 'One typed Settings model',
      p: ['`class Settings(BaseSettings)` declares every setting with a type and, where safe, a default: `database_url: PostgresDsn`, `db_pool_size: int = Field(10, ge=1, le=100)`, `cors_origins: list[str] = []`, `log_level: Literal["DEBUG", "INFO", "WARNING"] = "INFO"`. `model_config = SettingsConfigDict(env_prefix="SHOP_", env_nested_delimiter="__")` reads `SHOP_DATABASE_URL`, and nested models from `SHOP_REDIS__URL`.', 'Lists and dicts can be given as JSON in env vars (`SHOP_CORS_ORIGINS=["https://app.example.com"]`).'],
      c: ['tip', 'A prefix (SHOP_) avoids collisions with other variables in the same environment.'],
      add: ['settings'], o: { settings: { s: 'good' }, note: { t: 'SHOP_DATABASE_URL · SHOP_DB_POOL_SIZE=20 · SHOP_REDIS__URL · SHOP_CORS_ORIGINS=["https://app.example.com"]' } }, f: [['dev', 'settings', 'good', ''], ['stg', 'settings', 'good', ''], ['prod', 'settings', 'good', '']], d: ['+ One typed source of configuration', '- os.getenv scattered in code'], m: ['3', 'runtime', '+0', 'no'] },
    { tag: 'SOLUTION', n: 'Validate at startup', h: 'Fail at startup, not on request #1',
      p: ['Instantiate settings during startup (lifespan or app factory). A missing `SHOP_DATABASE_URL` or `SHOP_DB_POOL_SIZE=abc` raises a `ValidationError` listing every problem, and the container exits before receiving traffic, so the deploy fails visibly and rolls back instead of serving errors.', 'Add cross-field checks with a `model_validator`: in production, `debug` must be False and `cors_origins` must not contain `*`.'],
      c: ['key', 'Invalid configuration should stop the deploy, not the first customer.'],
      o: { settings: { sub: 'raises on invalid env' }, note: { t: 'ValidationError: 2 errors for Settings · database_url Field required · db_pool_size Input should be a valid integer' } }, m: ['3', '+startup', '0', 'no'] },
    { tag: 'SOLUTION', n: 'One image', h: 'One image, many environments',
      p: ['Build `shop-api:1.8.0` once in CI. Dev, staging and production run the same image with different environment variables and secrets injected by the platform (Compose env files, Kubernetes ConfigMaps and Secrets, ECS task definitions). What you tested in staging is byte-for-byte what runs in production.', 'Local development reads a `.env` file (git-ignored); environment variables always override `.env` values, so production never depends on a file.'],
      c: ['tip', 'Promote images, not code: the artifact tested in staging is the one deployed to production.'],
      o: { stg: { s: 'good', sub: 'same image' }, prod: { s: 'good', sub: 'same image' }, dev: { s: 'good', sub: '.env (git-ignored)' }, note: { t: 'CI: build shop-api:1.8.0 → staging (env A) → production (env B)' } }, f: [['img', 'dev', 'good', ''], ['img', 'stg', 'good', ''], ['img', 'prod', 'good', '']], m: ['+1', 'startup', '0', 'no'] },
    { tag: 'SOLUTION', n: 'Dependency', h: 'Settings as a dependency',
      p: ['`@lru_cache def get_settings() -> Settings: return Settings()` and `SettingsDep = Annotated[Settings, Depends(get_settings)]`. Endpoints and dependencies ask for settings instead of importing a global; tests override `get_settings` with a `Settings(...)` built in the test, so each test controls its configuration without touching environment variables.', 'For settings used at import time (creating the app in a factory), call `get_settings()` inside the factory, not at module import.'],
      c: ['tip', 'Override get_settings in tests instead of mutating os.environ.'],
      o: { note: { t: 'app.dependency_overrides[get_settings] = lambda: Settings(database_url="postgresql://…/test", feature_x=True)' } }, m: ['1', 'startup', '0', '+yes'] },
    { tag: 'CASE', n: 'Feature flags', h: 'Case: environment differences that are features',
      p: ['Some differences are legitimate: docs enabled in dev and staging, off in production; a sandbox payment provider in staging; a new checkout flow enabled for 5% of users. Model them as explicit settings (`enable_docs: bool`, `payments_base_url: HttpUrl`, `new_checkout_percent: int = 0`) rather than `if env == "prod"` checks scattered in code.', 'For flags that change often or per user, use a feature-flag service; settings are read at startup and need a restart to change.'],
      c: ['key', 'Name the behaviour (enable_docs), not the environment (is_prod).'],
      o: { note: { t: 'enable_docs: bool · payments_base_url: HttpUrl · new_checkout_percent: int = 0' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: settings and environments',
      table: [['Practice', 'Detail'], ['Typed Settings', 'pydantic-settings, Field constraints'], ['Prefix / nesting', '`env_prefix`, `env_nested_delimiter`'], ['Validate early', 'Build Settings at startup; exit on errors'], ['One image', 'Same artifact in every environment'], ['.env', 'Local only, git-ignored; env vars win'], ['Dependency', '`lru_cache` get_settings, override in tests'], ['Behaviour flags', 'Name the feature, not the environment']],
      c: ['tip', 'Next: health checks and observability.'],
      o: { note: { t: 'Same image everywhere; differences declared, typed and validated.' } }, m: ['1', 'startup', '0', 'yes'] },
  ],
  code: { title: 'PYTHON', src: `from functools import lru_cache
from typing import Annotated, Literal

from fastapi import Depends, FastAPI
from pydantic import BaseModel, Field, HttpUrl, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class RedisSettings(BaseModel):
    url: str = "redis://localhost:6379/0"
    socket_timeout: float = 0.05

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="SHOP_", env_nested_delimiter="__",
                                      env_file=".env", extra="ignore")
    environment: Literal["dev", "staging", "prod"] = "dev"
    database_url: SecretStr
    db_pool_size: int = Field(10, ge=1, le=100)
    redis: RedisSettings = RedisSettings()
    cors_origins: list[str] = []
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    enable_docs: bool = True
    payments_base_url: HttpUrl = HttpUrl("https://sandbox.payments.example")
    new_checkout_percent: int = Field(0, ge=0, le=100)
    debug: bool = False

    @model_validator(mode="after")
    def production_rules(self) -> "Settings":
        if self.environment == "prod":
            if self.debug:
                raise ValueError("debug must be off in prod")
            if "*" in self.cors_origins:
                raise ValueError("wildcard CORS origin not allowed in prod")
        return self

@lru_cache
def get_settings() -> Settings:
    return Settings()

SettingsDep = Annotated[Settings, Depends(get_settings)]

def create_app() -> FastAPI:
    s = get_settings()                       # validated here, at startup
    app = FastAPI(docs_url="/docs" if s.enable_docs else None,
                  redoc_url=None, openapi_url="/openapi.json" if s.enable_docs else None)

    @app.get("/config/public")
    def public_config(settings: SettingsDep) -> dict:
        return {"environment": settings.environment,
                "new_checkout_percent": settings.new_checkout_percent}
    return app

app = create_app()

# .env (local only, git-ignored)
#   SHOP_DATABASE_URL=postgresql+psycopg://app:dev@localhost/shop
#   SHOP_REDIS__URL=redis://localhost:6379/1
#   SHOP_CORS_ORIGINS=["http://localhost:5173"]
# Production (injected by the platform):
#   SHOP_ENVIRONMENT=prod  SHOP_ENABLE_DOCS=false  SHOP_DATABASE_URL=<from secret manager>
# Tests:
#   app.dependency_overrides[get_settings] = lambda: Settings(database_url="postgresql://t/t", new_checkout_percent=100)` },
  quiz: [
    ['What is the main benefit of one image for every environment?', ['Smaller registry bills', 'What was tested in staging is exactly what runs in production', 'Faster builds only'], 1, 'Only configuration differs.'],
    ['A required setting is missing. When should the app fail?', ['On the first request that needs it', 'At startup, before taking traffic', 'Never; use a default'], 1, 'Deploys then fail visibly and roll back.'],
    ['Better than `if environment == "prod": disable docs`?', ['A setting named enable_docs', 'A comment', 'Two codebases'], 0, 'Name the behaviour, not the environment.'],
  ],
},

'health-observability': {
  min: 16,
  learn: ['Separate liveness and readiness checks', 'Write structured JSON logs with request ids', 'Expose RED metrics (rate, errors, duration) with Prometheus', 'Trace requests across services with OpenTelemetry', 'Alert on symptoms users feel (SLOs), not on every cause', 'Debug an incident with logs, metrics and traces together'],
  met: ['Time to detect', 'Time to diagnose', 'Restarts caused by checks', 'Alert noise'],
  nodes: {
    lb: { k: 'user', x: 100, y: 110, n: 3, l: 'Kubernetes / LB', sub: 'probes' },
    api: { x: 400, y: 110, l: 'FastAPI pod', i: 'bolt', sub: '/livez /readyz /metrics', w: 230 },
    db: { k: 'db', x: 740, y: 110, l: 'Postgres', i: 'db', sub: 'slow today', w: 170 },
    logs: { k: 'doc', x: 140, y: 300, l: 'Logs', i: 'doc', sub: 'JSON + request_id', w: 170 },
    metrics: { x: 400, y: 300, l: 'Prometheus', i: 'chart', sub: 'RED metrics', w: 180 },
    traces: { x: 660, y: 300, l: 'Traces', i: 'route', sub: 'OpenTelemetry', w: 170 },
    note: { k: 'text', x: 450, y: 450, w: 640, l: 'INCIDENT', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Blind', h: 'Users notice before the team does',
      p: ['At 14:10 checkout starts failing for some users. The team learns about it from a tweet at 14:40. The logs are unstructured text in five pods, there are no metrics beyond CPU, and the health check `/health` returns 200 even while every database query times out. Worse, a previous health check that queried the database caused Kubernetes to restart **all** pods during a database blip, turning a slowdown into an outage.', 'Health checks and observability exist so you see problems first and understand them fast.'],
      c: ['key', 'You cannot fix what you cannot see. Detect from metrics, diagnose with logs and traces.'],
      show: ['lb', 'api', 'db', 'note'], o: { db: { s: 'bad' }, api: { s: 'hot', sub: '/health always 200' }, note: { t: '14:10 failures start · 14:40 found via social media · 15:30 cause found' } }, f: [['lb', 'api', 'acc2', 'GET /health'], ['api', 'db', 'bad', 'timeouts']], m: ['!30 min', '!50 min', '!all pods', '?'] },
    { tag: 'CONCEPT', n: 'Liveness vs readiness', h: 'Two different questions',
      p: ['**Liveness** asks “is this process stuck beyond repair?”: if it fails, the orchestrator restarts the container. It should check only the process itself (the event loop responds), never dependencies. **Readiness** asks “should this instance receive traffic right now?”: it can check the database and critical dependencies, and failing it removes the pod from the load balancer **without** restarting it.', 'A database outage then makes pods unready (traffic stops, clients get fast 503s from the LB) instead of triggering a restart storm that makes recovery slower.'],
      c: ['warn', 'Never check dependencies in liveness. A DB blip must not restart every pod.'],
      o: { api: { sub: '/livez: process · /readyz: DB + Redis' }, note: { t: '/livez → 200 if the event loop responds · /readyz → 503 if SELECT 1 fails' } } },
    { tag: 'SOLUTION', n: 'Endpoints', h: 'Implement /livez and /readyz',
      p: ['`/livez` returns `{"status": "ok"}` immediately. `/readyz` runs `SELECT 1` with a short timeout (1 s) and pings Redis, returning 503 with details of what failed. During shutdown, flip readiness to failing first so the LB drains the pod before Uvicorn stops. Keep both fast and unauthenticated, excluded from access logs and rate limits, and do not expose internal details publicly.', 'Configure probes with sensible thresholds (`failureThreshold: 3`, `periodSeconds: 5`) and a `startupProbe` for slow-starting apps.'],
      c: ['tip', 'Readiness checks have short timeouts; a slow check is a failing check.'],
      o: { api: { s: 'good', sub: '/livez ok · /readyz 503' }, lb: { s: 'good', sub: 'stops routing, no restarts' }, note: { t: 'DB slow → /readyz 503 on all pods → LB returns fast 503 · /livez still 200 → no restarts' } }, d: ['+ No restart storms', '+ Traffic drained from unhealthy pods'], m: ['30 min', '50 min', '+0', '?'] },
    { tag: 'SOLUTION', n: 'Structured logs', h: 'Structured JSON logs with context',
      p: ['Log JSON lines, one event per line: `{"ts": "...", "level": "info", "msg": "request", "request_id": "7f3c…", "method": "POST", "path": "/checkout", "status": 502, "duration_ms": 3012, "user_id": 42}`. Use structlog or `python-json-logger`, a ContextVar for the request id, and an access-log middleware that records route templates (`/orders/{id}`), not raw paths, so you can aggregate.', 'Ship logs from stdout to a central store (Loki, Elasticsearch, CloudWatch). Now “show me all 5xx for /checkout in the last 30 minutes” is one query.'],
      c: ['key', 'Logs are data: JSON fields, request ids, route templates. Query them, do not grep them.'],
      add: ['logs'], o: { logs: { s: 'good' }, note: { t: '{"level":"error","request_id":"7f3c…","route":"/checkout","status":502,"duration_ms":3012,"error":"payments timeout"}' } }, f: [['api', 'logs', 'good', 'stdout JSON']], m: ['30 min', '+15 min', '0', '?'] },
    { tag: 'SOLUTION', n: 'RED metrics', h: 'RED metrics with Prometheus',
      p: ['For every route, export **R**ate (requests/s), **E**rrors (5xx/s) and **D**uration (latency histogram) labelled by route template, method and status class. `prometheus-fastapi-instrumentator` or the OpenTelemetry instrumentation exposes `/metrics`; add business metrics (`checkouts_total`, `payments_failed_total`) and pool metrics (DB connections in use).', 'Dashboards show p95 latency and error rate per route; alerts fire on them. Keep label cardinality low: never label by user id or raw URL.'],
      c: ['warn', 'High-cardinality labels (user ids, raw paths) explode metric storage. Use route templates.'],
      add: ['metrics'], o: { metrics: { s: 'good' }, note: { t: 'http_request_duration_seconds_bucket{route="/checkout",method="POST",status="5xx"} · checkouts_total' } }, f: [['api', 'metrics', 'good', '/metrics']], m: ['+2 min', '15 min', '0', '?'] },
    { tag: 'SOLUTION', n: 'Tracing', h: 'Distributed tracing with OpenTelemetry',
      p: ['A **trace** follows one request across services: the FastAPI handler span contains child spans for the SQL queries, the Redis call and the HTTP call to the payment provider, each with timing. `opentelemetry-instrumentation-fastapi`, `-sqlalchemy`, `-httpx` and `-redis` add spans automatically; trace context propagates in the `traceparent` header to downstream services.', 'Put the trace id in your logs, and jump from a slow request in a dashboard to its trace, and from the trace to its logs.'],
      c: ['tip', 'Correlate everything: request id / trace id in logs, exemplars from metrics to traces.'],
      add: ['traces'], o: { traces: { s: 'good' }, note: { t: 'POST /checkout 3.0 s ├─ SELECT cart 4 ms ├─ UPDATE stock 6 ms └─ POST payments.example 2.98 s (timeout)' } }, f: [['api', 'traces', 'good', 'spans']], m: ['2 min', '+3 min', '0', '?'] },
    { tag: 'SOLUTION', n: 'SLO alerts', h: 'Alert on what users feel',
      p: ['Define **SLOs**: “99.5% of checkout requests succeed and 95% complete under 800 ms over 30 days”. Alert when the error budget is burning fast (e.g. error rate 10× normal for 5 minutes), not on every CPU spike or single failed request. Each alert links to a runbook: what to check, how to mitigate.', 'Symptom-based alerts page people for real problems only, which keeps them trusted.'],
      c: ['key', 'Page on user-facing symptoms (errors, latency against SLOs); keep cause metrics for dashboards.'],
      o: { note: { t: 'ALERT CheckoutErrorBudgetBurn: 5xx rate 4.2% (SLO 0.5%) for 5m → runbook: payments provider' } }, m: ['2 min', '3 min', '0', '+low'] },
    { tag: 'CASE', n: 'The incident, replayed', h: 'Case: the same incident with observability',
      p: ['14:10 failures start. 14:12 the burn-rate alert pages on-call with the dashboard link: `/checkout` 5xx at 4%, p95 at 3 s; other routes normal. The trace of a failing request shows the payment provider call timing out at 3 s. Logs filtered by `route=/checkout status=502` show `payments timeout`, starting 14:09, all regions. The provider’s status page confirms an incident.', 'Mitigation by 14:20: enable the queued-payment fallback flag and show “payment processing” to users. Detection 2 minutes, diagnosis 8, versus 30 and 50 before.'],
      c: ['tip', 'Practice: run game days where you break a dependency in staging and follow the runbook.'],
      o: { db: { s: '' }, note: { t: '14:12 paged · 14:15 trace → payments timeout · 14:20 fallback enabled · users unaffected after' } }, m: ['2 min', '8 min', '0', 'low'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: health and observability',
      table: [['Tool', 'Purpose'], ['`/livez`', 'Process alive; no dependency checks'], ['`/readyz`', 'Can serve traffic; checks DB/Redis quickly'], ['JSON logs', 'request_id, route, status, duration'], ['RED metrics', 'Rate, errors, duration per route'], ['OpenTelemetry', 'Traces across DB, cache, HTTP, services'], ['SLO alerts', 'Page on user-facing symptoms'], ['Runbooks', 'Every alert says what to do']],
      c: ['tip', 'Next: API versioning and documentation.'],
      o: { note: { t: 'See it first, understand it fast, restart only what is truly broken.' } }, m: ['2 min', '8 min', '0', 'low'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" prometheus-fastapi-instrumentator structlog sqlalchemy \\
#   opentelemetry-distro opentelemetry-instrumentation-fastapi opentelemetry-exporter-otlp
import asyncio
import time
import uuid
from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI, Request, Response
from prometheus_client import Counter
from prometheus_fastapi_instrumentator import Instrumentator
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

structlog.configure(processors=[structlog.contextvars.merge_contextvars,
                                structlog.processors.add_log_level,
                                structlog.processors.TimeStamper(fmt="iso"),
                                structlog.processors.JSONRenderer()])
log = structlog.get_logger()
engine = create_async_engine("sqlite+aiosqlite:///./obs.db")
CHECKOUTS = Counter("checkouts_total", "Checkouts by result", ["result"])
STATE = {"shutting_down": False}

@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    STATE["shutting_down"] = True          # readiness fails first → LB drains
    await engine.dispose()

app = FastAPI(lifespan=lifespan)
Instrumentator(excluded_handlers=["/livez", "/readyz", "/metrics"]).instrument(app).expose(app)
# Tracing: run with  opentelemetry-instrument uvicorn main:app   (auto-instruments FastAPI, SQLAlchemy, httpx)

@app.middleware("http")
async def access_log(request: Request, call_next):
    rid = request.headers.get("x-request-id") or uuid.uuid4().hex
    structlog.contextvars.bind_contextvars(request_id=rid)
    start, status = time.perf_counter(), 500
    try:
        response = await call_next(request)
        status = response.status_code
    finally:
        route = request.scope.get("route")
        if request.url.path not in ("/livez", "/readyz", "/metrics"):
            log.info("request", method=request.method,
                     route=getattr(route, "path", request.url.path),
                     status=status, duration_ms=round((time.perf_counter() - start) * 1000, 1))
        structlog.contextvars.clear_contextvars()
    response.headers["X-Request-ID"] = rid
    return response

@app.get("/livez")
async def livez() -> dict:
    return {"status": "ok"}                 # process only, never dependencies

@app.get("/readyz")
async def readyz(response: Response) -> dict:
    checks = {}
    try:
        async with asyncio.timeout(1):
            async with engine.connect() as conn:
                await conn.execute(text("SELECT 1"))
        checks["db"] = "ok"
    except Exception as e:
        checks["db"] = type(e).__name__
    ready = not STATE["shutting_down"] and all(v == "ok" for v in checks.values())
    response.status_code = 200 if ready else 503
    return {"ready": ready, "checks": checks}

@app.post("/checkout")
async def checkout() -> dict:
    CHECKOUTS.labels(result="ok").inc()
    log.info("checkout completed", order_id=81)
    return {"order_id": 81}

# k8s probes:
#   livenessProbe:  {httpGet: {path: /livez, port: 8000}, periodSeconds: 10, failureThreshold: 3}
#   readinessProbe: {httpGet: {path: /readyz, port: 8000}, periodSeconds: 5, timeoutSeconds: 2}` },
  quiz: [
    ['Should a liveness probe check the database?', ['Yes, always', 'No: a DB problem would restart every pod; check the DB in readiness', 'Only in production'], 1, 'Liveness checks the process; readiness checks dependencies.'],
    ['What are RED metrics?', ['Rate, Errors, Duration per route', 'Redis, Elastic, Datadog', 'Requests, Events, Disk'], 0, 'The core service health signals.'],
    ['Why label metrics by route template (`/orders/{id}`) instead of raw path?', ['Prettier', 'Raw paths create unbounded label cardinality', 'Prometheus forbids numbers'], 1, 'Each unique label value is a new time series.'],
  ],
},

'versioning-docs': {
  min: 15,
  learn: ['Decide what counts as a breaking change', 'Version with URL prefixes using routers', 'Deprecate operations and fields with clear signals', 'Write rich OpenAPI docs: summaries, examples, error responses', 'Generate typed clients from the schema', 'Catch breaking changes automatically in CI'],
  met: ['Clients broken by releases', 'Docs accuracy', 'Hand-written client code', 'Breaking changes caught'],
  nodes: {
    mobile: { k: 'user', x: 100, y: 100, n: 2, l: 'Mobile app v3.2', sub: 'cannot update instantly' },
    web: { k: 'user', x: 100, y: 300, n: 2, l: 'Web app', sub: 'deploys daily' },
    v1: { x: 420, y: 100, l: '/v1 routers', i: 'route', sub: 'deprecated, sunset 2027-06', w: 220 },
    v2: { x: 420, y: 300, l: '/v2 routers', i: 'route', sub: 'current', w: 180 },
    svc: { x: 740, y: 200, l: 'Shared services', i: 'gear', sub: 'one business layer', w: 200 },
    schema: { k: 'doc', x: 740, y: 380, l: 'openapi.json', i: 'doc', sub: 'diffed in CI', w: 190 },
    note: { k: 'text', x: 450, y: 460, w: 640, l: 'CHANGE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Breaking release', h: 'A rename that broke 40,000 phones',
      p: ['Ravi renames `total` to `total_amount` in the order response and changes `price` from a number to a string for precision. The web app is updated the same day. The mobile app, installed on 40,000 phones and updated through app-store review, crashes on the order screen for everyone who has not updated, which is most of them for weeks.', 'Clients you do not deploy (mobile apps, partners, scripts) need a stable contract and a planned path for breaking changes.'],
      c: ['key', 'Once a client depends on a field, changing it is a breaking change, whatever your intentions.'],
      show: ['mobile', 'web', 'v2', 'note'], o: { mobile: { s: 'bad', sub: 'crashes on orders' }, note: { t: '"total": 49.99 → "total_amount": "49.99"  · app v3.2: KeyError total' } }, f: [['mobile', 'v2', 'bad', 'old contract'], ['web', 'v2', 'good', '']], m: ['!40,000', '?', '!all', '!no'] },
    { tag: 'CONCEPT', n: 'Breaking?', h: 'What is and is not breaking',
      p: ['**Non-breaking (additive)**: new endpoints, new optional request fields, new response fields (if clients ignore unknown fields), new enum values only if clients were told to handle unknowns. **Breaking**: removing or renaming fields or endpoints, changing types or formats, making optional inputs required, tightening validation, changing status codes or error shapes, changing auth requirements.', 'Most changes can be made additively: add `total_amount` alongside `total`, keep both for a while, deprecate the old one.'],
      c: ['tip', 'Prefer additive change. Add the new field, keep the old one, deprecate, then remove in a new version.'],
      o: { note: { t: 'add field ✓ · add endpoint ✓ · rename/remove ✗ · type change ✗ · new required input ✗ · stricter validation ✗' } } },
    { tag: 'SOLUTION', n: 'URL versions', h: 'Version prefixes with routers',
      p: ['When a breaking change is unavoidable, introduce a new version: `app.include_router(orders_v1.router, prefix="/v1")` and `app.include_router(orders_v2.router, prefix="/v2")`. Both routers call the **same services**; they differ only in schemas and HTTP details (`OrderOutV1` with `total: float`, `OrderOutV2` with `total_amount: Decimal` as string).', 'URL versioning is explicit, easy to route, cache and document. Header-based versioning (`Accept: application/vnd.shop.v2+json`) is cleaner in theory but harder for clients and tools; pick one and apply it consistently.'],
      c: ['key', 'Versions differ in the HTTP contract, not in business logic. Share services across versions.'],
      add: ['v1', 'svc'], o: { v1: { s: 'good', sub: 'old contract kept' }, mobile: { s: 'good', sub: 'uses /v1' }, svc: { s: 'good' }, note: { t: '/v1/orders → {"total": 49.99} · /v2/orders → {"total_amount": "49.99"} · same OrderService' } }, f: [['mobile', 'v1', 'good', '/v1'], ['web', 'v2', 'good', '/v2'], ['v1', 'svc', 'good', ''], ['v2', 'svc', 'good', '']], d: ['+ Old clients keep working', '+ One business layer'], m: ['+0', '?', 'all', 'no'] },
    { tag: 'SOLUTION', n: 'Deprecation', h: 'Deprecate loudly, remove on schedule',
      p: ['Mark old operations with `deprecated=True` (shown struck-through in `/docs`) and old fields with `Field(deprecated=True)` (Pydantic 2.7+). Send `Deprecation` and `Sunset: Wed, 30 Jun 2027 00:00:00 GMT` headers plus a `Link` to the migration guide on every v1 response. Log which clients (API keys, app versions) still call v1, and contact them.', 'When traffic is near zero and the sunset date passes, remove v1. Communicating the date early is what makes removal uneventful.'],
      c: ['tip', 'Measure who still uses the old version before removing it.'],
      o: { v1: { sub: 'Deprecation + Sunset headers' }, note: { t: 'Deprecation: true · Sunset: Wed, 30 Jun 2027 00:00:00 GMT · Link: <https://docs.example.com/v2-migration>; rel="deprecation"' } } },
    { tag: 'SOLUTION', n: 'Rich docs', h: 'Docs people can actually use',
      p: ['Generated docs are only as good as the metadata: `summary=` and docstrings for every operation, `tags` with descriptions (`openapi_tags`), field `description` and `examples`, `responses={404: {"model": ProblemDetails}, 409: {...}}` for error cases, and security schemes so `/docs` can authenticate. Set `operation_id`s (or a `generate_unique_id_function`) that read well, because client generators turn them into method names.', 'Publish the schema at a stable URL and version it with the API.'],
      c: ['key', 'Operation ids become SDK method names. Make them meaningful: `list_orders`, not `read_items_orders_get`.'],
      add: ['schema'], o: { schema: { s: 'good', sub: 'examples, errors, operation ids' }, note: { t: 'generate_unique_id_function=lambda r: f"{r.tags[0]}_{r.name}" → orders_list_orders' } }, f: [['v2', 'schema', 'good', 'generate']], m: ['0', '+accurate', 'all', 'no'] },
    { tag: 'SOLUTION', n: 'Generated clients', h: 'Generate typed clients from OpenAPI',
      p: ['Feed `/openapi.json` to a generator: `openapi-typescript` (types) or `@hey-api/openapi-ts` / `openapi-generator` (full clients) for TypeScript, `openapi-python-client` for Python. Frontend code then calls `orders.listOrders({ limit: 20 })` with types derived from your Pydantic models; a removed field becomes a compile error in the client, not a runtime crash.', 'Regenerate clients in CI whenever the schema changes, so drift is impossible.'],
      c: ['tip', 'Typed clients turn API contract changes into compile-time errors on the client side.'],
      o: { web: { sub: 'typed client from schema' }, note: { t: 'npx openapi-typescript https://api.example.com/v2/openapi.json -o src/api.d.ts' } }, m: ['0', 'accurate', '+none', 'no'] },
    { tag: 'SOLUTION', n: 'Diff in CI', h: 'Detect breaking changes before merge',
      p: ['Export the schema in CI (`python -c "import json; from app.main import app; print(json.dumps(app.openapi()))" > openapi.json`) and compare it with the main branch using a tool such as **oasdiff** (`oasdiff breaking base.json openapi.json --fail-on ERR`). The PR that renames `total` fails with “response property total removed”.', 'The author then either makes the change additive or deliberately adds it to a new version. The mobile incident cannot happen silently again.'],
      c: ['key', 'Treat the OpenAPI schema as a tested artifact. Breaking diffs fail the build.'],
      o: { schema: { sub: 'oasdiff: 1 breaking change' }, note: { t: 'error [response-property-removed] GET /v2/orders: removed the response property total' } }, m: ['0', 'accurate', 'none', '+yes'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: versioning and docs',
      table: [['Practice', 'Detail'], ['Additive first', 'New fields/endpoints, keep old ones'], ['Breaking list', 'Rename, remove, retype, require, tighten'], ['URL versions', 'Routers with /v1, /v2 prefixes, shared services'], ['Deprecation', '`deprecated=True`, Deprecation/Sunset headers, usage tracking'], ['Docs', 'Summaries, examples, error responses, operation ids'], ['Clients', 'Generate typed SDKs from openapi.json'], ['CI', 'oasdiff breaking → fail']],
      c: ['tip', 'Next module: capstone projects that combine everything.'],
      o: { note: { t: 'Change additively, version deliberately, and let CI guard the contract.' } }, m: ['0', 'accurate', 'none', 'yes'] },
  ],
  code: { title: 'PYTHON', src: `from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, FastAPI, Query, Response
from fastapi.routing import APIRoute
from pydantic import BaseModel, Field

# ---- shared business layer -------------------------------------------------------
class Order:                                     # stands in for an ORM model / service result
    def __init__(self, id: int, total: Decimal, created_at: datetime):
        self.id, self.total, self.created_at = id, total, created_at

def list_orders_service(limit: int) -> list[Order]:
    return [Order(i, Decimal("49.99"), datetime(2026, 7, i, tzinfo=timezone.utc)) for i in range(1, limit + 1)]

class ProblemDetails(BaseModel):
    type: str
    title: str
    status: int

# ---- v1 (deprecated) ---------------------------------------------------------------
class OrderOutV1(BaseModel):
    id: int
    total: float = Field(deprecated=True, description="Use v2 total_amount (string) for exact values")

v1 = APIRouter(tags=["orders-v1"], deprecated=True)

@v1.get("/orders", summary="List orders (v1, deprecated)")
def list_orders_v1(response: Response, limit: int = 20) -> list[OrderOutV1]:
    response.headers["Deprecation"] = "true"
    response.headers["Sunset"] = "Wed, 30 Jun 2027 00:00:00 GMT"
    response.headers["Link"] = '<https://docs.example.com/v2-migration>; rel="deprecation"'
    return [OrderOutV1(id=o.id, total=float(o.total)) for o in list_orders_service(limit)]

# ---- v2 (current) --------------------------------------------------------------------
class OrderOutV2(BaseModel):
    id: int
    total_amount: str = Field(description="Exact decimal amount as a string", examples=["49.99"])
    created_at: datetime

v2 = APIRouter(tags=["orders"])

@v2.get("/orders", summary="List orders", responses={401: {"model": ProblemDetails}})
def list_orders(limit: Annotated[int, Query(ge=1, le=100)] = 20) -> list[OrderOutV2]:
    """Newest first. Amounts are strings to avoid floating-point rounding in clients."""
    return [OrderOutV2(id=o.id, total_amount=f"{o.total:.2f}", created_at=o.created_at)
            for o in list_orders_service(limit)]

def operation_id(route: APIRoute) -> str:
    return f"{route.tags[0].replace('-', '_')}_{route.name}"      # → orders_list_orders

app = FastAPI(title="Shop API", version="2.3.0", generate_unique_id_function=operation_id,
              openapi_tags=[{"name": "orders", "description": "Customer orders"},
                            {"name": "orders-v1", "description": "Deprecated; sunset 2027-06-30"}])
app.include_router(v1, prefix="/v1")
app.include_router(v2, prefix="/v2")

# CI:
#   python -c "import json; from app.main import app; print(json.dumps(app.openapi()))" > openapi.json
#   oasdiff breaking base/openapi.json openapi.json --fail-on ERR
# Clients:
#   npx openapi-typescript http://localhost:8000/openapi.json -o src/api.d.ts` },
  quiz: [
    ['Which change is non-breaking?', ['Renaming a response field', 'Adding a new optional response field', 'Making an optional input required'], 1, 'Additive changes are safe if clients ignore unknown fields.'],
    ['What should differ between /v1 and /v2 routers?', ['The database', 'The HTTP contract (schemas, status codes), while services are shared', 'Everything'], 1, 'One business layer, several contracts.'],
    ['How do you stop accidental breaking changes reaching clients?', ['Code review only', 'Diff the OpenAPI schema in CI and fail on breaking changes', 'Never change the API'], 1, 'Tools like oasdiff detect them automatically.'],
  ],
},
};
