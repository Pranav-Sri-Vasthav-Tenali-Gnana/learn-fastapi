// Module 10 · Performance (detailed)
export default {
'async-pitfalls': {
  min: 15,
  learn: ['Find event-loop blocking in a real FastAPI service', 'Know which libraries block and their async alternatives', 'Offload blocking or CPU work correctly', 'Size the threadpool and avoid starving it', 'Bound concurrency to fragile upstreams with semaphores', 'Use timeouts everywhere'],
  met: ['p99 latency', 'Loop blocked (max)', 'Threadpool queue', 'Timeouts set'],
  nodes: {
    reqs: { k: 'user', x: 100, y: 110, n: 4, l: 'Traffic', sub: '300 req/s' },
    loop: { x: 400, y: 110, l: 'Event loop', i: 'route', sub: 'async def endpoints', w: 200 },
    pool: { x: 400, y: 280, l: 'Threadpool', i: 'grid', sub: '40 threads', w: 180 },
    pdf: { x: 720, y: 280, l: 'PDF render', i: 'doc', sub: 'CPU 400 ms', w: 170 },
    up: { x: 720, y: 110, l: 'Pricing API', i: 'globe', sub: 'sometimes hangs', w: 190 },
    found: { k: 'chips', x: 160, y: 300, w: 220, l: 'FOUND', c: ['requests.get', 'time.sleep', 'pandas.read_csv', 'no timeouts'] },
    note: { k: 'text', x: 470, y: 440, w: 640, l: 'TRACE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Mysterious p99', h: 'Fast on average, terrible at p99',
      p: ['Ravi’s service has a p50 of 25 ms but a p99 of 3.8 s, and the slow requests are random endpoints, even `/health`. CPU is at 30%. The pattern (unrelated endpoints slow at the same moments, CPU low) is the signature of a **blocked event loop**: something inside an `async def` is doing blocking work, and every request on that worker waits behind it.', 'Module 01 explained the rule. This lesson is about finding the violations in a real codebase and fixing them without guesswork.'],
      c: ['key', 'Random endpoints slow together + low CPU = suspect event-loop blocking.'],
      show: ['reqs', 'loop', 'up', 'note'], o: { loop: { s: 'bad', sub: 'blocked up to 1.2 s' }, note: { t: 'p50 25 ms · p99 3.8 s · /health p99 1.9 s · CPU 30%' } }, f: [['reqs', 'loop', 'acc2', ''], ['loop', 'up', 'bad', '']], m: ['!3.8 s', '!1.2 s', '0', '!0'] },
    { tag: 'SOLUTION', n: 'Detect', h: 'Detect blocking with asyncio debug mode',
      p: ['Run with `PYTHONASYNCIODEBUG=1` (or `loop.set_debug(True)` and `loop.slow_callback_duration = 0.05`): asyncio logs “Executing <Task ...> took 1.204 seconds” with the coroutine that blocked. In production, a sampling profiler such as py-spy (`py-spy dump --pid`) shows what the main thread is doing during a stall, and APM tools flag long event-loop lags.', 'Ravi’s logs name four culprits: `requests.get` to the pricing API inside an async endpoint, a leftover `time.sleep(0.5)` retry delay, `pandas.read_csv` on an uploaded file, and a PDF renderer.'],
      c: ['tip', 'asyncio debug mode tells you exactly which coroutine blocked and for how long.'],
      add: ['found'], o: { found: { bad: [0, 1, 2, 3] }, note: { t: 'Executing <Task pending name=… coro=<get_price()>> took 1.204 seconds' } }, m: ['3.8 s', '1.2 s', '0', '0'] },
    { tag: 'SOLUTION', n: 'Async libs', h: 'Swap blocking libraries for async ones',
      p: ['The best fix is a native async library: `httpx.AsyncClient` (or aiohttp) instead of `requests`, `await asyncio.sleep()` instead of `time.sleep()`, asyncpg / psycopg async / SQLAlchemy AsyncSession instead of sync drivers, `redis.asyncio`, `aiofiles` or `anyio.Path` for file I/O, `aioboto3` for AWS.', 'One shared `AsyncClient` (from lifespan) also reuses connections: the pricing call drops from 120 ms to 35 ms once TLS handshakes are no longer repeated.'],
      c: ['key', 'Inside async def, every I/O call must be awaited on an async library.'],
      o: { found: { bad: [2, 3], hl: [0, 1] }, loop: { s: 'hot', sub: 'still blocked by CPU work' }, note: { t: 'requests.get → await http.get · time.sleep → await asyncio.sleep' } }, d: ['+ HTTP and sleeps no longer block', '+ Connection reuse cuts upstream latency'], m: ['!1.1 s', '!0.4 s', '0', '0'] },
    { tag: 'SOLUTION', n: 'Offload', h: 'Offload what cannot be async',
      p: ['Some work has no async version or is CPU-bound. For blocking I/O or C-extension work that releases the GIL (many parsers, image libraries), run it in a thread: `await anyio.to_thread.run_sync(parse_csv, data)` (or `asyncio.to_thread`). For pure-Python CPU work, threads do not help much because of the GIL; use a `ProcessPoolExecutor` via `loop.run_in_executor`, or move it to a job queue.', 'Alternatively declare the whole endpoint as plain `def`; FastAPI runs it in the threadpool automatically.'],
      c: ['tip', 'Blocking I/O → thread. CPU-heavy pure Python → process pool or queue worker.'],
      add: ['pool', 'pdf'], o: { found: { bad: [], hl: [0, 1, 2, 3] }, loop: { s: 'good', sub: 'max block 8 ms' }, pool: { s: 'good' }, pdf: { s: 'good', sub: 'process pool' }, note: { t: 'await anyio.to_thread.run_sync(pd.read_csv, buf) · await loop.run_in_executor(procpool, render_pdf, order)' } }, f: [['loop', 'pool', 'good', 'to_thread'], ['loop', 'pdf', 'good', 'process pool']], m: ['+120 ms', '+8 ms', '0', '0'] },
    { tag: 'PROBLEM', n: 'Threadpool starvation', h: 'When the threadpool runs dry',
      p: ['The threadpool has **40** threads by default (AnyIO’s limiter), shared by all `def` endpoints, sync dependencies, `run_in_threadpool` calls and file responses. A slow sync endpoint calling an upstream that takes 10 s under load occupies threads; at 40 concurrent calls, every other `def` endpoint and sync dependency queues, even quick ones.', 'Symptoms look like loop blocking, but the loop is fine: work waits for a free thread.'],
      c: ['warn', 'Sync dependencies (like a sync get_db) also use the threadpool. Slow sync work can starve unrelated endpoints.'],
      o: { pool: { s: 'bad', sub: '40/40 busy, 120 queued' }, note: { t: 'threadpool: 40 busy (waiting on 10 s upstream) · /orders (def) queued 4 s' } }, m: ['!4 s', '8 ms', '!120', '0'] },
    { tag: 'SOLUTION', n: 'Size & time out', h: 'Size the pool and set timeouts',
      p: ['Raise the limit if your sync work is I/O-bound and the database can take it: in lifespan, `anyio.to_thread.current_default_thread_limiter().total_tokens = 100`. More importantly, put **timeouts on every outbound call** (`httpx.AsyncClient(timeout=httpx.Timeout(3.0, connect=1.0))`, database `statement_timeout`, Redis `socket_timeout`), so a hanging upstream cannot hold threads or coroutines for minutes.', 'A request with no timeout is a resource leak waiting for a bad day.'],
      c: ['key', 'Every network call gets a timeout. No exceptions.'],
      o: { pool: { s: 'good', sub: '100 threads, none stuck' }, found: { c: ['requests.get', 'time.sleep', 'pandas.read_csv', 'timeouts: 3 s'], hl: [0, 1, 2, 3] }, note: { t: 'httpx.Timeout(3.0, connect=1.0) · SET statement_timeout = 5000 · redis socket_timeout=0.05' } }, m: ['+150 ms', '8 ms', '+0', '+all'] },
    { tag: 'SOLUTION', n: 'Semaphores', h: 'Bound concurrency to fragile upstreams',
      p: ['Async makes it easy to send 2,000 concurrent requests to the pricing API, which then falls over. Protect it (and your quota) with `asyncio.Semaphore(20)`: `async with pricing_slots: r = await http.get(...)`. Excess callers wait briefly instead of overwhelming the upstream. Per-worker semaphores multiply by worker count; use a Redis-based limiter for a global cap.', 'Combine with retries that use exponential backoff and jitter, and a circuit breaker that fails fast when the upstream is clearly down.'],
      c: ['tip', 'Async removes the natural limit threads gave you. Add explicit concurrency limits for upstreams.'],
      o: { up: { s: 'good', sub: '≤ 20 concurrent per worker' }, note: { t: 'pricing_slots = asyncio.Semaphore(20) · async with pricing_slots: await http.get(...)' } }, f: [['loop', 'up', 'good', '≤ 20 at once']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: async pitfalls',
      table: [['Symptom / need', 'Action'], ['Random endpoints slow, CPU low', 'Look for loop blocking'], ['Find the culprit', '`PYTHONASYNCIODEBUG=1`, py-spy dump'], ['Blocking I/O in async def', 'Async library or `to_thread`'], ['CPU-heavy work', 'Process pool or job queue'], ['def endpoints queueing', 'Threadpool starvation: timeouts, size limiter'], ['Outbound calls', 'Timeouts on every one'], ['Fragile upstream', 'Semaphore + backoff + circuit breaker']],
      c: ['tip', 'Next: caching.'],
      o: { note: { t: 'Never block the loop, never wait forever, never flood an upstream.' } }, m: ['150 ms', '8 ms', '0', 'all'] },
  ],
  code: { title: 'PYTHON', src: `import asyncio
import io
import time
from concurrent.futures import ProcessPoolExecutor
from contextlib import asynccontextmanager

import anyio
import httpx
from fastapi import FastAPI, Request, UploadFile

def render_pdf(order_id: int) -> bytes:          # CPU-heavy pure Python
    total = sum(i * i for i in range(3_000_000))
    return f"PDF for {order_id}: {total}".encode()

def parse_csv(data: bytes) -> int:               # blocking parse (pandas would go here)
    return len(io.BytesIO(data).read().splitlines())

@asynccontextmanager
async def lifespan(app: FastAPI):
    asyncio.get_running_loop().slow_callback_duration = 0.05      # log blocks > 50 ms in debug mode
    anyio.to_thread.current_default_thread_limiter().total_tokens = 100
    app.state.http = httpx.AsyncClient(timeout=httpx.Timeout(3.0, connect=1.0))
    app.state.procs = ProcessPoolExecutor(max_workers=2)
    app.state.pricing_slots = asyncio.Semaphore(20)
    yield
    await app.state.http.aclose()
    app.state.procs.shutdown()

app = FastAPI(lifespan=lifespan)

@app.get("/bad")
async def bad() -> dict:
    time.sleep(1)                                # ✗ blocks every request on this worker
    return {"ok": True}

@app.get("/price/{sku}")
async def price(sku: str, request: Request) -> dict:
    async with request.app.state.pricing_slots:  # at most 20 concurrent upstream calls
        try:
            r = await request.app.state.http.get("https://httpbin.org/get", params={"sku": sku})
        except httpx.TimeoutException:
            return {"sku": sku, "price": None, "stale": True}
    return {"sku": sku, "status": r.status_code}

@app.post("/imports")
async def import_csv(file: UploadFile) -> dict:
    data = await file.read()
    rows = await anyio.to_thread.run_sync(parse_csv, data)          # blocking → thread
    return {"rows": rows}

@app.get("/orders/{order_id}/invoice.pdf")
async def invoice(order_id: int, request: Request) -> dict:
    loop = asyncio.get_running_loop()
    pdf = await loop.run_in_executor(request.app.state.procs, render_pdf, order_id)   # CPU → process
    return {"bytes": len(pdf)}

# Find blocking: PYTHONASYNCIODEBUG=1 uvicorn main:app
#   → "Executing <Task ... coro=<bad()>> took 1.002 seconds"
# Live process: py-spy dump --pid <uvicorn worker pid>` },
  quiz: [
    ['/health is slow at the same moments as unrelated endpoints, CPU is 30%. Likely cause?', ['Database too small', 'Something blocks the event loop', 'Too much RAM'], 1, 'All requests on the worker wait behind the blocking call.'],
    ['Pure-Python CPU-heavy work in an async app should go to…', ['asyncio.sleep', 'A process pool or job queue', 'A bigger threadpool'], 1, 'The GIL limits threads for pure-Python CPU work.'],
    ['Why can a slow sync endpoint make other def endpoints slow?', ['They share the event loop', 'They share a limited threadpool (40 by default)', 'Python is single-core'], 1, 'Threadpool starvation.'],
  ],
},

'caching': {
  min: 16,
  learn: ['Decide what is worth caching and where', 'Use HTTP caching headers: Cache-Control, ETag, 304', 'Implement cache-aside with Redis', 'Invalidate caches on writes and choose TTLs', 'Prevent cache stampedes', 'Avoid caching personalised data incorrectly'],
  met: ['DB queries / s', 'p50 latency', 'Stale reads', 'Bytes sent'],
  nodes: {
    client: { k: 'user', x: 100, y: 110, n: 3, l: 'Clients', sub: 'catalogue pages' },
    cdn: { x: 360, y: 110, l: 'CDN / browser', i: 'globe', sub: 'HTTP cache', w: 180 },
    api: { x: 620, y: 110, l: 'FastAPI', i: 'bolt', sub: 'GET /products/{id}', w: 180 },
    redis: { k: 'db', x: 620, y: 290, l: 'Redis', i: 'bolt', sub: 'cache-aside', w: 160 },
    db: { k: 'db', x: 880, y: 110, l: 'Postgres', i: 'db', sub: '35 ms query', w: 160, v: 85 },
    note: { k: 'text', x: 420, y: 440, w: 640, l: 'CACHE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Same query', h: 'The same query, thousands of times',
      p: ['The product page endpoint runs a 35 ms query joining products, prices, stock and ratings. Product data changes a few times a day, but the endpoint is called 2,000 times per second during a campaign. The database sits at 85% CPU computing the same answers again and again.', 'Caching stores a computed result so repeated requests can reuse it. The hard parts are deciding *where*, *for how long*, and *how to invalidate*.'],
      c: ['key', 'Cache data that is read often, changes rarely and is expensive to compute.'],
      show: ['client', 'api', 'db', 'note'], o: { db: { s: 'bad' }, note: { t: '2,000 req/s × 35 ms query → DB 85% CPU · same answer each time' } }, f: [['client', 'api', 'acc2', 'GET'], ['api', 'db', 'bad', 'query every time']], m: ['!2,000', '!45 ms', '0', '!full'] },
    { tag: 'CONCEPT', n: 'Layers', h: 'Where caches can live',
      p: ['**Client/browser cache** and **CDN/proxy caches** honour HTTP headers and stop requests before they reach you. **Application caches**: an in-process dict or `lru_cache` (fast, but per worker and lost on restart) or a shared **Redis** cache (one copy for all workers, survives deploys). **Database-level**: materialised views, query caches.', 'The closer to the client, the bigger the savings and the harder the invalidation. Public, identical-for-everyone data (catalogue, docs) is ideal for HTTP/CDN caching; per-user data is usually cached server-side, keyed by user.'],
      c: ['tip', 'Public data → HTTP/CDN caching. Shared computed data → Redis. Tiny static config → in-process.'],
      add: ['cdn', 'redis'], o: { note: { t: 'browser → CDN → app (in-process / Redis) → database' } } },
    { tag: 'SOLUTION', n: 'Cache-aside', h: 'Cache-aside with Redis',
      p: ['On read: try `await redis.get(f"product:{id}:v1")`; on a hit, return it; on a miss, query the database, store the serialised result with a TTL (`SET key value EX 300`), return it. The key includes a version suffix so changing the cached shape is just a new key.', 'Store the validated output (`ProductOut.model_dump_json()`), not ORM objects. With a 95% hit rate, the database load falls by 20×, and p50 drops from 45 ms to 3 ms.'],
      c: ['key', 'Cache-aside: read cache → on miss, load from DB and fill the cache with a TTL.'],
      o: { redis: { s: 'good', sub: 'hit rate 95%' }, db: { s: 'good', v: 12 }, note: { t: 'GET product:81:v1 → hit (0.4 ms) · miss → SELECT … → SET product:81:v1 … EX 300' } }, f: [['client', 'api', 'acc2', ''], ['api', 'redis', 'good', 'GET'], ['redis', 'api', 'good', 'hit'], ['api', 'db', 'dim', 'miss only']], d: ['+ 20× fewer DB queries', '+ p50 45 → 3 ms'], m: ['+100', '+3 ms', '?', 'full'] },
    { tag: 'PROBLEM', n: 'Stale', h: 'The price changed; the cache did not',
      p: ['An admin drops a product’s price for a sale. For up to five minutes (the TTL), customers see the old price on the product page, while checkout (which reads the database) charges the new one. Support tickets follow. TTL-only caching means accepting staleness up to the TTL.', 'For data where correctness matters right after a write, the write path must invalidate the cache.'],
      c: ['warn', 'TTL alone guarantees staleness up to the TTL after every change.'],
      o: { redis: { s: 'bad', sub: 'old price for ≤ 5 min' }, note: { t: '12:00 price 199 → 149 · cache shows 199 until 12:05' } }, m: ['100', '3 ms', '!≤ 5 min', 'full'] },
    { tag: 'SOLUTION', n: 'Invalidate', h: 'Invalidate on write',
      p: ['After the transaction that changes a product **commits**, delete its cache keys (`DEL product:81:v1`) so the next read reloads fresh data. Deleting is safer than writing the new value into the cache, which can race with a concurrent reader filling the old value. Keep TTLs anyway, as a safety net for missed invalidations.', 'If many keys depend on one change (lists, search results), use short TTLs for those, or version-stamp them (`catalog_version` incremented on any change and included in keys).'],
      c: ['key', 'Invalidate after commit (delete, do not overwrite), and keep a TTL as a backstop.'],
      o: { redis: { s: 'good', sub: 'DEL on update' }, note: { t: 'UPDATE products … COMMIT → DEL product:81:v1 → next read: fresh 149' } }, f: [['api', 'db', 'good', 'UPDATE'], ['api', 'redis', 'good', 'DEL after commit']], m: ['100', '3 ms', '+~0', 'full'] },
    { tag: 'SOLUTION', n: 'HTTP caching', h: 'HTTP caching: Cache-Control and ETag',
      p: ['For public data, let browsers and CDNs cache: `Cache-Control: public, max-age=60, stale-while-revalidate=300`. Add an **ETag** (a hash of the response body or a version number). When the client sends `If-None-Match: "v42"` and nothing changed, return **304 Not Modified** with no body: the client reuses its copy and you skip serialisation and bandwidth.', 'Personal or sensitive responses must say `Cache-Control: private, no-store` (or at least `private`), so shared caches never serve one user’s data to another.'],
      c: ['warn', 'Never let a CDN cache personalised responses. Mark them private/no-store and vary keys correctly.'],
      o: { cdn: { s: 'good', sub: 'max-age=60 + ETag' }, note: { t: 'GET /products/81  If-None-Match: "v42" → 304 Not Modified (0 bytes)' } }, f: [['client', 'cdn', 'good', 'cached / 304'], ['cdn', 'api', 'dim', 'revalidate']], m: ['+40', '3 ms', '~0', '+−70%'] },
    { tag: 'PROBLEM', n: 'Stampede', h: 'Cache stampede on a hot key',
      p: ['The homepage’s “featured products” key expires at 12:00:00. In that instant, 800 concurrent requests miss, and all 800 run the expensive query at once. The database spikes to 100%, queries slow down, more requests pile up. This is a **cache stampede** (thundering herd).', 'The more popular a key, the worse its expiry moment.'],
      c: ['warn', 'Popular keys expiring all at once can take down the database they protect.'],
      o: { db: { s: 'bad', v: 100, sub: '800 identical queries' }, note: { t: '12:00:00 featured:v1 expires → 800 misses → 800 × 900 ms query' } }, f: [['api', 'db', 'bad', '×800']], m: ['!800', '!2.4 s', '~0', '−70%'] },
    { tag: 'SOLUTION', n: 'Anti-stampede', h: 'Locks, early refresh and jitter',
      p: ['Let only one request recompute: on a miss, take a short Redis lock (`SET lock:featured 1 NX EX 10`); the winner computes and fills the cache, others wait briefly and re-read, or serve the stale value if you keep one. Add **jitter** to TTLs (300 ± 30 s) so related keys do not expire together, and refresh hot keys **early** in the background before they expire.', 'Within a single worker, an `asyncio.Lock` per key coalesces concurrent misses as well.'],
      c: ['tip', 'One recompute per key: lock on miss, jittered TTLs, serve stale while refreshing.'],
      o: { db: { s: 'good', v: 15, sub: '1 recompute' }, redis: { s: 'good', sub: 'lock + jittered TTL' }, note: { t: 'miss → SET lock:featured NX EX 10 → winner recomputes · others read again after 50 ms' } }, f: [['api', 'redis', 'good', 'lock'], ['api', 'db', 'good', '×1']], m: ['100', '3 ms', '~0', '−70%'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: caching',
      table: [['Topic', 'Rule'], ['What', 'Read often, change rarely, costly to compute'], ['Where', 'HTTP/CDN for public; Redis for shared; dict for tiny config'], ['Cache-aside', 'Read → miss → load → SET with TTL'], ['Keys', 'Versioned (`:v1`), include user for personal data'], ['Writes', 'Delete keys after commit; TTL as backstop'], ['HTTP', 'Cache-Control, ETag, 304; private for personal'], ['Stampede', 'Lock on miss, jitter, early refresh']],
      c: ['tip', 'Next: pagination and query performance.'],
      o: { note: { t: 'Cache close to the client, invalidate on write, recompute once.' } }, m: ['100', '3 ms', '~0', '−70%'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" redis
import asyncio
import hashlib
import random

import redis.asyncio as redis
from fastapi import FastAPI, Request, Response
from pydantic import BaseModel

r = redis.Redis(socket_timeout=0.05)
app = FastAPI()

class ProductOut(BaseModel):
    id: int
    name: str
    price: str
    version: int

PRODUCTS = {81: {"id": 81, "name": "Desk", "price": "199.00", "version": 42}}

async def load_from_db(pid: int) -> ProductOut:
    await asyncio.sleep(0.035)                      # the 35 ms query
    return ProductOut(**PRODUCTS[pid])

def key(pid: int) -> str:
    return f"product:{pid}:v1"

async def get_product_cached(pid: int) -> ProductOut:
    if cached := await r.get(key(pid)):
        return ProductOut.model_validate_json(cached)
    if await r.set(f"lock:{key(pid)}", 1, nx=True, ex=10):       # one recompute per key
        try:
            product = await load_from_db(pid)
            await r.set(key(pid), product.model_dump_json(), ex=300 + random.randint(-30, 30))
            return product
        finally:
            await r.delete(f"lock:{key(pid)}")
    await asyncio.sleep(0.05)                                    # someone else is filling it
    cached = await r.get(key(pid))
    return ProductOut.model_validate_json(cached) if cached else await load_from_db(pid)

@app.get("/products/{pid}")
async def product(pid: int, request: Request, response: Response) -> ProductOut | None:
    p = await get_product_cached(pid)
    etag = '"' + hashlib.sha256(f"{p.id}:{p.version}".encode()).hexdigest()[:16] + '"'
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag})
    response.headers["ETag"] = etag
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    return p

@app.patch("/products/{pid}")
async def update_price(pid: int, price: str) -> dict:
    PRODUCTS[pid].update(price=price, version=PRODUCTS[pid]["version"] + 1)   # DB UPDATE + COMMIT
    await r.delete(key(pid))                                   # invalidate AFTER commit
    return {"ok": True}

@app.get("/me/orders")
async def my_orders(response: Response) -> list[int]:
    response.headers["Cache-Control"] = "private, no-store"    # never in shared caches
    return [1, 2]` },
  quiz: [
    ['After updating a product, what should you do with its cache entry?', ['Wait for the TTL', 'Delete the key after the transaction commits', 'Overwrite it before committing'], 1, 'Delete after commit avoids races and stale data.'],
    ['What does a 304 Not Modified response contain?', ['The full body', 'No body; the client reuses its cached copy', 'An error message'], 1, 'Triggered by a matching If-None-Match ETag.'],
    ['How do you prevent a cache stampede on a hot key?', ['Shorter TTLs', 'Let one request recompute (lock), jitter TTLs, refresh early', 'Disable caching'], 1, 'Only one recompute per key expiry.'],
  ],
},

'pagination-performance': {
  min: 15,
  learn: ['See why offset pagination slows down on deep pages', 'Implement keyset (cursor) pagination with opaque cursors', 'Design indexes that match filters and sort order', 'Read EXPLAIN ANALYZE output', 'Avoid expensive COUNT(*) on every request', 'Keep responses small: fields, compression, limits'],
  met: ['Page 5,000 latency', 'Rows scanned', 'Duplicates while paging', 'Response size'],
  nodes: {
    client: { k: 'user', x: 100, y: 110, n: 1, l: 'Sync job', sub: 'pages through all orders' },
    api: { x: 380, y: 110, l: 'GET /orders', i: 'code', sub: '?limit=50&offset=250000', w: 230 },
    db: { k: 'db', x: 720, y: 110, l: 'orders', i: 'db', sub: '12 M rows', w: 180, v: 90 },
    idx: { k: 'doc', x: 720, y: 290, l: 'Index', i: 'layers', sub: '(customer_id, created_at, id)', w: 250 },
    plan: { k: 'chips', x: 330, y: 300, w: 300, l: 'EXPLAIN', c: ['Seq Scan', 'Sort', 'rows 250,050'] },
    note: { k: 'text', x: 470, y: 440, w: 640, l: 'SQL', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Deep pages', h: 'Page 5,000 takes four seconds',
      p: ['A partner’s nightly sync pages through all orders with `?limit=50&offset=N`. Page 1 takes 8 ms; page 5,000 (offset 250,000) takes 4.1 s, and the job takes hours. Meanwhile new orders arrive during the sync, and the partner reports duplicates and missing orders.', 'Both problems come from the same design: OFFSET.'],
      c: ['key', 'Offset pagination gets slower with depth and is unstable while data changes.'],
      show: ['client', 'api', 'db', 'note'], o: { db: { s: 'bad' }, note: { t: 'SELECT … ORDER BY created_at DESC LIMIT 50 OFFSET 250000  → 4.1 s' } }, f: [['client', 'api', 'acc2', 'page 5,000'], ['api', 'db', 'bad', 'OFFSET 250000']], m: ['!4.1 s', '!250,050', '!yes', '–'] },
    { tag: 'CONCEPT', n: 'Why OFFSET hurts', h: 'OFFSET still reads the rows it skips',
      p: ['`OFFSET 250000` does not jump: the database must produce and discard 250,000 sorted rows before returning 50. Cost grows linearly with depth. And because positions shift when rows are inserted or deleted, a row can move from page 10 to page 11 between requests (seen twice) or from 11 to 10 (never seen).', 'Offset pagination is fine for small datasets and UIs that show page numbers for the first few pages. For deep traversal and syncing it is the wrong tool.'],
      c: ['warn', 'Rows inserted during paging shift offsets: duplicates and gaps.'],
      add: ['plan'], o: { plan: { bad: [0, 1, 2] }, note: { t: 'Limit → Sort → Seq Scan on orders (rows=250050 actual) · 4100 ms' } } },
    { tag: 'SOLUTION', n: 'Keyset', h: 'Keyset (cursor) pagination',
      p: ['Remember where the last page ended and continue from there: `WHERE (created_at, id) < (:last_created_at, :last_id) ORDER BY created_at DESC, id DESC LIMIT 50`. The `id` tie-breaker makes the order total and stable. With a matching index, the database seeks directly to the position: page 5,000 costs the same as page 1.', 'Return an **opaque cursor** to the client (base64 of `{"c": "...", "i": 81231}`), and a `next_cursor` of `null` on the last page. Clients cannot jump to page 5,000, but syncs and infinite scroll do not need that.'],
      c: ['key', 'Keyset: WHERE (sort_key, id) < cursor ORDER BY sort_key, id. Constant cost, stable under inserts.'],
      o: { api: { sub: '?limit=50&cursor=eyJjIjoi…' }, note: { t: 'WHERE (created_at, id) < (’2026-06-01T10:00’, 81231) ORDER BY created_at DESC, id DESC LIMIT 51' } }, d: ['+ Same cost on every page', '+ No duplicates or gaps from inserts'], m: ['!3.9 s', '!…', '+no', '–'] },
    { tag: 'SOLUTION', n: 'Index', h: 'An index that matches the query',
      p: ['Keyset only seeks if an index supports the filter and sort: for “orders of a customer, newest first”, create `INDEX ON orders (customer_id, created_at DESC, id DESC)`. Equality filters first, then the sort columns in order. The plan changes from Seq Scan + Sort to **Index Scan … Limit**, reading ~51 rows.', 'Create indexes on large production tables with `CREATE INDEX CONCURRENTLY` (Alembic: `postgresql_concurrently=True`) to avoid locking writes.'],
      c: ['tip', 'Index column order: equality filters, then sort columns, then the tie-breaker.'],
      add: ['idx'], o: { idx: { s: 'good' }, db: { s: 'good', v: 20 }, plan: { c: ['Index Scan', 'Limit', 'rows 51'], bad: [], hl: [0, 1, 2] }, note: { t: 'Limit → Index Scan using ix_orders_customer_created_id (rows=51) · 1.9 ms' } }, f: [['api', 'db', 'good', 'seek'], ['db', 'idx', 'good', 'index scan']], m: ['+2 ms', '+51', 'no', '–'] },
    { tag: 'SOLUTION', n: 'EXPLAIN', h: 'Read the plan, do not guess',
      p: ['Before and after any change, run `EXPLAIN (ANALYZE, BUFFERS)` on the real query with production-like data. Look for `Seq Scan` on big tables, `Sort` nodes with large row counts, `Rows Removed by Filter` in the millions, and the difference between estimated and actual rows (stale statistics; run `ANALYZE`). Enable `pg_stat_statements` to find the queries that cost the most in total.', 'Log slow queries (e.g. `log_min_duration_statement = 200ms`) so regressions show up without guessing.'],
      c: ['tip', '`pg_stat_statements` ranks queries by total time: optimise the top few, ignore the rest.'],
      o: { note: { t: 'EXPLAIN (ANALYZE, BUFFERS) … · pg_stat_statements: top 5 queries = 78% of DB time' } } },
    { tag: 'PROBLEM', n: 'COUNT', h: 'The total count that costs more than the page',
      p: ['Each list response included `"total": 12034571` computed with `SELECT count(*)` over the filtered set. On big tables that count scans millions of rows every request, often costing more than fetching the page itself. Most clients only use it to show “Page 1 of 240,692”, which nobody reads.', 'Exact totals are expensive in Postgres because of MVCC: there is no stored row count that is valid for every transaction.'],
      c: ['warn', 'Exact COUNT(*) on large filtered sets can dominate request time.'],
      o: { db: { s: 'hot', v: 60, sub: 'count(*) 900 ms' }, note: { t: 'SELECT count(*) FROM orders WHERE status=’paid’ → 900 ms (page itself: 2 ms)' } }, m: ['!900 ms', '51', 'no', '–'] },
    { tag: 'SOLUTION', n: 'No totals', h: 'has_more instead of total',
      p: ['Fetch `limit + 1` rows: if you got 51, there is a next page (`has_more: true`, `next_cursor`), and you return 50. No count needed. If a UI truly needs a total, offer it on demand (`?include_total=true`), cap it (“10,000+”), cache it, or use the planner’s estimate (`reltuples`) for rough numbers.', 'Keep pages small and responses lean: bounded `limit` (≤ 100), only the fields the list view needs (a `OrderSummary` model rather than full details), and gzip for large JSON.'],
      c: ['key', 'limit + 1 tells you if there is more. Exact totals only when someone really needs them.'],
      o: { db: { s: 'good', v: 15 }, note: { t: '{"items": [...50], "has_more": true, "next_cursor": "eyJjIjoi…"}' } }, m: ['+2 ms', '51', 'no', '+−80%'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: pagination and query performance',
      table: [['Problem', 'Fix'], ['Deep OFFSET slow', 'Keyset pagination'], ['Duplicates while paging', 'Stable order with id tie-breaker'], ['Cursor format', 'Opaque base64, next_cursor null at end'], ['Seq Scan + Sort', 'Index: filters, sort columns, id'], ['Guessing', 'EXPLAIN ANALYZE, pg_stat_statements'], ['COUNT(*) every request', 'limit+1 → has_more'], ['Big responses', 'Summary models, limit ≤ 100, gzip']],
      c: ['tip', 'Next: profiling and load testing.'],
      o: { note: { t: 'Seek, do not skip; index what you sort; count only when needed.' } }, m: ['2 ms', '51', 'no', '−80%'] },
  ],
  code: { title: 'PYTHON', src: `import base64
import json
from collections.abc import Iterator
from datetime import datetime
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy import DateTime, Index, create_engine, select, tuple_
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

engine = create_engine("sqlite:///./paging.db")       # use Postgres for real EXPLAIN results
SessionLocal = sessionmaker(engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[int]
    status: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(DateTime)
    total_cents: Mapped[int]
    __table_args__ = (Index("ix_orders_customer_created_id", "customer_id", created_at.desc(), id.desc()),)

Base.metadata.create_all(engine)

def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db

class OrderSummary(BaseModel):                       # lean list representation
    model_config = ConfigDict(from_attributes=True)
    id: int
    status: str
    created_at: datetime
    total_cents: int

class Page(BaseModel):
    items: list[OrderSummary]
    has_more: bool
    next_cursor: str | None

def encode_cursor(o: Order) -> str:
    return base64.urlsafe_b64encode(json.dumps({"c": o.created_at.isoformat(), "i": o.id}).encode()).decode()

def decode_cursor(cursor: str) -> tuple[datetime, int]:
    try:
        d = json.loads(base64.urlsafe_b64decode(cursor.encode()))
        return datetime.fromisoformat(d["c"]), int(d["i"])
    except Exception:
        raise HTTPException(400, "Invalid cursor")

app = FastAPI()

@app.get("/customers/{customer_id}/orders")
def list_orders(customer_id: int, db: Annotated[Session, Depends(get_db)],
                limit: Annotated[int, Query(ge=1, le=100)] = 50,
                cursor: str | None = None) -> Page:
    stmt = (select(Order).where(Order.customer_id == customer_id)
            .order_by(Order.created_at.desc(), Order.id.desc()).limit(limit + 1))
    if cursor:
        c_at, c_id = decode_cursor(cursor)
        stmt = stmt.where(tuple_(Order.created_at, Order.id) < tuple_(c_at, c_id))   # keyset seek
    rows = db.scalars(stmt).all()
    has_more = len(rows) > limit
    rows = rows[:limit]
    return Page(items=rows, has_more=has_more,
                next_cursor=encode_cursor(rows[-1]) if has_more else None)

# Postgres check:
#   EXPLAIN (ANALYZE, BUFFERS) SELECT ... WHERE customer_id = 7 AND (created_at, id) < ('2026-06-01', 81231)
#   ORDER BY created_at DESC, id DESC LIMIT 51;   → Index Scan using ix_orders_customer_created_id` },
  quiz: [
    ['Why is `OFFSET 250000` slow?', ['Network latency', 'The database still produces and discards the skipped rows', 'Python is slow'], 1, 'Cost grows with depth.'],
    ['Why include `id` in a keyset ORDER BY created_at?', ['Prettier output', 'As a tie-breaker so the order is total and stable', 'It is required by SQL'], 1, 'Rows with equal timestamps would otherwise be skipped or duplicated.'],
    ['How do you know there is a next page without COUNT(*)?', ['Guess', 'Fetch limit + 1 rows', 'Use OFFSET'], 1, 'An extra row means more data exists.'],
  ],
},

'profiling-load': {
  min: 15,
  learn: ['Measure before optimising: latency percentiles, throughput, errors', 'Profile a running service with py-spy and flame graphs', 'Write a realistic load test with Locust', 'Find the saturation point and the bottleneck', 'Tune workers, pools and limits based on evidence', 'Set performance budgets and test them in CI'],
  met: ['Sustained RPS', 'p95 latency', 'Error rate', 'Bottleneck known'],
  nodes: {
    locust: { k: 'user', x: 100, y: 120, n: 4, l: 'Locust', sub: 'simulated users' },
    api: { x: 400, y: 120, l: 'FastAPI × 4 workers', i: 'bolt', sub: 'CPU 98%', w: 230, v: 98 },
    db: { k: 'db', x: 720, y: 120, l: 'Postgres', i: 'db', sub: 'pool 10', w: 170, v: 40 },
    spy: { x: 400, y: 290, l: 'py-spy', i: 'eye', sub: 'flame graph', w: 160 },
    flame: { k: 'chips', x: 720, y: 300, w: 280, l: 'FLAME GRAPH', c: ['json encode 38%', 'pydantic validate 21%', 'jwt decode 9%', 'db 12%'] },
    note: { k: 'text', x: 450, y: 440, w: 640, l: 'RESULT', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Guessing', h: 'Optimising by intuition',
      p: ['Before a big launch, the team argues: “switch to async SQLAlchemy”, “add Redis”, “rewrite in Go”. Nobody knows how many requests per second the service handles today, at what point it degrades, or which part is slow. Optimisations based on guesses usually target the wrong thing.', 'Performance work starts with measurement: a realistic load, metrics that matter, and a profile of where time goes.'],
      c: ['key', 'Measure, find the bottleneck, change one thing, measure again.'],
      show: ['api', 'db', 'note'], o: { note: { t: 'Capacity? unknown · Bottleneck? unknown · Plan: rewrite everything' } }, m: ['?', '?', '?', '!no'] },
    { tag: 'CONCEPT', n: 'Metrics', h: 'Percentiles, throughput, errors',
      p: ['Average latency hides pain. Track **p50** (typical), **p95/p99** (the slow tail that real users feel, and that grows first under load), **throughput** (requests per second), and **error rate**. A service is saturated when adding load no longer increases throughput but raises latency and errors.', 'Define a target before testing: “1,500 req/s on the catalogue mix with p95 < 200 ms and < 0.1% errors on 4 pods”.'],
      c: ['tip', 'Write the performance goal as numbers: load, p95, error rate, hardware.'],
      o: { note: { t: 'goal: 1,500 req/s · p95 < 200 ms · errors < 0.1% · 4 pods × 4 workers' } } },
    { tag: 'SOLUTION', n: 'Locust', h: 'A realistic load test with Locust',
      p: ['Locust describes user behaviour in Python: a `HttpUser` with weighted tasks (browse products ×10, view product ×5, add to cart ×2, checkout ×1), think time between actions, and real authentication. Run it against a staging environment sized like production, ramping users up until something breaks.', 'Use realistic data volumes (12 M orders, not 100), realistic payloads and a realistic mix, or the test will find the wrong bottleneck.'],
      c: ['warn', 'Load tests against tiny databases or a single endpoint give misleadingly good numbers.'],
      add: ['locust'], o: { locust: { s: 'good' }, api: { s: 'bad' }, note: { t: 'ramp to 2,000 users → 1,050 req/s max · p95 640 ms · errors 2.3% · API CPU 98%' } }, f: [['locust', 'api', 'acc2', 'traffic mix'], ['api', 'db', 'good', '']], m: ['1,050', '!640 ms', '!2.3%', 'no'] },
    { tag: 'SOLUTION', n: 'Profile', h: 'Profile under load with py-spy',
      p: ['The API CPU is saturated while Postgres is at 40%: the bottleneck is in Python. `py-spy record -o flame.svg --pid <worker> --duration 30` samples the running process without code changes and produces a **flame graph**: wide bars are where time goes.', 'The flame graph surprises everyone: 38% of CPU is JSON encoding of large product lists, 21% Pydantic validation of those lists (validated twice: once in code, once by the response model), 9% JWT decoding. Database work is only 12%. Async SQLAlchemy would not have helped at all.'],
      c: ['key', 'Profile the real workload. The bottleneck is rarely where the debate assumed.'],
      add: ['spy', 'flame'], o: { spy: { s: 'good' }, flame: { bad: [0, 1] }, note: { t: 'py-spy record -o flame.svg --pid 4121 --duration 30  → json 38% · validation 21% · jwt 9% · db 12%' } }, f: [['spy', 'api', 'good', 'sample']], m: ['1,050', '640 ms', '2.3%', '+yes'] },
    { tag: 'SOLUTION', n: 'Fix the top', h: 'Fix the biggest bar first',
      p: ['Three targeted changes: list endpoints return a lean `ProductSummary` (8 fields instead of 40), cutting JSON size by 75%; the code returns ORM objects and lets the **response model validate once** instead of building models manually and validating again; and the public catalogue gets HTTP caching with ETags. JWT verification is cached per token for its remaining lifetime in a small in-process LRU.', 'Each change is measured separately with the same load test, so the team knows what helped.'],
      c: ['tip', 'One change at a time, same test each time. Otherwise you do not know what worked.'],
      o: { flame: { c: ['json encode 14%', 'pydantic validate 9%', 'jwt decode 2%', 'db 31%'], bad: [], hl: [0, 1, 2] }, api: { s: 'good', v: 62 }, note: { t: 're-test: 2,300 req/s · p95 140 ms · errors 0.02% · CPU 62%' } }, d: ['+ 2.2× throughput with three small changes', '- Rewriting in another language'], m: ['+2,300', '+140 ms', '+0.02%', 'yes'] },
    { tag: 'CONCEPT', n: 'Next bottleneck', h: 'The bottleneck moves',
      p: ['At 3,000 req/s, errors appear again: `QueuePool limit reached` timeouts. The database is fine (55% CPU) but each worker’s pool of 10 connections is exhausted. With 16 workers × 10 = 160 connections the database could handle more, but Postgres `max_connections` is 200 and admin tools need some. The answer is a connection pooler (PgBouncer in transaction mode) or fewer, fuller pools, not simply bigger numbers.', 'Each fix reveals the next limit. Stop when you meet the goal with margin.'],
      c: ['warn', 'Scaling workers multiplies database connections. Check pool totals against max_connections.'],
      o: { db: { s: 'hot', v: 55, sub: 'pool exhausted' }, note: { t: '3,000 req/s → QueuePool limit of size 10 overflow 0 reached · 16 workers × 10 = 160 connections' } }, m: ['2,300', '140 ms', '0.02%', 'yes'] },
    { tag: 'SOLUTION', n: 'Budgets in CI', h: 'Performance budgets in CI',
      p: ['Keep the gains: run a short Locust (or k6) smoke test in CI against an ephemeral environment with fixed data, and fail the pipeline if p95 regresses by more than 20% or errors exceed 0.1%. Locust can run headless with `--headless -u 200 -r 20 -t 2m --csv results` and an exit code based on thresholds.', 'Track the same metrics in production dashboards (next module) so you see regressions from real traffic, not only from tests.'],
      c: ['tip', 'A small, stable perf test in CI catches regressions long before customers do.'],
      o: { note: { t: 'CI perf smoke: p95 152 ms (budget 170) ✓ · errors 0.00% ✓' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: profiling and load testing',
      table: [['Step', 'Tool / rule'], ['Goal', 'Load, p95, error rate, hardware'], ['Load', 'Locust with realistic mix, data and auth'], ['Saturation', 'Throughput flat, latency and errors rise'], ['Profile', '`py-spy record` flame graphs under load'], ['Fix', 'Biggest bar first, one change at a time'], ['Next limit', 'Pools, connections, upstreams'], ['Keep it', 'Perf budget test in CI']],
      c: ['tip', 'Next module: deployment and operations.'],
      o: { note: { t: 'Evidence first: measure, profile, fix the widest bar, repeat.' } }, m: ['2,300', '140 ms', '0.02%', 'yes'] },
  ],
  code: { title: 'PYTHON + BASH', src: `# locustfile.py   (pip install locust)
import random
from locust import HttpUser, between, task

PRODUCT_IDS = list(range(1, 50_000))

class Shopper(HttpUser):
    wait_time = between(0.5, 2.0)          # think time

    def on_start(self):
        r = self.client.post("/auth/token", data={"username": f"load{random.randint(1, 500)}@example.com",
                                                   "password": "load-test-password"})
        self.client.headers["Authorization"] = f"Bearer {r.json()['access_token']}"

    @task(10)
    def browse(self):
        self.client.get("/products", params={"limit": 20, "category": random.choice(["desks", "lamps"])},
                        name="/products")

    @task(5)
    def view(self):
        self.client.get(f"/products/{random.choice(PRODUCT_IDS)}", name="/products/{id}")

    @task(2)
    def add_to_cart(self):
        self.client.post("/cart/items", json={"product_id": random.choice(PRODUCT_IDS), "quantity": 1})

    @task(1)
    def checkout(self):
        self.client.post("/checkout", headers={"Idempotency-Key": f"lt-{random.getrandbits(64)}"})

# Run interactively:   locust -f locustfile.py --host https://staging.example.com
# Headless in CI:      locust -f locustfile.py --host $URL --headless -u 200 -r 20 -t 2m --csv perf
#                      python check_budget.py perf_stats.csv --p95 170 --max-errors 0.001

# Profile a live worker during the test (pip install py-spy):
#   py-spy top    --pid $(pgrep -f "uvicorn" | head -1)
#   py-spy record -o flame.svg --pid <worker pid> --duration 30

# check_budget.py
import csv
import sys

def main(path: str, p95_budget: float, max_err: float) -> int:
    with open(path) as f:
        agg = next(r for r in csv.DictReader(f) if r["Name"] == "Aggregated")
    p95, reqs, fails = float(agg["95%"]), int(agg["Request Count"]), int(agg["Failure Count"])
    err = fails / max(reqs, 1)
    print(f"p95={p95} ms (budget {p95_budget}) · error rate={err:.4%} (max {max_err:.2%})")
    return 0 if p95 <= p95_budget and err <= max_err else 1

if __name__ == "__main__" and len(sys.argv) > 5:
    sys.exit(main(sys.argv[1], float(sys.argv[3]), float(sys.argv[5])))` },
  quiz: [
    ['Which latency metric best reflects what unhappy users feel?', ['Average', 'p95/p99', 'Minimum'], 1, 'Tail latency grows first under load.'],
    ['API CPU is 98% and the database 40%. What should you do first?', ['Switch to async DB', 'Profile the Python workers (e.g. py-spy flame graph)', 'Add database replicas'], 1, 'The bottleneck is in the app; find where.'],
    ['Why change one thing at a time between load tests?', ['Tests are expensive', 'So you know which change caused which effect', 'Locust requires it'], 1, 'Otherwise effects are confounded.'],
  ],
},
};
