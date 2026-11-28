// Module 08 · Beyond Request/Response (detailed)
export default {
'background-tasks': {
  min: 16,
  learn: ['Move slow side work out of the request path', 'Use FastAPI BackgroundTasks correctly', 'Know what BackgroundTasks cannot guarantee', 'Run durable jobs with a queue (ARQ, Celery, RQ) and workers', 'Report job progress with 202 + a status endpoint', 'Make jobs idempotent and retry-safe'],
  met: ['Sign-up p50', 'Lost jobs on restart', 'Retries', 'Visibility'],
  nodes: {
    user: { k: 'user', x: 100, y: 110, n: 1, l: 'New user', sub: 'POST /signup' },
    ep: { x: 380, y: 110, l: 'signup()', i: 'code', sub: 'create user', w: 180 },
    smtp: { x: 700, y: 110, l: 'Email provider', i: 'chat', sub: '600 ms, sometimes 5 s', w: 210 },
    bg: { x: 380, y: 270, l: 'BackgroundTasks', i: 'clock', sub: 'same process, after response', w: 240 },
    queue: { k: 'db', x: 700, y: 270, l: 'Redis queue', i: 'layers', sub: 'durable jobs', w: 190 },
    worker: { x: 700, y: 420, l: 'Worker', i: 'gear', sub: 'retries, backoff', w: 170 },
    note: { k: 'text', x: 330, y: 430, w: 440, l: 'TIMELINE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Slow side work', h: 'The response waits for an email',
      p: ['Ravi’s sign-up endpoint creates the user, then sends a welcome email through an SMTP provider, then responds. Creating the user takes 15 ms; the email takes 600 ms on a good day and 5 s when the provider is slow. When the provider is down, the sign-up fails with a 500 even though the account was created, and the user tries again and hits “email already registered”.', 'The email is a side effect. The client does not need to wait for it, and its failure should not fail the sign-up.'],
      c: ['key', 'If the client does not need the result, do not make the response wait for it.'],
      show: ['user', 'ep', 'smtp', 'note'], o: { smtp: { s: 'hot' }, ep: { s: 'bad', sub: 'waits for SMTP' }, note: { t: 'create user 15 ms ▏ send email 600–5,000 ms ▏ respond  → p50 640 ms, failures → 500' } }, f: [['user', 'ep', 'acc2', 'POST'], ['ep', 'smtp', 'bad', 'inline']], m: ['!640 ms', '–', '!0', '!none'] },
    { tag: 'SOLUTION', n: 'BackgroundTasks', h: 'BackgroundTasks: run after the response',
      p: ['Add a `background_tasks: BackgroundTasks` parameter and call `background_tasks.add_task(send_welcome_email, user.email)`. FastAPI sends the response first (201 in 15 ms), then runs the task in the same process. Sync functions run in the threadpool; async functions run on the event loop.', 'Dependencies can add tasks too (a dependency that schedules an audit-log write), and tasks run in the order added. It is perfect for small, quick, best-effort work: emails, cache warm-ups, analytics pings.'],
      c: ['tip', 'BackgroundTasks = “after the response, in this process”. Great for small best-effort side effects.'],
      add: ['bg'], o: { ep: { s: 'good', sub: 'responds in 15 ms' }, bg: { s: 'good' }, user: { s: 'good' }, note: { t: '201 Created at 15 ms → then send_welcome_email() runs in the background' } }, f: [['user', 'ep', 'acc2', 'POST'], ['ep', 'bg', 'good', 'add_task'], ['bg', 'smtp', 'good', 'after response']], d: ['+ Response no longer waits for email', '+ SMTP failure no longer fails sign-up'], m: ['+15 ms', '!on restart', '!0', '!none'] },
    { tag: 'PROBLEM', n: 'Limits', h: 'What BackgroundTasks cannot promise',
      p: ['Background tasks live in the worker process’s memory. If the process restarts (deploy, crash, OOM kill, autoscaler) after responding but before the task finishes, the task is simply lost. There is no retry if the email provider returns an error, no record of what ran, and no way to run work on another machine. A slow CPU-heavy task (generating a 200-page PDF) also competes with request handling in that process.', 'For a welcome email, an occasional loss may be acceptable. For “charge the card”, “generate the invoice” or “sync the order to the warehouse”, it is not.'],
      c: ['warn', 'BackgroundTasks are not durable: no persistence, no retries, lost on restart.'],
      o: { bg: { s: 'bad', sub: 'lost on deploy' }, note: { t: 'deploy at 14:00:03 → 37 queued emails gone · provider 503 → no retry' } }, m: ['15 ms', '!37 lost', '!0', '!none'] },
    { tag: 'CONCEPT', n: 'Job queue', h: 'Durable jobs: a queue and workers',
      p: ['A **job queue** stores jobs outside the API process, in Redis (ARQ, RQ, Celery, Dramatiq) or a broker like RabbitMQ or SQS. The endpoint **enqueues** a small message (`send_welcome_email`, `user_id=42`) and returns. Separate **worker** processes pull jobs, run them, retry failures with backoff, and record results. Deploying the API never loses queued work.', 'Workers scale independently: three API pods and ten workers during a bulk import. CPU-heavy work stays off the API’s event loop and threadpool.'],
      c: ['key', 'Queue = durable list of work. Workers = separate processes that execute it with retries.'],
      add: ['queue', 'worker'], o: { queue: { s: 'good' }, worker: { s: 'good' }, bg: { s: 'dim' }, note: { t: 'API: await redis.enqueue_job("send_welcome_email", user_id) · worker: runs, retries 3× with backoff' } }, f: [['ep', 'queue', 'good', 'enqueue'], ['queue', 'worker', 'good', 'pull'], ['worker', 'smtp', 'good', 'send + retry']], m: ['+15 ms', '+0 lost', '+3× backoff', 'none'] },
    { tag: 'SOLUTION', n: 'ARQ', h: 'An async queue with ARQ',
      p: ['ARQ fits async FastAPI apps: create a pool in lifespan (`app.state.arq = await create_pool(RedisSettings())`), enqueue with `await arq.enqueue_job("send_welcome_email", user.id, _job_id=f"welcome:{user.id}")`, and define the worker in `worker.py` with `class WorkerSettings: functions = [send_welcome_email]; max_tries = 5`. Run it with `arq app.worker.WorkerSettings`.', 'Pass **ids, not objects**: the worker reloads the user from the database, so it sees current data and the job payload stays small. A deterministic `_job_id` prevents enqueueing the same job twice.'],
      c: ['tip', 'Enqueue ids, not ORM objects. Workers reload fresh state from the database.'],
      o: { note: { t: 'await arq.enqueue_job("send_welcome_email", 42, _job_id="welcome:42")  · arq app.worker.WorkerSettings' } } },
    { tag: 'SOLUTION', n: '202 + status', h: 'Long jobs: 202 Accepted and a status URL',
      p: ['For work the client *does* care about but that takes long (a sales report, a video transcode), respond **202 Accepted** with `{"job_id": "...", "status_url": "/jobs/..."}` and a `Location` header. The client polls `GET /jobs/{id}` (`queued`, `running`, `succeeded` with a result URL, or `failed` with a reason), or you notify it with a webhook, SSE or WebSocket when done.', 'Store job status where the API can read it (Redis or a `jobs` table), and scope it to the user who created it.'],
      c: ['key', '202 means “accepted for processing”, not “done”. Always give the client a way to find out.'],
      o: { note: { t: 'POST /reports → 202 {"job_id": "r_81", "status_url": "/jobs/r_81"} · GET /jobs/r_81 → {"status": "running", "progress": 0.4}' } }, m: ['15 ms', '0 lost', '3× backoff', '+status API'] },
    { tag: 'CONCEPT', n: 'Idempotent jobs', h: 'Jobs run at least once: make them idempotent',
      p: ['Queues guarantee **at-least-once** delivery: if a worker crashes after sending the email but before acknowledging the job, the job runs again. So jobs must be safe to repeat: record `welcome_email_sent_at` and skip if set; use the provider’s idempotency key for payments; upsert rather than insert.', 'Also set timeouts per job, cap retries, and move permanently failing jobs to a dead-letter list you can inspect and replay.'],
      c: ['warn', 'Assume every job can run twice. Design it so the second run does nothing harmful.'],
      o: { worker: { sub: 'skips if already sent' }, note: { t: 'if user.welcome_sent_at: return · send() · user.welcome_sent_at = now()' } } },
    { tag: 'TRADE-OFF', n: 'Which tool', h: 'Trade-off: BackgroundTasks, queue, or scheduler?',
      p: ['**BackgroundTasks**: zero infrastructure, best-effort, small and fast tasks. **Job queue** (ARQ/Celery/RQ/Dramatiq): durable, retries, separate scaling, more moving parts (Redis, workers, monitoring). **Scheduler** (cron, Celery beat, ARQ cron jobs, a cloud scheduler): periodic work like nightly cleanups. **Outbox pattern**: write the job into a database table in the same transaction as the business change, then a relay publishes it, so a job is never lost or sent for a rolled-back change.', 'Start simple, and move a task to the queue the first time losing it would matter.'],
      c: ['tip', 'Need “job if and only if the transaction committed”? Use the outbox pattern.'],
      o: { note: { t: 'best-effort → BackgroundTasks · must happen → queue · periodic → scheduler · tied to a commit → outbox' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: work after the response',
      table: [['Tool', 'Use'], ['`BackgroundTasks.add_task`', 'Small best-effort work after responding'], ['Limits', 'Same process, lost on restart, no retries'], ['Job queue + workers', 'Durable, retried, scaled separately'], ['Enqueue ids', 'Workers reload fresh data'], ['202 + status URL', 'Long jobs clients care about'], ['Idempotent jobs', 'At-least-once delivery'], ['Outbox', 'Jobs tied to committed transactions']],
      c: ['tip', 'Next: WebSockets for two-way, real-time communication.'],
      o: { note: { t: 'Respond fast; do the slow work somewhere that can retry it.' } }, m: ['15 ms', '0 lost', '3× backoff', 'status API'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" arq
# ---- app/main.py ------------------------------------------------------------
import uuid
from contextlib import asynccontextmanager

from arq import create_pool
from arq.connections import RedisSettings
from fastapi import BackgroundTasks, FastAPI, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr

def log_signup(email: str) -> None:              # tiny, best-effort
    print("analytics: signup", email)

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.arq = await create_pool(RedisSettings())
    yield
    await app.state.arq.close()

app = FastAPI(lifespan=lifespan)

class SignUp(BaseModel):
    email: EmailStr

@app.post("/signup", status_code=201)
async def signup(body: SignUp, request: Request, background: BackgroundTasks) -> dict:
    user_id = 42                                  # create the user in the DB here
    background.add_task(log_signup, body.email)   # after the response, in-process
    await request.app.state.arq.enqueue_job(      # durable, retried by a worker
        "send_welcome_email", user_id, _job_id=f"welcome:{user_id}")
    return {"id": user_id}

@app.post("/reports", status_code=202)
async def start_report(request: Request, response: Response) -> dict:
    job_id = f"report:{uuid.uuid4().hex}"
    await request.app.state.arq.enqueue_job("build_report", _job_id=job_id)
    response.headers["Location"] = f"/jobs/{job_id}"
    return {"job_id": job_id, "status_url": f"/jobs/{job_id}"}

@app.get("/jobs/{job_id}")
async def job_status(job_id: str, request: Request) -> dict:
    from arq.jobs import Job
    job = Job(job_id, request.app.state.arq)
    status = await job.status()
    if status.value == "not_found":
        raise HTTPException(404, "Unknown job")
    info = await job.result_info()
    return {"status": status.value, "success": getattr(info, "success", None)}

# ---- app/worker.py (run: arq app.worker.WorkerSettings) ---------------------
import asyncio
from arq.connections import RedisSettings

SENT: set[int] = set()                            # a DB column in real life

async def send_welcome_email(ctx, user_id: int) -> str:
    if user_id in SENT:                           # idempotent: safe to run twice
        return "already sent"
    await asyncio.sleep(0.6)                      # call the email provider here
    SENT.add(user_id)
    return "sent"

async def build_report(ctx) -> str:
    await asyncio.sleep(5)
    return "s3://reports/r.csv"

class WorkerSettings:
    functions = [send_welcome_email, build_report]
    redis_settings = RedisSettings()
    max_tries = 5
    job_timeout = 300` },
  quiz: [
    ['What happens to a pending BackgroundTasks task if the worker process restarts?', ['It is retried', 'It is lost', 'It moves to another worker'], 1, 'It only exists in that process’s memory.'],
    ['Why enqueue `user_id` instead of the user object?', ['Smaller payload and the worker reads fresh data', 'Objects cannot be serialised at all', 'Queues require integers'], 0, 'Workers should reload current state.'],
    ['A queue delivers at least once. What must jobs be?', ['Fast', 'Idempotent', 'Synchronous'], 1, 'A job may run twice after a crash.'],
  ],
},

'websockets': {
  min: 16,
  learn: ['Explain when WebSockets beat polling', 'Accept, receive and send on a FastAPI WebSocket', 'Handle disconnects and errors cleanly', 'Authenticate WebSocket connections', 'Broadcast to many clients within one process', 'Scale WebSockets across workers with Redis pub/sub'],
  met: ['Requests per minute', 'Update latency', 'Messages lost across workers', 'Unauthenticated sockets'],
  nodes: {
    a: { k: 'user', x: 100, y: 90, n: 1, l: 'Driver app', sub: 'sends location' },
    b: { k: 'user', x: 100, y: 300, n: 3, l: 'Customers', sub: 'watch the map' },
    w1: { x: 420, y: 90, l: 'Worker 1', i: 'server', sub: 'connections: driver', w: 190 },
    w2: { x: 420, y: 300, l: 'Worker 2', i: 'server', sub: 'connections: customers', w: 200 },
    redis: { k: 'db', x: 760, y: 190, l: 'Redis pub/sub', i: 'layers', sub: 'channel order:81', w: 200 },
    note: { k: 'text', x: 430, y: 440, w: 640, l: 'FRAMES', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Polling', h: 'Live tracking by polling',
      p: ['Ravi’s delivery app shows the driver’s position on a map. The customer app polls `GET /orders/81/location` every 2 seconds. With 20,000 customers watching, that is 600,000 requests per minute, almost all returning “no change”, each with full HTTP headers, auth checks and a database read. Updates still arrive up to 2 seconds late.', 'Polling is simple and often fine. Here, the data changes continuously and many clients wait for it.'],
      c: ['key', 'Polling cost grows with clients × frequency, even when nothing changes.'],
      show: ['a', 'b', 'w1', 'note'], o: { w1: { s: 'hot', sub: '600k req/min' }, note: { t: 'GET /orders/81/location every 2 s × 20,000 clients = 600,000 requests/min' } }, f: [['b', 'w1', 'bad', 'poll every 2 s'], ['a', 'w1', 'acc2', 'POST location']], m: ['!600k', '!≤ 2 s', '–', '–'] },
    { tag: 'CONCEPT', n: 'WebSocket', h: 'One connection, messages both ways',
      p: ['A **WebSocket** starts as an HTTP request with `Upgrade: websocket`; after the server agrees (101 Switching Protocols), the TCP connection stays open and both sides can send **messages** (text or binary frames) at any time. No headers per message, no polling: the server pushes the new location the moment it arrives.', 'FastAPI exposes this with `@app.websocket("/ws/orders/{order_id}")` and a `WebSocket` object: `await ws.accept()`, `await ws.receive_text()` / `receive_json()`, `await ws.send_json(...)`.'],
      c: ['tip', 'WebSockets suit continuous, two-way, low-latency data: chat, live tracking, collaborative editing, games.'],
      add: ['w2'], o: { w1: { s: 'good', sub: 'push on change' }, note: { t: 'GET /ws/orders/81 Upgrade: websocket → 101 Switching Protocols → {"lat": 51.5, "lng": -0.12}' } }, f: [['a', 'w1', 'acc2', 'ws send'], ['w1', 'b', 'good', 'push']], m: ['+0 polls', '+~50 ms', '–', '–'] },
    { tag: 'SOLUTION', n: 'Endpoint', h: 'A WebSocket endpoint with a receive loop',
      p: ['The handler accepts the connection and loops: `while True: data = await ws.receive_json(); ...`. When the client goes away, `receive_*` raises `WebSocketDisconnect`; catch it to clean up (remove the socket from your registry). Validate incoming JSON with a Pydantic model (`Location.model_validate(data)`) just like HTTP bodies; on invalid data, send an error message or close with code 1003/1008.', 'Path and query parameters and dependencies work on WebSocket routes too, which is how you get the order id and the user.'],
      c: ['warn', 'Always catch WebSocketDisconnect and clean up, or your registry fills with dead sockets.'],
      o: { note: { t: 'try: while True: msg = Location.model_validate(await ws.receive_json()) … except WebSocketDisconnect: manager.remove(ws)' } } },
    { tag: 'PROBLEM', n: 'Auth', h: 'Who is on the other end?',
      p: ['The first version accepted any connection to `/ws/orders/{id}`, so anyone could watch any driver. Browsers cannot set an `Authorization` header on WebSocket connections, which is why many implementations forget auth entirely.', 'Options: send the token as the **first message** after accept and close if it is invalid; pass a short-lived ticket in the query string (`?ticket=...`, single use, 30 s); or rely on a same-site session cookie (and check the `Origin` header, because cookies are sent cross-site on WebSocket handshakes).'],
      c: ['warn', 'WebSocket handshakes are not covered by CORS. Check the Origin header and authenticate explicitly.'],
      o: { w2: { s: 'bad', sub: 'anyone can subscribe' }, note: { t: 'ws://api/ws/orders/81 (no auth) → live location of someone else’s delivery' } }, m: ['0 polls', '~50 ms', '–', '!yes'] },
    { tag: 'SOLUTION', n: 'Ticket auth', h: 'Authenticate with a short-lived ticket',
      p: ['The app calls `POST /ws-ticket` with its normal bearer token and gets a random ticket valid for 30 seconds and one use, bound to the user. It connects to `/ws/orders/81?ticket=...`. Before `accept()`, the handler redeems the ticket, checks that the user may see order 81, and otherwise closes with code **1008** (policy violation). Even if the URL is logged, the ticket is already used and expired.', 'Re-check authorisation for long-lived connections periodically or on relevant events (order reassigned, user logged out).'],
      c: ['tip', 'Close with 1008 before accept() for unauthorised connections.'],
      o: { w2: { s: 'good', sub: 'ticket + ownership checked' }, note: { t: 'POST /ws-ticket → {"ticket": "t_9f…", "expires_in": 30} · ws …?ticket=t_9f… · invalid → close(1008)' } }, m: ['0 polls', '~50 ms', '–', '+no'] },
    { tag: 'SOLUTION', n: 'Broadcast', h: 'Broadcasting within one process',
      p: ['A `ConnectionManager` keeps `dict[order_id, set[WebSocket]]`. When the driver sends a location, the server sends it to every socket watching that order. Send concurrently (`asyncio.gather`) and drop sockets whose send fails, so one slow or dead client does not delay the others.', 'This works perfectly with one worker. Production runs several.'],
      c: ['tip', 'Remove sockets that error on send; never let one slow client block the broadcast.'],
      o: { note: { t: 'manager.rooms["81"] = {ws_a, ws_b, ws_c} → await gather(*(ws.send_json(loc) for ws in room))' } } },
    { tag: 'PROBLEM', n: 'Many workers', h: 'Two workers, two separate rooms',
      p: ['With 4 workers, the driver’s connection lands on worker 1, while customers are spread over workers 1–4. Worker 1’s manager only knows its own sockets, so customers on workers 2–4 never see updates. In-memory state is per process, exactly like the rate-limiter problem.', 'Sticky sessions do not fix it: the publisher and subscribers are different clients.'],
      c: ['warn', 'In-memory connection registries do not span workers or pods.'],
      add: ['redis'], o: { w2: { s: 'bad', sub: 'never receives updates' }, redis: { s: 'dim' }, note: { t: 'driver → worker 1 · customers on workers 2–4 → no updates' } }, f: [['a', 'w1', 'acc2', 'location'], ['w1', 'w2', 'bad', 'no link']], m: ['0 polls', '~50 ms', '!75%', 'no'] },
    { tag: 'SOLUTION', n: 'Pub/sub', h: 'Fan out through Redis pub/sub',
      p: ['Each worker subscribes to Redis channels for the rooms its clients watch (`order:81`). When the driver’s worker receives a location, it **publishes** to `order:81`; Redis delivers to every subscribed worker, which forwards to its local sockets. Workers stay stateless with respect to each other.', 'Pub/sub is fire-and-forget: a client that was disconnected misses messages. If history matters (chat), store messages (a table, or Redis Streams) and let clients fetch what they missed on reconnect.'],
      c: ['key', 'Local registry for sockets + shared broker for messages = WebSockets that scale horizontally.'],
      o: { redis: { s: 'good' }, w2: { s: 'good', sub: 'forwards to local sockets' }, note: { t: 'worker 1: PUBLISH order:81 {...} → workers 1–4 (subscribed) → send to local sockets' } }, f: [['a', 'w1', 'acc2', 'location'], ['w1', 'redis', 'good', 'PUBLISH'], ['redis', 'w2', 'good', 'message'], ['w2', 'b', 'good', 'push']], d: ['+ Every worker receives every update', '+ Scales to more pods'], m: ['0 polls', '~50 ms', '+0%', 'no'] },
    { tag: 'TRADE-OFF', n: 'Costs', h: 'Trade-off: the price of open connections',
      p: ['Each open WebSocket holds memory and a file descriptor, and load balancers must support long-lived connections (idle timeouts, proxy settings). Deploys disconnect everyone, so clients need reconnect logic with jittered backoff, and servers should send periodic pings to detect dead connections.', 'If data only flows server → client, **Server-Sent Events** (next lesson) are simpler: plain HTTP, automatic reconnect in browsers. If updates are rare, polling or webhooks may still be the right answer.'],
      c: ['tip', 'One-way server → client updates? Consider SSE before WebSockets.'],
      o: { note: { t: 'two-way, high frequency → WebSocket · one-way stream → SSE · rare updates → poll / webhook' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: WebSockets',
      table: [['Concept', 'Rule'], ['Handshake', 'HTTP Upgrade → 101'], ['`@app.websocket`', 'accept, receive_json, send_json'], ['Disconnect', 'Catch WebSocketDisconnect, clean up'], ['Validation', 'Pydantic models for messages'], ['Auth', 'Ticket / first message / cookie + Origin; close 1008'], ['Broadcast', 'Concurrent sends, drop dead sockets'], ['Many workers', 'Redis pub/sub fan-out'], ['Clients', 'Reconnect with backoff; server pings']],
      c: ['tip', 'Next: streaming responses and Server-Sent Events.'],
      o: { note: { t: 'Push changes instantly, to the right users, across all workers.' } }, m: ['0 polls', '~50 ms', '0%', 'no'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" redis
import asyncio
import json
import secrets
import time
from collections import defaultdict
from contextlib import asynccontextmanager

import redis.asyncio as redis
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, status
from pydantic import BaseModel, Field, ValidationError

class Location(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)

TICKETS: dict[str, tuple[int, float]] = {}        # ticket → (user_id, expires); Redis in real life
ORDER_OWNERS = {81: {7, 99}}                       # order → users allowed to watch (customer, driver)

class Manager:
    def __init__(self) -> None:
        self.rooms: dict[str, set[WebSocket]] = defaultdict(set)
    async def send_local(self, room: str, payload: str) -> None:
        dead = []
        async def send(ws: WebSocket):
            try:
                await ws.send_text(payload)
            except Exception:
                dead.append(ws)
        await asyncio.gather(*(send(ws) for ws in list(self.rooms[room])))
        for ws in dead:
            self.rooms[room].discard(ws)

manager = Manager()
r = redis.Redis()

async def relay() -> None:                         # every worker forwards Redis messages locally
    pubsub = r.pubsub()
    await pubsub.psubscribe("order:*")
    async for msg in pubsub.listen():
        if msg["type"] == "pmessage":
            await manager.send_local(msg["channel"].decode(), msg["data"].decode())

@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(relay())
    yield
    task.cancel()

app = FastAPI(lifespan=lifespan)

@app.post("/ws-ticket")
def ws_ticket() -> dict:                           # protect with your normal bearer auth
    user_id = 7
    t = secrets.token_urlsafe(24)
    TICKETS[t] = (user_id, time.time() + 30)
    return {"ticket": t, "expires_in": 30}

@app.websocket("/ws/orders/{order_id}")
async def track(ws: WebSocket, order_id: int, ticket: str = "") -> None:
    user_id, exp = TICKETS.pop(ticket, (None, 0))   # single use
    if user_id is None or exp < time.time() or user_id not in ORDER_OWNERS.get(order_id, set()):
        await ws.close(code=status.WS_1008_POLICY_VIOLATION)
        return
    await ws.accept()
    room = f"order:{order_id}"
    manager.rooms[room].add(ws)
    try:
        while True:
            try:
                loc = Location.model_validate(await ws.receive_json())
            except ValidationError as e:
                await ws.send_json({"error": e.errors(include_url=False)})
                continue
            await r.publish(room, json.dumps({"order": order_id, **loc.model_dump()}))
    except WebSocketDisconnect:
        manager.rooms[room].discard(ws)

# JS: const t = (await (await fetch("/ws-ticket", {method: "POST", headers})).json()).ticket
#     const ws = new WebSocket(\`wss://api.example.com/ws/orders/81?ticket=\${t}\`)` },
  quiz: [
    ['How should a FastAPI WebSocket handler notice a client went away?', ['Poll ws.closed', 'Catch WebSocketDisconnect from receive_*', 'It cannot'], 1, 'receive raises WebSocketDisconnect.'],
    ['Why do customers on worker 3 miss updates published on worker 1 with an in-memory manager?', ['WebSockets are one-way', 'Each worker has its own registry; you need a shared broker like Redis pub/sub', 'Browsers block it'], 1, 'In-memory state is per process.'],
    ['Why use a short-lived single-use ticket in the WebSocket URL?', ['URLs are encrypted', 'Browsers cannot set Authorization headers on WebSockets, and a used, expired ticket is harmless if logged', 'It is faster'], 1, 'It authenticates without long-lived secrets in URLs.'],
  ],
},

'streaming-sse': {
  min: 15,
  learn: ['Stream large or slow responses with StreamingResponse', 'Implement Server-Sent Events (SSE) for live updates', 'Stream LLM tokens to clients as they are generated', 'Handle client disconnects and cancellations', 'Configure proxies so streams are not buffered', 'Choose between SSE, WebSockets and polling'],
  met: ['Time to first byte', 'Memory per export', 'Wasted work after disconnect', 'Proxy buffering'],
  nodes: {
    client: { k: 'user', x: 100, y: 130, n: 1, l: 'Browser', sub: 'EventSource / fetch' },
    proxy: { x: 360, y: 130, l: 'nginx', i: 'shield', sub: 'proxy_buffering', w: 170 },
    ep: { x: 620, y: 130, l: 'StreamingResponse', i: 'route', sub: 'async generator', w: 220 },
    src: { x: 880, y: 130, l: 'LLM / DB cursor', i: 'llm', sub: 'produces chunks', w: 180 },
    chunks: { k: 'chips', x: 620, y: 300, w: 300, l: 'CHUNKS', c: ['data: The', 'data: answer', 'data: is…', 'event: done'] },
    note: { k: 'text', x: 420, y: 440, w: 640, l: 'STREAM', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'All at once', h: 'Waiting for the whole answer',
      p: ['Mei’s AI assistant endpoint calls an LLM that generates 600 tokens over 12 seconds, collects the full text, and returns it. Users stare at a spinner for 12 s and many give up. Her CSV export endpoint builds a 900 MB string in memory before sending, and the worker is OOM-killed on big accounts.', 'Both responses are produced gradually. They should be *sent* gradually.'],
      c: ['key', 'If data is produced over time, send it as it is produced.'],
      show: ['client', 'ep', 'src', 'note'], o: { ep: { s: 'bad', sub: 'buffers everything' }, note: { t: 'TTFB 12 s for the assistant · export: 900 MB in RAM → OOMKilled' } }, f: [['src', 'ep', 'good', 'tokens'], ['ep', 'client', 'bad', 'after 12 s']], m: ['!12 s', '!900 MB', '?', '?'] },
    { tag: 'SOLUTION', n: 'StreamingResponse', h: 'StreamingResponse with a generator',
      p: ['`StreamingResponse(gen(), media_type="text/csv")` sends each chunk the generator yields as soon as it is produced, using chunked transfer encoding. For the export: iterate a server-side database cursor (`yield_per(1000)` / `stream_scalars`), yield CSV lines, and memory stays flat no matter how many rows.', 'Async generators work best (`async def gen(): async for row in ...: yield line`); sync generators are run in a threadpool. Set `Content-Disposition: attachment; filename=orders.csv` for downloads.'],
      c: ['tip', 'Stream big exports from a cursor: constant memory, first bytes in milliseconds.'],
      add: ['chunks'], o: { ep: { s: 'good', sub: 'yields chunks' }, chunks: { c: ['id,total', '1,30.00', '2,99.00', '…'] }, note: { t: 'StreamingResponse(csv_rows(db), media_type="text/csv") → memory flat at ~20 MB' } }, f: [['src', 'ep', 'good', 'rows'], ['ep', 'client', 'good', 'chunk by chunk']], d: ['+ First byte immediately', '+ Constant memory for any size'], m: ['+50 ms', '+20 MB', '?', '?'] },
    { tag: 'CONCEPT', n: 'SSE', h: 'Server-Sent Events: a simple push protocol',
      p: ['**SSE** is a text format over a normal HTTP response with `Content-Type: text/event-stream`. Each event is lines like `event: token`, `data: {"text": "Hel"}`, `id: 42`, ended by a blank line. Browsers consume it with `EventSource`, which reconnects automatically and sends `Last-Event-ID` so the server can resume.', 'It is one-way (server → client), works through ordinary HTTP infrastructure, and is what most LLM APIs use to stream tokens.'],
      c: ['key', 'SSE = one long HTTP response of `data:` lines. One-way, auto-reconnect, proxy-friendly.'],
      o: { chunks: { c: ['event: token', 'data: {"t":"The"}', '', 'event: done'] }, note: { t: 'HTTP/1.1 200 · content-type: text/event-stream\\n\\nevent: token\\ndata: {"t": "The"}\\n\\n' } } },
    { tag: 'SOLUTION', n: 'Token streaming', h: 'Streaming LLM tokens with SSE',
      p: ['The endpoint calls the model with streaming enabled and yields an SSE event per chunk: `yield f"event: token\\ndata: {json.dumps({‘t’: text})}\\n\\n"`. At the end it yields `event: done` with usage data. The user sees the first words after ~300 ms instead of 12 s, which changes how fast the product feels even though total time is the same.', 'Recent FastAPI versions also include an `EventSourceResponse` helper and libraries like sse-starlette add keep-alive pings, but a plain `StreamingResponse` with correctly formatted strings works everywhere.'],
      c: ['tip', 'Send periodic comment lines (`: ping`) during long gaps so proxies do not close idle streams.'],
      o: { src: { s: 'good', sub: 'stream=True' }, chunks: { c: ['data: The', 'data: answer', 'data: is…', 'event: done'], hl: [0, 1, 2] }, note: { t: 'first token at 300 ms · full answer at 12 s · user reads along' } }, f: [['src', 'ep', 'good', 'tokens'], ['ep', 'client', 'good', 'SSE events']], m: ['+300 ms', '20 MB', '?', '?'] },
    { tag: 'PROBLEM', n: 'Disconnects', h: 'The user left; the model kept generating',
      p: ['Users close the tab mid-answer. The server keeps streaming into a dead connection: the generator continues, the LLM keeps generating (and billing) 600 tokens nobody reads. With many users, this is real money and capacity.', 'When the client disconnects, Starlette stops iterating the generator: the next `yield` or the response write raises (the generator is cancelled with `asyncio.CancelledError`). But code that runs between yields for a long time, or detached tasks, keep running.'],
      c: ['warn', 'Abandoned streams can keep expensive upstream work alive. Make cancellation propagate.'],
      o: { src: { s: 'bad', sub: 'still generating' }, client: { s: 'dim', sub: 'tab closed' }, note: { t: 'client gone at 2 s · LLM generated until 12 s · 80% of tokens wasted' } }, m: ['300 ms', '20 MB', '!80%', '?'] },
    { tag: 'SOLUTION', n: 'Cancel', h: 'Stop upstream work when the client leaves',
      p: ['Keep the upstream call inside the generator (not a detached task), so cancellation of the generator closes the upstream stream too: `async with client.messages.stream(...) as stream: async for text in stream.text_stream: yield ...`. Wrap it in `try/finally` to log and release resources, and check `await request.is_disconnected()` inside long loops that do work between yields.', 'Never swallow `asyncio.CancelledError`; let it propagate after cleanup.'],
      c: ['key', 'Upstream stream inside the generator + try/finally = disconnect stops the spend.'],
      o: { src: { s: 'good', sub: 'closed on disconnect' }, note: { t: 'try: async for text in stream: yield sse(text) finally: log("stream closed")  # cancel propagates' } }, m: ['300 ms', '20 MB', '+~0%', '?'] },
    { tag: 'PROBLEM', n: 'Buffering', h: 'The proxy that waits for everything',
      p: ['In production, streaming “stops working”: tokens arrive all at once after 12 s. nginx buffers upstream responses by default; some CDNs and compression middleware (GZip) also buffer. The app streams correctly; the infrastructure collects.', 'Fix it per route: send `X-Accel-Buffering: no` (nginx honours it), `Cache-Control: no-cache`, disable compression for `text/event-stream`, and raise proxy read timeouts for long streams.'],
      c: ['warn', 'If streaming works locally but not in production, suspect proxy buffering or compression.'],
      add: ['proxy'], o: { proxy: { s: 'good', sub: 'X-Accel-Buffering: no' }, note: { t: 'headers: Cache-Control: no-cache · X-Accel-Buffering: no · nginx proxy_read_timeout 300s' } }, f: [['src', 'ep', 'good', ''], ['ep', 'proxy', 'good', 'stream'], ['proxy', 'client', 'good', 'unbuffered']], m: ['300 ms', '20 MB', '~0%', '+fixed'] },
    { tag: 'TRADE-OFF', n: 'Choosing', h: 'Trade-off: SSE, WebSockets or polling?',
      p: ['**SSE**: server → client only, simple, automatic reconnect, works with HTTP/2 multiplexing, ideal for notifications, progress and token streams. **WebSockets**: two-way and binary, more infrastructure and code. **Polling**: simplest, fine for rare updates. With HTTP/1.1, browsers limit ~6 connections per domain, so many SSE tabs can exhaust them; HTTP/2 removes that limit.', 'For SSE in browsers with auth headers, `EventSource` cannot set headers; use cookies or `fetch()` with a streaming reader.'],
      c: ['tip', 'Need headers on an SSE request from the browser? Use fetch + ReadableStream instead of EventSource.'],
      o: { note: { t: 'one-way live → SSE · two-way → WebSocket · rare → polling · big file → StreamingResponse' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: streaming and SSE',
      table: [['Tool', 'Use'], ['`StreamingResponse(gen)`', 'Send chunks as produced'], ['Cursor streaming', 'Constant-memory exports'], ['SSE format', '`event:` / `data:` / `id:` lines + blank line'], ['LLM tokens', 'One SSE event per chunk, then done'], ['Disconnects', 'Upstream inside generator; try/finally'], ['Proxies', '`X-Accel-Buffering: no`, no gzip, long timeouts'], ['Keep-alive', '`: ping` comments']],
      c: ['tip', 'Next: file uploads and downloads.'],
      o: { note: { t: 'Start sending early; stop working when nobody listens.' } }, m: ['300 ms', '20 MB', '~0%', 'fixed'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" anthropic
import asyncio
import csv
import io
import json
from collections.abc import AsyncIterator

from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse

app = FastAPI()
SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}

def sse(data: dict, event: str | None = None) -> str:
    return (f"event: {event}\\n" if event else "") + f"data: {json.dumps(data)}\\n\\n"

async def fake_rows() -> AsyncIterator[tuple]:
    for i in range(1, 100_001):                    # stands in for a DB cursor (stream_scalars)
        yield (i, f"customer-{i}", f"{i * 1.5:.2f}")
        if i % 1000 == 0:
            await asyncio.sleep(0)

@app.get("/exports/orders.csv")
async def export_orders() -> StreamingResponse:
    async def gen() -> AsyncIterator[str]:
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(["id", "customer", "total"])
        async for row in fake_rows():
            w.writerow(row)
            if buf.tell() > 64_000:                # flush ~64 KB chunks
                yield buf.getvalue(); buf.seek(0); buf.truncate()
        yield buf.getvalue()
    return StreamingResponse(gen(), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=orders.csv"})

@app.get("/assistant/stream")
async def assistant(q: str, request: Request) -> StreamingResponse:
    async def gen() -> AsyncIterator[str]:
        try:
            # Real LLM: async with client.messages.stream(model=..., max_tokens=1024,
            #     messages=[{"role": "user", "content": q}]) as stream:
            #     async for text in stream.text_stream: yield sse({"t": text}, "token")
            for word in f"Here is an answer about {q}, streamed word by word.".split():
                if await request.is_disconnected():
                    break
                yield sse({"t": word + " "}, "token")
                await asyncio.sleep(0.15)
            yield sse({"usage": {"output_tokens": 12}}, "done")
        finally:
            print("stream closed")                 # runs on completion AND on disconnect
    return StreamingResponse(gen(), media_type="text/event-stream", headers=SSE_HEADERS)

# Browser:
# const es = new EventSource("/assistant/stream?q=fastapi")
# es.addEventListener("token", e => out.textContent += JSON.parse(e.data).t)
# es.addEventListener("done", () => es.close())` },
  quiz: [
    ['How do you export 10 million rows without loading them into memory?', ['Return a big list', 'StreamingResponse over a database cursor', 'Increase worker RAM'], 1, 'Stream chunks as rows are read.'],
    ['What ends an SSE event?', ['A comma', 'A blank line', 'A closing tag'], 1, 'Events are lines terminated by an empty line.'],
    ['Streaming works locally but arrives all at once in production. Likely cause?', ['Python version', 'Proxy buffering or compression', 'Pydantic'], 1, 'Send X-Accel-Buffering: no and avoid gzip for event streams.'],
  ],
},

'file-uploads': {
  min: 15,
  learn: ['Accept files with UploadFile and multipart forms', 'Enforce size limits without reading everything into memory', 'Store files in object storage instead of local disks', 'Use presigned URLs for direct uploads and downloads', 'Serve files with FileResponse safely', 'Process uploaded files asynchronously'],
  met: ['Memory per upload', 'Files lost on redeploy', 'API bandwidth', 'Unsafe files served'],
  nodes: {
    client: { k: 'user', x: 100, y: 120, n: 1, l: 'Client', sub: 'uploads a 300 MB video' },
    api: { x: 400, y: 120, l: 'POST /uploads', i: 'code', sub: 'UploadFile', w: 190 },
    disk: { k: 'db', x: 400, y: 300, l: 'Pod local disk', i: 'folder', sub: 'ephemeral', w: 190 },
    s3: { k: 'db', x: 760, y: 120, l: 'Object storage', i: 'db', sub: 'S3 / GCS / R2', w: 210 },
    worker: { x: 760, y: 300, l: 'Worker', i: 'gear', sub: 'scan, thumbnail', w: 170 },
    note: { k: 'text', x: 450, y: 440, w: 640, l: 'UPLOAD', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Upload endpoint', h: 'A naive upload endpoint',
      p: ['Mei’s first upload endpoint declares `file: bytes = File()`, reads the whole upload into memory, and writes it to `./uploads/` on the pod. A user uploads a 300 MB video: the worker’s memory jumps by 300 MB, a few concurrent uploads OOM-kill it, and after the next deploy every uploaded file is gone because the container filesystem was ephemeral.', 'Uploads need streaming, limits, durable storage, and ideally should not pass through the API at all.'],
      c: ['warn', '`bytes = File()` loads the entire file into memory. Avoid it for anything but tiny files.'],
      show: ['client', 'api', 'disk', 'note'], o: { api: { s: 'bad', sub: '300 MB in RAM' }, disk: { s: 'bad', sub: 'wiped on deploy' }, note: { t: 'file: bytes = File()  → 300 MB in memory · ./uploads/ lost on redeploy' } }, f: [['client', 'api', 'acc2', 'multipart'], ['api', 'disk', 'bad', 'write']], m: ['!300 MB', '!all', '!300 MB', '?'] },
    { tag: 'SOLUTION', n: 'UploadFile', h: 'UploadFile: spooled, streamable',
      p: ['`file: UploadFile` (requires `python-multipart`) gives a file-like object backed by a `SpooledTemporaryFile`: small uploads stay in memory, larger ones spill to a temp file on disk. You get `file.filename`, `file.content_type`, `file.size` and async methods `await file.read(n)`, `await file.seek(0)`. Multiple files: `files: list[UploadFile]`; extra fields come as `Form()` parameters in the same multipart request.', 'Read in chunks (`while chunk := await file.read(1024 * 1024)`) to copy or hash without holding the whole file.'],
      c: ['tip', 'Use `UploadFile` and chunked reads; it never needs the whole file in RAM.'],
      o: { api: { s: 'good', sub: 'UploadFile, 1 MB chunks' }, note: { t: 'async def upload(file: UploadFile, title: Annotated[str, Form()]): while chunk := await file.read(1 << 20): ...' } }, m: ['+1 MB', 'all', '300 MB', '?'] },
    { tag: 'SOLUTION', n: 'Size limits', h: 'Enforce limits early',
      p: ['Set a hard limit at the proxy (nginx `client_max_body_size 50m`), which rejects oversized bodies before they reach Python. In the app, count bytes while reading chunks and stop with **413 Content Too Large** once the limit is crossed; `Content-Length` can be missing or false, so do not rely on it alone.', 'Also limit the number of files per request and the number of form fields, and validate type by content (magic bytes), as the input-security lesson showed.'],
      c: ['key', 'Limit at the proxy, count while streaming in the app, return 413.'],
      o: { note: { t: 'nginx client_max_body_size 50m · app: if total > LIMIT: raise HTTPException(413)' } } },
    { tag: 'SOLUTION', n: 'Object storage', h: 'Durable storage: object storage',
      p: ['Store files in **object storage** (S3, GCS, Azure Blob, Cloudflare R2, MinIO locally): durable, cheap, shared by all pods, with lifecycle rules and versioning. Use a server-generated key (`uploads/{user_id}/{uuid}.mp4`), keep metadata (owner, original name, size, content type, checksum, status) in your database.', 'Stream the upload to storage with a multipart upload (e.g. `aioboto3` / `boto3` `upload_fileobj`, run in a thread for the sync client) instead of saving to local disk first.'],
      c: ['tip', 'Pods are cattle: never keep user files on a container’s local filesystem.'],
      add: ['s3'], o: { s3: { s: 'good' }, disk: { s: 'dim' }, note: { t: 'key = uploads/42/7c1e…mp4 · DB row: owner, name, size, sha256, status=uploaded' } }, f: [['client', 'api', 'acc2', 'multipart'], ['api', 's3', 'good', 'stream']], m: ['1 MB', '+0', '300 MB', '?'] },
    { tag: 'SOLUTION', n: 'Presigned', h: 'Presigned URLs: uploads that bypass the API',
      p: ['Even streamed, a 300 MB upload ties up an API worker connection for minutes. Better: the client asks `POST /uploads` for permission, the API checks auth and quota, creates a DB row with status `pending`, and returns a **presigned URL** (or presigned POST with size and content-type conditions) valid for 10 minutes. The client uploads **directly** to object storage. Storage notifies you (event) or the client calls `POST /uploads/{id}/complete`, and you verify the object exists and its size.', 'Downloads work the same way: authorise in the API, then redirect (307) to a short-lived presigned GET URL.'],
      c: ['key', 'API authorises; storage carries the bytes. Presigned URLs keep big transfers off your workers.'],
      o: { api: { sub: 'issues presigned URL' }, note: { t: 'POST /uploads → {"upload_url": "https://bucket.s3…&X-Amz-Signature=…", "expires_in": 600} → client PUTs directly' } }, f: [['client', 'api', 'acc2', 'ask'], ['api', 'client', 'good', 'presigned URL'], ['client', 's3', 'good', 'PUT directly']], d: ['+ No upload bytes through the API', '+ Size and type enforced by the signature'], m: ['+0', '0', '+0', '?'] },
    { tag: 'SOLUTION', n: 'Processing', h: 'Process files asynchronously',
      p: ['After upload, enqueue a job: virus scan, validate the real content type, generate thumbnails or transcode, extract text. The file’s status moves `pending → processing → ready` (or `rejected`). Only `ready` files are served or used, so a malicious or broken file never reaches other users.', 'Keep processing in workers with resource limits; image and video libraries have had many security bugs, so isolate them.'],
      c: ['tip', 'Never serve an uploaded file until it has been scanned and validated.'],
      add: ['worker'], o: { worker: { s: 'good', sub: 'scan + thumbnail' }, note: { t: 'status: pending → processing → ready (or rejected: "not a valid MP4")' } }, f: [['s3', 'worker', 'good', 'event / job'], ['worker', 's3', 'good', 'thumbnail']], m: ['0', '0', '0', '+scanned'] },
    { tag: 'SOLUTION', n: 'Serving', h: 'Serving files safely',
      p: ['For files on disk, `FileResponse(path, filename="report.pdf")` streams efficiently and sets `Content-Disposition` and `Content-Length`. For user-uploaded content, always: check ownership first, send `Content-Disposition: attachment` for anything that could be HTML/SVG, `X-Content-Type-Options: nosniff`, and the content type you validated, not the one the uploader claimed.', 'Ideally serve user content from a separate domain (e.g. `usercontent.example.net`) so an uploaded HTML file can never run scripts on your main origin.'],
      c: ['warn', 'An uploaded SVG or HTML served inline from your domain is stored XSS.'],
      o: { note: { t: 'Content-Disposition: attachment; filename="report.pdf" · X-Content-Type-Options: nosniff · separate user-content domain' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: files',
      table: [['Need', 'Tool'], ['Receive files', '`UploadFile`, chunked reads'], ['Extra fields', '`Form()` in the same multipart request'], ['Limits', 'Proxy max body + byte counting → 413'], ['Storage', 'Object storage, server-generated keys'], ['Big files', 'Presigned upload/download URLs'], ['Processing', 'Queue: scan, validate, thumbnails'], ['Serving', 'Owner check, attachment, nosniff, separate domain']],
      c: ['tip', 'Next module: testing.'],
      o: { note: { t: 'Authorise in the API, move bytes through storage, process in workers.' } }, m: ['0', '0', '0', 'scanned'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" boto3
import hashlib
import uuid
from typing import Annotated

import anyio
import boto3
from fastapi import FastAPI, Form, HTTPException, UploadFile
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field

BUCKET = "acme-uploads"
MAX_BYTES = 50 * 1024 * 1024
s3 = boto3.client("s3")                         # credentials from the environment / IAM role
FILES: dict[str, dict] = {}                      # metadata table in real life

app = FastAPI()

@app.post("/files", status_code=201)             # small files through the API
async def upload(file: UploadFile, title: Annotated[str, Form(max_length=200)]) -> dict:
    file_id = uuid.uuid4().hex
    key = f"uploads/{file_id}"
    digest, total = hashlib.sha256(), 0
    while chunk := await file.read(1024 * 1024):
        total += len(chunk)
        if total > MAX_BYTES:
            raise HTTPException(413, "File too large")
        digest.update(chunk)
    await file.seek(0)
    await anyio.to_thread.run_sync(lambda: s3.upload_fileobj(file.file, BUCKET, key))   # sync SDK off the loop
    FILES[file_id] = {"key": key, "title": title, "name": file.filename, "size": total,
                      "sha256": digest.hexdigest(), "status": "processing"}
    return {"id": file_id, "size": total}

class UploadRequest(BaseModel):
    filename: str = Field(max_length=200)
    size: int = Field(gt=0, le=2 * 1024**3)      # up to 2 GB direct to storage
    content_type: str = Field(pattern=r"^(video/mp4|image/png|image/jpeg|application/pdf)$")

@app.post("/uploads")                            # big files: presigned direct upload
def start_upload(body: UploadRequest) -> dict:
    file_id = uuid.uuid4().hex
    key = f"uploads/{file_id}"
    post = s3.generate_presigned_post(
        BUCKET, key, Fields={"Content-Type": body.content_type},
        Conditions=[{"Content-Type": body.content_type}, ["content-length-range", 1, body.size]],
        ExpiresIn=600)
    FILES[file_id] = {"key": key, "name": body.filename, "status": "pending"}
    return {"id": file_id, "upload": post, "complete_url": f"/uploads/{file_id}/complete"}

@app.post("/uploads/{file_id}/complete")
def complete(file_id: str) -> dict:
    meta = FILES.get(file_id)
    if not meta:
        raise HTTPException(404, "Unknown upload")
    head = s3.head_object(Bucket=BUCKET, Key=meta["key"])   # verify it really arrived
    meta.update(size=head["ContentLength"], status="processing")   # enqueue scan/thumbnail job here
    return {"id": file_id, "status": meta["status"]}

@app.get("/files/{file_id}/download")
def download(file_id: str) -> RedirectResponse:
    meta = FILES.get(file_id)                    # + ownership check in real code
    if not meta or meta["status"] != "ready":
        raise HTTPException(404, "Not found")
    url = s3.generate_presigned_url("get_object", ExpiresIn=300, Params={
        "Bucket": BUCKET, "Key": meta["key"],
        "ResponseContentDisposition": f'attachment; filename="{meta["name"]}"'})
    return RedirectResponse(url, status_code=307)` },
  quiz: [
    ['Why prefer `UploadFile` over `bytes = File()`?', ['It is shorter', 'It spools to disk and supports chunked reads instead of loading everything into memory', 'It validates virus signatures'], 1, 'bytes loads the whole upload into RAM.'],
    ['What does a presigned upload URL achieve?', ['Encrypts the file', 'Lets the client upload directly to storage after the API authorises it', 'Makes files public'], 1, 'Big transfers bypass your API workers.'],
    ['Why store uploads in object storage rather than the pod’s disk?', ['Disks are slow', 'Container disks are ephemeral and not shared across pods', 'FastAPI cannot write files'], 1, 'Files would vanish on redeploy and be invisible to other pods.'],
  ],
},
};
