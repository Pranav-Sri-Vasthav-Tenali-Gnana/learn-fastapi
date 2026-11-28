// Module 01 · Python for APIs (detailed)
export default {
'type-hints': {
  min: 14,
  learn: ['Read and write Python type hints fluently', 'Use unions, Optional, list[...] and dict[...] correctly', 'Understand that Python ignores hints at runtime but tools do not', 'Use Annotated to attach metadata to a type', 'See how FastAPI turns hints into parsing, validation and docs', 'Catch bugs before running code with a type checker'],
  met: ['Bugs found before run', 'Hand-written checks', 'Docs in sync', 'Editor help'],
  nodes: {
    dev: { k: 'user', x: 100, y: 90, n: 1, l: 'Developer', sub: 'writes the handler' },
    fn: { x: 380, y: 90, l: 'def get_order(...)', i: 'code', sub: 'no hints yet', w: 250 },
    checker: { x: 720, y: 90, l: 'mypy / pyright', i: 'check', sub: 'static checker', w: 200 },
    editor: { x: 880, y: 230, l: 'Editor', i: 'eye', sub: 'autocomplete', w: 150 },
    fa: { x: 380, y: 260, l: 'FastAPI', i: 'bolt', sub: 'reads hints at startup', w: 230 },
    pyd: { x: 140, y: 300, l: 'Pydantic', i: 'filter', sub: 'converts + validates', w: 190 },
    docs: { k: 'doc', x: 650, y: 330, l: 'OpenAPI schema', i: 'doc', sub: '/docs', w: 200 },
    client: { k: 'user', x: 870, y: 420, n: 2, l: 'API clients', sub: 'send requests' },
    note: { k: 'text', x: 330, y: 445, w: 470, l: 'CODE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Untyped handler', h: 'A handler with no types',
      p: ['Meet Ravi’s first endpoint: `def get_order(order_id, include_items=False)`. It looks harmless. But every caller has to guess: is `order_id` an int, a string, a UUID? Is `include_items` a real boolean or the string `"false"` from a query string, which Python treats as truthy because it is a non-empty string?', 'Because nothing is declared, Ravi writes the conversions by hand: `int(request.args["order_id"])`, a `try/except ValueError`, a check that it is positive, a manual `if include_items in ("1", "true", "yes")`. Every endpoint repeats this, slightly differently, and the API documentation is a wiki page that was last updated three months ago.'],
      c: ['key', 'Untyped code pushes the question “what is this value?” onto every reader, every caller and every hand-written check.'],
      show: ['dev', 'fn', 'client', 'note'], o: { fn: { s: 'hot' }, note: { t: 'def get_order(order_id, include_items=False): order_id = int(raw) ... if include_items in ("1", "true") ...' } }, f: [['client', 'fn', 'bad', '"42", "false"']], m: ['!0', '!12 lines', '!stale wiki', '!none'] },
    { tag: 'PROBLEM', n: 'Runtime surprises', h: 'The bug that only shows up in production',
      p: ['A mobile client sends `include_items=false`. Ravi’s code does `if include_items:` and, because `"false"` is a non-empty string, returns every line item of a 4,000-item order. Response time jumps from 40 ms to 3 s. Another caller sends `order_id=abc`; the `int()` call raises, and since nobody caught it in that one endpoint, the client gets a 500 instead of a clear 400-class error.', 'None of these bugs is hard. They are just invisible until a real request hits them, because Python is dynamically typed: values carry types at runtime, but variables and parameters do not promise anything.'],
      c: ['warn', 'In Python `bool("false")` is `True`. Query strings and headers always arrive as text, so “boolean” inputs need real parsing.'],
      o: { fn: { s: 'bad', sub: '"false" is truthy → 4,000 items' }, client: { s: 'bad' }, note: { t: 'if include_items:  # "false" → True!   int("abc") → ValueError → 500' } }, f: [['client', 'fn', 'bad', 'include_items=false']], m: ['!0', '!12 lines', '!stale wiki', '!none'] },
    { tag: 'CONCEPT', n: 'Type hints', h: 'Type hints: a promise written in the signature',
      p: ['A type hint (PEP 484) annotates a variable, parameter or return value: `def get_order(order_id: int, include_items: bool = False) -> Order:`. Now the signature *says* what it accepts and returns. Modern syntax (Python 3.10+) is concise: `list[int]`, `dict[str, float]`, `int | None` instead of `Optional[int]`, `str | int` instead of `Union[str, int]`.', 'Crucially, the Python interpreter does **not** enforce hints. `get_order("abc")` still runs. Hints are stored as metadata in `get_order.__annotations__` and read by tools: static checkers (mypy, pyright), editors, and libraries such as Pydantic and FastAPI that decide to act on them at runtime.'],
      c: ['key', 'Hints are metadata, not enforcement. Their power comes from the tools that read them.'],
      o: { fn: { s: 'good', l: 'get_order(order_id: int,\ninclude_items: bool) -> Order', sub: 'typed signature' }, client: { s: '' }, note: { t: 'def get_order(order_id: int, include_items: bool = False) -> Order: ...   get_order.__annotations__ → {order_id: int, include_items: bool, return: Order}' } }, f: [], d: ['+ Signature documents its inputs and output', '+ Modern syntax: list[int], int | None'] },
    { tag: 'SOLUTION', n: 'Static checking', h: 'Catch mistakes before running anything',
      p: ['Run `mypy app/` or let pyright run inside VS Code. With hints in place, the checker flags `get_order("abc")` (str is not int), a function that forgets to return an `Order` on one branch, `order.totl` (typo, no such attribute), and calling `.upper()` on a value that might be `None`. These are found in seconds, on the developer’s machine, not in production logs.', 'Editors use the same information for autocomplete and inline errors, which is where most developers feel the benefit first: type `order.` and the editor lists the real fields.'],
      c: ['tip', 'Add `mypy --strict` (or pyright in strict mode) to CI once the codebase is mostly typed. Turn it on per module if you are migrating.'],
      add: ['checker', 'editor'], o: { checker: { s: 'good', sub: '3 errors found' }, editor: { s: 'good' }, note: { t: 'error: Argument 1 to "get_order" has incompatible type "str"; expected "int"  ·  error: Item "None" of "Order | None" has no attribute "total"' } }, f: [['fn', 'checker', 'good', 'analyse'], ['checker', 'editor', 'good', 'inline errors']], d: ['+ Type errors found before running', '+ Autocomplete knows every field'], m: ['+3', '!12 lines', '!stale wiki', '+full'] },
    { tag: 'CONCEPT', n: 'Optional & unions', h: 'None is a value you must plan for',
      p: ['`int | None` means “an int, or None”. It is the honest type for things that may be missing: an optional query parameter, a lookup that may find nothing (`def find_user(email: str) -> User | None`). The checker then forces callers to handle `None` before using the value, which eliminates a whole class of `AttributeError: NoneType has no attribute ...` bugs.', 'Note the difference between *optional* (may be omitted, has a default) and *nullable* (may be `None`). `limit: int = 10` is optional but never None; `q: str | None = None` is both. FastAPI and Pydantic follow exactly this rule: a parameter is required unless it has a default.'],
      c: ['key', 'Required vs optional is decided by the default value, not by `| None`. `x: int | None` with no default is still required.'],
      o: { note: { t: 'q: str | None = None   # optional + nullable   ·   limit: int = 10   # optional, never None   ·   order_id: int   # required' } } },
    { tag: 'CONCEPT', n: 'Annotated', h: 'Annotated: a type plus extra metadata',
      p: ['`typing.Annotated[T, x, y]` means “type T, and here is some metadata x and y that tools may use”. Python and type checkers treat it as plain `T`; libraries look inside for the metadata. FastAPI uses this heavily: `limit: Annotated[int, Query(ge=1, le=100)] = 10` says “an int from the query string, between 1 and 100, default 10”.', 'Because the metadata lives in the type, you can name and reuse it: `PageSize = Annotated[int, Query(ge=1, le=100)]`, then write `limit: PageSize = 20` in every list endpoint. The same pattern powers dependency injection later (`DB = Annotated[Session, Depends(get_db)]`).'],
      c: ['tip', 'Prefer the `Annotated` style in new FastAPI code: the default value stays a real default, and aliases remove repetition.'],
      o: { fn: { l: 'limit: Annotated[int,\nQuery(ge=1, le=100)] = 10', sub: 'type + metadata' }, note: { t: 'PageSize = Annotated[int, Query(ge=1, le=100)]   →   def list_orders(limit: PageSize = 20): ...' } } },
    { tag: 'SOLUTION', n: 'FastAPI reads hints', h: 'FastAPI turns hints into parsing, validation and docs',
      p: ['When the app starts, FastAPI inspects each endpoint’s signature. `order_id: int` in the path means: take the path segment, convert it to int, reject it with a 422 if conversion fails. `include_items: bool = False` means: read the query string and parse `true/false/1/0/yes/no/on/off` correctly, so `"false"` becomes `False`. A Pydantic model parameter means: read the JSON body and validate it.', 'The same declarations produce the OpenAPI schema and the `/docs` page, so documentation cannot drift from the code. The twelve lines of hand-written conversion disappear, and so do the two production bugs.'],
      c: ['key', 'In FastAPI the signature *is* the contract: one declaration drives conversion, validation, editor support and documentation.'],
      add: ['fa', 'pyd', 'docs'], o: { fa: { s: 'good' }, pyd: { s: 'good', sub: '"false" → False, "abc" → 422' }, docs: { s: 'good' }, client: { s: 'good' }, note: { t: 'GET /orders/abc → 422 {"detail":[{"type":"int_parsing","loc":["path","order_id"],...}]}   ·   ?include_items=false → False' } }, f: [['client', 'fa', 'acc2', 'request'], ['fa', 'pyd', 'good', 'convert + validate'], ['fa', 'docs', 'good', 'generate'], ['fn', 'fa', 'good', 'signature']], d: ['+ Conversion and validation from the signature', '+ 422 instead of 500 for bad input', '+ Docs generated from the same source', '- Hand-written parsing code'], m: ['+3', '+0 lines', '+generated', '+full'] },
    { tag: 'CASE', n: 'Generics & TypedDict', h: 'Case: richer types for real data',
      p: ['Real APIs return structured things. `list[OrderOut]` describes a list response; `dict[str, int]` a mapping of SKU to quantity; `Literal["asc", "desc"]` a closed set of strings; `datetime`, `UUID`, `Decimal` carry precise meaning that Pydantic will parse from JSON strings. Generic containers can be your own too: `class Page(BaseModel, Generic[T]): items: list[T]; next_cursor: str | None` gives a reusable paginated envelope.', 'Use `TypedDict` or dataclasses for internal structures that never cross the API boundary, and Pydantic models for anything that is parsed from or serialised to JSON. Avoid `Any`: it silently switches the checker off for everything it touches.'],
      c: ['warn', '`Any` spreads. One `Any` return value makes every caller unchecked. Use `object` or a precise type instead.'],
      o: { note: { t: 'Literal["asc","desc"] · UUID · datetime · Decimal · list[OrderOut] · Page[OrderOut] (generic model)' } } },
    { tag: 'TRADE-OFF', n: 'Costs', h: 'Trade-off: what typing costs you',
      p: ['Types are extra syntax, and very dynamic code (decorators that change signatures, heavy metaprogramming) can be awkward to type. Runtime validation also costs CPU: Pydantic v2 is written in Rust and fast, but validating a 5 MB JSON body is still real work. And hints can lie if nothing checks them: an unchecked function annotated `-> int` that returns a string misleads every reader.', 'The practical answer is to type the boundaries strictly (API inputs and outputs, function signatures of public modules), let inference handle local variables, and run a checker in CI so hints stay true.'],
      c: ['tip', 'Type every function signature; let the checker infer locals. That gives most of the value for little noise.'],
      o: { note: { t: 'Type the edges strictly · infer the inside · run the checker in CI so hints stay honest' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: type hints',
      table: [['Syntax', 'Meaning'], ['`x: int`', 'Required int'], ['`x: int = 10`', 'Optional, default 10'], ['`x: str | None = None`', 'Optional and nullable'], ['`list[T]`, `dict[K, V]`', 'Typed containers'], ['`Literal["a", "b"]`', 'Closed set of values'], ['`Annotated[T, meta]`', 'Type plus metadata (Query, Path, Depends)'], ['mypy / pyright', 'Check hints statically'], ['FastAPI + Pydantic', 'Act on hints at runtime']],
      c: ['tip', 'Next: async and await, the other half of what makes FastAPI fast.'],
      o: { note: { t: 'Declare once in the signature → checked, converted, validated, documented.' } }, m: ['3', '0 lines', 'generated', 'full'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" mypy
from datetime import datetime
from typing import Annotated, Literal

from fastapi import FastAPI, Query
from pydantic import BaseModel

app = FastAPI()

class OrderOut(BaseModel):
    id: int
    total: float
    created_at: datetime
    items: list[str] | None = None

PageSize = Annotated[int, Query(ge=1, le=100)]   # reusable typed alias

ORDERS = {42: OrderOut(id=42, total=99.5, created_at=datetime(2026, 1, 5), items=["desk", "lamp"])}

def find_order(order_id: int) -> OrderOut | None:
    return ORDERS.get(order_id)

@app.get("/orders/{order_id}")
def get_order(order_id: int, include_items: bool = False) -> OrderOut:
    order = find_order(order_id)
    if order is None:            # the checker forces this None check
        raise KeyError(order_id)
    return order if include_items else order.model_copy(update={"items": None})

@app.get("/orders")
def list_orders(limit: PageSize = 20, sort: Literal["asc", "desc"] = "desc") -> list[OrderOut]:
    rows = sorted(ORDERS.values(), key=lambda o: o.created_at, reverse=(sort == "desc"))
    return rows[:limit]

# Run:   fastapi dev main.py      then open http://127.0.0.1:8000/docs
# Try:   /orders/42?include_items=false   /orders/abc (422)   /orders?limit=500 (422)
# Check: mypy main.py` },
  quiz: [
    ['What does the Python interpreter do with `def f(x: int)` when called as `f("abc")`?', ['Raises TypeError', 'Runs it anyway; hints are not enforced by Python', 'Converts "abc" to int'], 1, 'Hints are metadata. Checkers and libraries like FastAPI act on them.'],
    ['In FastAPI, what makes a query parameter optional?', ['Writing `| None`', 'Giving it a default value', 'Using Annotated'], 1, '`x: int | None` without a default is still required.'],
    ['Why use `Annotated[int, Query(ge=1, le=100)]`?', ['It is faster', 'It attaches validation metadata to the type and can be reused as an alias', 'Python requires it'], 1, 'The metadata travels with the type, so one alias can be reused everywhere.'],
  ],
},

'async-await': {
  min: 15,
  learn: ['Explain why web servers spend most of their time waiting', 'Describe coroutines, await and the event loop', 'Run I/O concurrently with asyncio.gather', 'Know how FastAPI runs async def vs def endpoints', 'Recognise code that blocks the event loop', 'Choose async or sync for a given endpoint'],
  met: ['Concurrent requests', 'Threads used', 'p50 latency', 'CPU busy'],
  nodes: {
    users: { k: 'user', x: 100, y: 110, n: 4, l: '100 clients', sub: 'concurrent requests' },
    worker: { x: 380, y: 110, l: 'Worker process', i: 'server', sub: 'one thread', w: 210 },
    loop: { x: 380, y: 270, l: 'Event loop', i: 'route', sub: 'schedules coroutines', w: 210 },
    db: { k: 'db', x: 720, y: 110, l: 'Postgres', i: 'db', sub: '20 ms per query', w: 180 },
    api: { x: 720, y: 270, l: 'Payments API', i: 'globe', sub: '150 ms per call', w: 190 },
    pool: { x: 720, y: 410, l: 'Threadpool', i: 'grid', sub: 'for def endpoints', w: 180 },
    tasks: { k: 'chips', x: 140, y: 300, w: 230, l: 'COROUTINES', c: ['req 1: waiting DB', 'req 2: waiting API', 'req 3: running'] },
    note: { k: 'text', x: 330, y: 440, w: 470, l: 'TIMELINE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Mostly waiting', h: 'A request spends most of its life waiting',
      p: ['Ravi’s checkout endpoint does three things: read the cart from Postgres (20 ms), call the payment provider (150 ms), write the order (20 ms). Total: about 190 ms. How much of that is the CPU actually working on Python code? Roughly 2 ms. The other 188 ms the process is idle, waiting for bytes to come back over the network.', 'With a traditional synchronous server, a worker thread is *stuck* for the whole 190 ms. To serve 100 concurrent checkouts you need about 100 threads, each with its own stack memory, and the operating system spends time switching between them.'],
      c: ['key', 'Web APIs are I/O-bound: the bottleneck is waiting on databases and other services, not computing.'],
      show: ['users', 'worker', 'db', 'api', 'note'], o: { worker: { s: 'hot', sub: 'blocked while waiting' }, note: { t: 'Python 2 ms ▏ wait DB 20 ms ▏ wait payments 150 ms ▏ wait DB 20 ms  → 1% CPU, 99% waiting' } }, f: [['users', 'worker', 'acc2', 'checkout'], ['worker', 'db', 'good', '20 ms'], ['worker', 'api', 'good', '150 ms']], m: ['1 per thread', '!100', '190 ms', '!1%'] },
    { tag: 'PROBLEM', n: 'Thread per request', h: 'Threads do not scale with waiting',
      p: ['Ravi’s sync server has 40 threads. At 40 concurrent checkouts every thread is blocked on the payment provider; request 41 queues. A sale starts, 300 users check out at once, and the queue time grows to seconds even though the CPU is 95% idle. Adding threads helps for a while, but each thread costs memory and the GIL means only one runs Python at a time anyway.', 'The problem is not lack of CPU. It is that a blocked thread cannot do anything useful while it waits.'],
      c: ['warn', 'Idle CPU plus a growing request queue is the classic signature of thread starvation in an I/O-bound service.'],
      o: { worker: { s: 'bad', sub: '40/40 threads blocked' }, users: { s: 'bad', l: '300 clients' }, note: { t: 'threads: 40 busy (all waiting) · queue: 260 requests · CPU 5% · p50 2.4 s' } }, m: ['!40 max', '!40', '!2.4 s', '!5%'] },
    { tag: 'CONCEPT', n: 'Coroutines', h: 'Coroutines: functions that can pause',
      p: ['`async def checkout()` defines a **coroutine function**. Calling it does not run it; it returns a coroutine object. Inside it, `await something()` means: start this I/O operation, and *pause me* until it finishes, letting other work run meanwhile. When the result arrives the coroutine resumes exactly where it left off, with all its local variables intact.', 'You can only `await` inside `async def`, and only things that are awaitable: other coroutines, tasks and futures, which async libraries (httpx.AsyncClient, asyncpg, SQLAlchemy AsyncSession, redis.asyncio) return.'],
      c: ['key', '`await` is a voluntary pause point. A coroutine never gets interrupted anywhere else.'],
      add: ['loop', 'tasks'], o: { worker: { s: '', sub: 'one thread' }, users: { s: '', l: '100 clients' }, note: { t: 'async def checkout(): cart = await db.get_cart(...)  # pause here, loop runs others   →  resume with cart' } }, f: [['worker', 'loop', 'good', 'runs']] },
    { tag: 'CONCEPT', n: 'Event loop', h: 'The event loop juggles thousands of waits',
      p: ['The **event loop** is a scheduler running in one thread. It keeps a list of coroutines that are ready to run and a set of sockets it is waiting on (using the OS’s epoll/kqueue). It runs one ready coroutine until that coroutine hits an `await` on I/O, then switches to the next ready one. When a socket becomes readable, the coroutine waiting on it becomes ready again.', 'So one thread can have 1,000 checkouts in flight: 600 waiting on the payment API, 380 waiting on Postgres, and the few that have data being processed one at a time. Memory per waiting request is a few kilobytes instead of a thread stack.'],
      c: ['tip', 'Concurrency (many things in progress) is not parallelism (many things computing at once). asyncio gives concurrency in one thread.'],
      o: { loop: { s: 'good', sub: '1,000 in flight' }, tasks: { c: ['req 1: waiting DB', 'req 2: waiting API', 'req 3: running', 'req 4..1000: waiting'], hl: [2] }, note: { t: 'loop: run req 3 → await → run req 7 → await → socket ready → resume req 1 ...' } }, f: [['loop', 'db', 'good', 'await'], ['loop', 'api', 'good', 'await'], ['users', 'worker', 'acc2', 'requests'], ['worker', 'loop', 'good', '']], m: ['+1,000', '+1', '+190 ms', '+60%'] },
    { tag: 'SOLUTION', n: 'gather', h: 'Do independent waits at the same time',
      p: ['Inside one request, independent I/O can overlap too. Ravi’s product page needs the product (20 ms), its reviews (40 ms) and stock levels from another service (60 ms). Awaiting them one after the other takes 120 ms. `product, reviews, stock = await asyncio.gather(get_product(id), get_reviews(id), get_stock(id))` starts all three and waits for the slowest: about 60 ms.', 'Python 3.11 adds `asyncio.TaskGroup`, which does the same but cancels the siblings if one fails, so you never leave orphan tasks running. Use either when calls do not depend on each other.'],
      c: ['tip', 'Sequential awaits add up; gathered awaits take as long as the slowest one.'],
      o: { note: { t: 'sequential: 20 + 40 + 60 = 120 ms   ·   asyncio.gather(...): max(20, 40, 60) = 60 ms' } }, f: [['loop', 'db', 'good', 'product + reviews'], ['loop', 'api', 'good', 'stock']], d: ['+ Independent calls overlap', '+ Page latency drops from 120 to 60 ms'] },
    { tag: 'CONCEPT', n: 'FastAPI rules', h: 'How FastAPI runs async def and def',
      p: ['FastAPI is built on Starlette and runs under an ASGI server (Uvicorn) with an event loop. An endpoint declared with `async def` runs **directly on the event loop**. An endpoint declared with plain `def` is run **in a threadpool** (AnyIO’s, 40 threads by default) so that its blocking calls do not freeze the loop. Dependencies follow the same rule.', 'This gives a simple decision: if everything you call inside is async (`await` on an async driver or client), use `async def`. If you call blocking libraries (requests, a sync DB driver, boto3, heavy file I/O), use `def` and let FastAPI move it off the loop.'],
      c: ['key', '`async def` = runs on the loop, must not block. `def` = runs in a threadpool, may block.'],
      add: ['pool'], o: { pool: { s: 'good', sub: '40 threads for def' }, note: { t: '@app.get("/a") async def a(): await client.get(...)   ·   @app.get("/b") def b(): requests.get(...)  # threadpool' } }, f: [['loop', 'pool', 'good', 'def endpoints']] },
    { tag: 'PROBLEM', n: 'Blocking the loop', h: 'One blocking call freezes everyone',
      p: ['Ravi “upgrades” an endpoint to `async def` but keeps `requests.post(payment_url)` inside. requests is synchronous: it holds the thread for 150 ms, and that thread is the event loop. For those 150 ms *no other request on this worker makes progress*: health checks time out, WebSocket pings stall, and p50 latency for unrelated endpoints jumps.', 'The same happens with `time.sleep()`, a sync database driver, reading a large file, or a CPU-heavy loop (resizing an image, hashing a password with a high cost factor) inside `async def`.'],
      c: ['warn', 'An `async def` endpoint with a blocking call is worse than a plain `def` endpoint: it blocks the whole worker instead of one thread.'],
      o: { loop: { s: 'bad', sub: 'blocked 150 ms by requests.post' }, tasks: { c: ['req 1: frozen', 'req 2: frozen', 'health: timeout'], bad: [0, 1, 2] }, note: { t: 'async def pay(): requests.post(url)  # ✗ blocks the loop → every request on this worker stalls' } }, f: [['loop', 'api', 'bad', 'blocking call']], m: ['!1 at a time', '1', '!1.8 s', '!3%'] },
    { tag: 'SOLUTION', n: 'Fixes', h: 'Three ways to stop blocking',
      p: ['1) Use an async library: `httpx.AsyncClient` instead of requests, asyncpg / psycopg 3 async / SQLAlchemy AsyncSession instead of sync drivers, `redis.asyncio`, `aiofiles`. 2) If there is no async version, make the endpoint a plain `def`, or wrap only the blocking call: `await asyncio.to_thread(sync_fn, arg)` (or `run_in_threadpool` from Starlette). 3) For CPU-heavy work, use a process pool or a background job queue so it does not compete with request handling at all.', 'After switching to httpx.AsyncClient, Ravi’s worker serves the sale traffic with one thread, p50 back to ~190 ms.'],
      c: ['tip', 'Wrap unavoidable blocking calls with `await asyncio.to_thread(...)`; move CPU-heavy work to processes or a queue.'],
      o: { loop: { s: 'good', sub: 'never blocked' }, tasks: { c: ['req 1: waiting API', 'req 2: waiting DB', 'health: ok'], bad: [], hl: [2] }, note: { t: 'async with httpx.AsyncClient() as c: r = await c.post(url)   ·   await asyncio.to_thread(resize_image, data)' } }, f: [['loop', 'api', 'good', 'await httpx'], ['loop', 'pool', 'good', 'to_thread']], d: ['+ Async client for I/O', '+ to_thread for blocking leftovers', '- requests inside async def'], m: ['+1,000', '+1', '+190 ms', '+60%'] },
    { tag: 'TRADE-OFF', n: 'When not async', h: 'Trade-off: async is not automatically faster',
      p: ['Async helps when you have many concurrent waits. It does not make a single request faster, and it adds rules: everything on the hot path must be non-blocking, tracebacks are longer, and some libraries have no async version. A small internal tool with a sync ORM and modest traffic is perfectly fine with `def` endpoints in the threadpool.', 'For CPU-bound work (ML inference on CPU, PDF rendering) async gives nothing; you need more processes (Uvicorn workers) or a separate service. Mixing is fine: FastAPI happily serves `async def` and `def` endpoints side by side.'],
      c: ['key', 'Pick async when the endpoint awaits async I/O; pick def when it calls blocking code. Never block inside async def.'],
      o: { note: { t: 'I/O-bound + async libs → async def · blocking libs → def · CPU-bound → processes / queue' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: async and await',
      table: [['Concept', 'Meaning'], ['`async def`', 'Defines a coroutine function'], ['`await x`', 'Pause until x completes; let others run'], ['Event loop', 'Single-thread scheduler for coroutines'], ['`asyncio.gather` / TaskGroup', 'Run independent awaits concurrently'], ['FastAPI `async def`', 'Runs on the loop; must not block'], ['FastAPI `def`', 'Runs in the threadpool'], ['`asyncio.to_thread`', 'Offload one blocking call'], ['CPU-heavy work', 'Processes or a job queue']],
      c: ['tip', 'Next: Pydantic v2, which turns JSON into validated Python objects.'],
      o: { note: { t: 'Wait concurrently, never block the loop.' } }, m: ['1,000', '1', '190 ms', '60%'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" httpx
import asyncio
import time

import httpx
from fastapi import FastAPI

app = FastAPI()

async def get_product(pid: int) -> dict:
    await asyncio.sleep(0.02)          # stands in for a 20 ms DB query
    return {"id": pid, "name": "Desk"}

async def get_reviews(pid: int) -> list[str]:
    await asyncio.sleep(0.04)
    return ["Great", "Solid"]

async def get_stock(pid: int) -> int:
    await asyncio.sleep(0.06)
    return 12

@app.get("/products/{pid}")
async def product_page(pid: int) -> dict:
    start = time.perf_counter()
    product, reviews, stock = await asyncio.gather(
        get_product(pid), get_reviews(pid), get_stock(pid)
    )
    return {**product, "reviews": reviews, "stock": stock,
            "took_ms": round((time.perf_counter() - start) * 1000)}   # ~60, not 120

@app.get("/bad")
async def bad() -> dict:
    time.sleep(1)                      # ✗ blocks the event loop for every request
    return {"ok": True}

@app.get("/fine-sync")
def fine_sync() -> dict:
    time.sleep(1)                      # ok: plain def runs in the threadpool
    return {"ok": True}

@app.get("/fine-async")
async def fine_async() -> dict:
    await asyncio.to_thread(time.sleep, 1)   # ok: blocking call moved to a thread
    async with httpx.AsyncClient(timeout=5) as client:
        r = await client.get("https://example.com")
    return {"status": r.status_code}

# fastapi dev main.py, then hit /bad and /products/1 at the same time and compare.` },
  quiz: [
    ['What happens at `await db.fetch(...)` inside an async endpoint?', ['The thread sleeps until the DB answers', 'The coroutine pauses and the event loop runs other work until the result arrives', 'A new thread is created'], 1, 'That is how one thread can serve many requests.'],
    ['How does FastAPI run an endpoint declared with plain `def`?', ['On the event loop', 'In a threadpool', 'In a separate process'], 1, 'So blocking code there does not freeze the loop.'],
    ['Which is the bug?', ['`def f(): requests.get(url)`', '`async def f(): requests.get(url)`', '`async def f(): await client.get(url)`'], 1, 'A blocking call inside async def blocks the event loop and every request on the worker.'],
  ],
},

'pydantic-models': {
  min: 15,
  learn: ['Define data shapes with Pydantic v2 BaseModel', 'Understand parsing vs validation and lax coercion', 'Read a ValidationError and its error types', 'Use Field constraints, defaults and nested models', 'Choose strict mode where coercion is dangerous', 'Serialise with model_dump and model_dump_json'],
  met: ['Invalid data reaching code', 'Validation code lines', 'Errors reported per request', 'Validation speed'],
  nodes: {
    client: { k: 'user', x: 100, y: 100, n: 2, l: 'Client', sub: 'sends JSON' },
    raw: { k: 'doc', x: 380, y: 100, l: 'Raw JSON', i: 'doc', sub: '{"price": "19.90", ...}', w: 240 },
    model: { x: 380, y: 260, l: 'class Product(BaseModel)', i: 'filter', sub: 'pydantic-core (Rust)', w: 260 },
    obj: { x: 720, y: 100, l: 'Product instance', i: 'check', sub: 'typed, trusted', w: 210 },
    err: { x: 720, y: 260, l: 'ValidationError', i: 'x', sub: 'every problem listed', w: 210 },
    out: { k: 'doc', x: 720, y: 410, l: 'model_dump_json()', i: 'doc', sub: 'back to JSON', w: 210 },
    code: { x: 120, y: 300, l: 'Business logic', i: 'code', sub: 'assumes valid data', w: 190 },
    note: { k: 'text', x: 340, y: 440, w: 450, l: 'PYTHON', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Dicts everywhere', h: 'JSON arrives as untrusted dictionaries',
      p: ['Mei’s product service receives JSON like `{"name": "Desk", "price": "19.90", "tags": ["office"]}` and passes the parsed `dict` deep into the code. Every function that touches it has to wonder: is `price` a string or a number? Is `tags` present? Could `name` be an empty string, or 5,000 characters, or `null`?', 'So checks get sprinkled everywhere, each slightly different, and some places forget. A dict is just a bag of keys: no editor completion, no type checking, no single place that defines what a valid product is.'],
      c: ['key', 'Data from outside your process (HTTP, queues, files, LLM output) is untrusted until something checks it at the boundary.'],
      show: ['client', 'raw', 'code', 'note'], o: { code: { s: 'hot', sub: 'checks scattered everywhere' }, note: { t: 'data["price"]  # "19.90"? 19.9? missing? -5?   if not isinstance(...): ...  if len(...) > ...' } }, f: [['client', 'raw', 'acc2', 'POST'], ['raw', 'code', 'bad', 'dict']], m: ['!sometimes', '!~40', '!first only', '–'] },
    { tag: 'CONCEPT', n: 'BaseModel', h: 'A model is a class that validates on construction',
      p: ['With Pydantic, Mei declares the shape once: `class Product(BaseModel): name: str; price: float; tags: list[str] = []`. Creating `Product(**data)` or, better, `Product.model_validate(data)` checks every field against its type. If it succeeds you get an object with real attributes (`p.price` is a float), editor completion and type checking. If it fails, you get an exception and *no* object, so invalid data cannot leak further.', 'Pydantic v2’s core is written in Rust (pydantic-core), typically several times to tens of times faster than v1, which is why validating every request is affordable.'],
      c: ['key', 'Parse, don’t validate: turn raw input into a typed object once, at the boundary, and work only with that object afterwards.'],
      add: ['model', 'obj'], o: { model: { s: 'good' }, obj: { s: 'good' }, code: { s: 'good', sub: 'receives Product' }, note: { t: 'class Product(BaseModel): name: str; price: float; tags: list[str] = []   →   p = Product.model_validate(data)' } }, f: [['raw', 'model', 'good', 'model_validate'], ['model', 'obj', 'good', 'valid'], ['obj', 'code', 'good', 'typed']], d: ['+ One definition of a valid product', '+ Typed attributes and editor support'], m: ['+never', '+0', '–', '+fast (Rust)'] },
    { tag: 'CONCEPT', n: 'Lax coercion', h: 'Lax mode: sensible conversions, not anything goes',
      p: ['By default Pydantic runs in **lax mode**: it converts values when the meaning is unambiguous. `"19.90"` becomes `19.9` for a float field, `"42"` becomes `42` for int, `"true"`, `"yes"`, `"1"` become `True` for bool, an ISO string becomes a `datetime`. This is exactly what an API needs, because query strings and many clients send everything as text.', 'Lax is not careless: `"abc"` for an int fails, `4.5` for an int fails (it would lose data), `123` for a `str` field fails in v2 (v1 used to accept it), and `None` fails for a non-optional field.'],
      c: ['tip', 'Pydantic v2 does not turn numbers into strings. If you want that, declare it explicitly or use a validator.'],
      o: { note: { t: 'float ← "19.90" ✓ · int ← "42" ✓ · int ← 4.5 ✗ int_from_float · str ← 123 ✗ string_type · bool ← "yes" ✓' } } },
    { tag: 'PROBLEM', n: 'Bad input', h: 'What a ValidationError tells you',
      p: ['A client sends `{"name": "", "price": -3, "tags": "office"}`. With `name: str = Field(min_length=1)` and `price: float = Field(gt=0)`, validation fails with **three** errors at once, each with a `type` (`string_too_short`, `greater_than`, `list_type`), a `loc` (the path to the field, e.g. `("tags",)` or `("items", 2, "sku")` for nested data), a human `msg`, the offending `input`, and `ctx` with the constraint.', 'Collecting all errors in one pass matters: the client fixes everything in one round trip instead of discovering problems one at a time. FastAPI forwards exactly this list as the `detail` of a 422 response.'],
      c: ['key', 'Error `type` codes are stable and machine-readable; `msg` is for humans. Clients and tests should match on `type` and `loc`.'],
      add: ['err'], o: { err: { s: 'bad', sub: '3 errors' }, obj: { s: 'dim' }, note: { t: '[{type: string_too_short, loc: (name,)}, {type: greater_than, loc: (price,), ctx: {gt: 0}}, {type: list_type, loc: (tags,)}]' } }, f: [['raw', 'model', 'acc2', 'validate'], ['model', 'err', 'bad', '3 errors']], m: ['+never', '+0', '+all at once', '+fast (Rust)'] },
    { tag: 'SOLUTION', n: 'Field', h: 'Constraints, defaults and metadata with Field',
      p: ['`Field()` attaches constraints and documentation: `Field(min_length=1, max_length=100)`, `Field(gt=0, le=1_000_000)`, `Field(pattern=r"^[A-Z]{3}-\\d{4}$")`, `Field(default_factory=list)` for mutable defaults, `Field(alias="unitPrice")` when the JSON key differs from the Python name, and `Field(description=..., examples=[...])` which flows into the OpenAPI docs.', 'Special types do common validation for you: `EmailStr` (with the email-validator extra), `HttpUrl`, `UUID`, `PositiveInt`, `conlist`, `Decimal` with `max_digits` and `decimal_places` for money, `datetime` with timezone awareness via `AwareDatetime`.'],
      c: ['tip', 'Use `Decimal` (not float) for money. `Field(max_digits=10, decimal_places=2)` rejects 19.999.'],
      o: { model: { l: 'name: str = Field(min_length=1)\nprice: Decimal = Field(gt=0)' }, note: { t: 'sku: str = Field(pattern=r"^[A-Z]{3}-\\d{4}$") · tags: list[str] = Field(default_factory=list) · email: EmailStr' } } },
    { tag: 'CONCEPT', n: 'Nested models', h: 'Models inside models',
      p: ['Real payloads are trees. `class Address(BaseModel): city: str; postcode: str` and `class Order(BaseModel): customer_email: EmailStr; shipping: Address; lines: list[OrderLine]` validate the whole tree in one call. Errors point to the exact spot: `loc: ("lines", 2, "quantity")` means the third line’s quantity.', 'Optional sub-objects are `billing: Address | None = None`. Discriminated unions handle polymorphic data: `payment: Card | BankTransfer = Field(discriminator="method")` picks the right model from the `method` field, giving clear errors instead of “did not match any of the union members”.'],
      c: ['tip', 'Use discriminated unions for “one of several shapes” payloads: faster validation and far clearer errors.'],
      o: { note: { t: 'Order.model_validate(data)  →  error at loc ("lines", 2, "quantity"): Input should be greater than 0' } } },
    { tag: 'SOLUTION', n: 'Strict & extra', h: 'Strict mode and unknown fields',
      p: ['Sometimes coercion is wrong. An internal event bus where `"1"` for a quantity indicates a producer bug should fail loudly: use `model_config = ConfigDict(strict=True)` for the whole model or `Field(strict=True)` / `StrictInt` per field. Note that strict mode still accepts JSON-native forms when validating JSON with `model_validate_json`.', 'Unknown keys are ignored by default (`extra="ignore"`). Set `extra="forbid"` to reject typos like `"pirce"` with an `extra_forbidden` error, which is very useful for configuration and admin endpoints; `extra="allow"` keeps them.'],
      c: ['warn', 'With the default `extra="ignore"`, a client typo such as `"pirce": 10` is silently dropped and the field takes its default. Forbid extras where that would hurt.'],
      o: { note: { t: 'model_config = ConfigDict(strict=True, extra="forbid")  →  {"pirce": 10} → extra_forbidden · "1" for int → int_type' } } },
    { tag: 'SOLUTION', n: 'Serialise', h: 'Back to JSON: model_dump',
      p: ['`p.model_dump()` gives a dict, `p.model_dump_json()` a JSON string (fast, done in Rust). Options control the shape: `exclude={"internal_notes"}`, `exclude_none=True`, `exclude_unset=True` (only fields the client actually sent, essential for PATCH), and `by_alias=True` to use JSON names. `model_copy(update={...})` makes a modified copy.', '`model_validate_json(raw_bytes)` parses and validates in one step without creating an intermediate dict, the fastest path for request bodies, and the one FastAPI uses internally for JSON bodies.'],
      c: ['tip', '`exclude_unset=True` distinguishes “client set price to null” from “client did not mention price”. You will use it for partial updates.'],
      add: ['out'], o: { out: { s: 'good' }, err: { s: 'dim' }, note: { t: 'p.model_dump(exclude_unset=True) · p.model_dump_json(by_alias=True) · Product.model_validate_json(body_bytes)' } }, f: [['obj', 'out', 'good', 'serialise'], ['obj', 'code', 'good', 'typed']] },
    { tag: 'TRADE-OFF', n: 'v1 → v2', h: 'Trade-off: v2 changes and validation cost',
      p: ['If you read older tutorials, v1 names changed: `.dict()` → `model_dump()`, `.json()` → `model_dump_json()`, `parse_obj` → `model_validate`, `class Config` → `model_config = ConfigDict(...)`, `orm_mode` → `from_attributes`, `@validator` → `@field_validator`. FastAPI 0.100+ supports v2, and current FastAPI requires it.', 'Validation is fast but not free: validate at boundaries (requests, responses, messages, config), not inside tight inner loops on already-trusted objects. For internal data that never crosses a boundary, a dataclass is lighter.'],
      c: ['key', 'Validate at the edges of the system; pass typed objects inside it.'],
      o: { note: { t: '.dict() → model_dump() · parse_obj → model_validate · orm_mode → from_attributes · @validator → @field_validator' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: Pydantic v2 models',
      table: [['Tool', 'Use'], ['`BaseModel`', 'Declare a validated shape'], ['`model_validate` / `_json`', 'Parse dict / raw JSON'], ['Lax mode', 'Unambiguous conversions ("42" → 42)'], ['`Field(...)`', 'Constraints, defaults, aliases, docs'], ['Nested + discriminated unions', 'Validate whole trees'], ['`strict`, `extra="forbid"`', 'Reject coercion / unknown keys'], ['`model_dump(exclude_unset=True)`', 'Serialise; only fields sent'], ['ValidationError', 'All errors with type, loc, msg, input']],
      c: ['tip', 'Next: custom validators and settings, for rules that types alone cannot express.'],
      o: { note: { t: 'Raw JSON → model → trusted object, or a precise list of errors.' } }, m: ['never', '0', 'all at once', 'fast (Rust)'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "pydantic[email]"
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, ValidationError

class Address(BaseModel):
    city: str = Field(min_length=1)
    postcode: str = Field(pattern=r"^[0-9A-Z -]{3,10}$")

class OrderLine(BaseModel):
    sku: str = Field(pattern=r"^[A-Z]{3}-\\d{4}$")
    quantity: int = Field(gt=0, le=100)
    unit_price: Decimal = Field(gt=0, max_digits=10, decimal_places=2, alias="unitPrice")

class Order(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    customer_email: EmailStr
    shipping: Address
    lines: list[OrderLine] = Field(min_length=1)
    priority: Literal["standard", "express"] = "standard"

good = Order.model_validate({
    "customer_email": "mei@example.com",
    "shipping": {"city": "Leeds", "postcode": "LS1 4AP"},
    "lines": [{"sku": "DSK-0001", "quantity": "2", "unitPrice": "199.00"}],   # lax: "2" → 2
})
print(good.lines[0].quantity + 1)            # 3, a real int
print(good.model_dump_json(by_alias=True))

try:
    Order.model_validate({
        "customer_email": "not-an-email",
        "shipping": {"city": ""},
        "lines": [{"sku": "bad", "quantity": 0, "unitPrice": "1.999"}],
        "pirority": "express",               # typo → extra_forbidden
    })
except ValidationError as e:
    for err in e.errors():
        print(err["type"], err["loc"], err["msg"])
# value_error ('customer_email',) ...
# string_too_short ('shipping', 'city') ...
# missing ('shipping', 'postcode') ...
# string_pattern_mismatch ('lines', 0, 'sku') ...
# greater_than ('lines', 0, 'quantity') ...
# decimal_max_places ('lines', 0, 'unitPrice') ...
# extra_forbidden ('pirority',) ...` },
  quiz: [
    ['With a default (lax) model, what does `int` field do with the JSON value `"42"`?', ['Rejects it', 'Converts it to 42', 'Keeps the string'], 1, 'Lax mode performs unambiguous conversions.'],
    ['What does `model_dump(exclude_unset=True)` return?', ['Only fields with non-None values', 'Only fields the input actually provided', 'All fields'], 1, 'It is the key to correct partial updates.'],
    ['How do you reject unknown keys like a typo `"pirce"`?', ['strict=True', 'model_config = ConfigDict(extra="forbid")', 'Field(alias=...)'], 1, 'The default is to ignore extras silently.'],
  ],
},

'pydantic-advanced': {
  min: 15,
  learn: ['Write field validators for rules types cannot express', 'Use before vs after validator modes', 'Validate across fields with model_validator', 'Add computed fields and custom serialisers', 'Load typed configuration with pydantic-settings', 'Know where validation logic belongs and where it does not'],
  met: ['Invalid bookings accepted', 'Rules in one place', 'Config errors found at', 'Secrets in code'],
  nodes: {
    client: { k: 'user', x: 100, y: 100, n: 2, l: 'Client', sub: 'books a room' },
    model: { x: 400, y: 100, l: 'class Booking(BaseModel)', i: 'filter', sub: 'types only', w: 260 },
    fv: { x: 400, y: 250, l: '@field_validator', i: 'check', sub: 'one field', w: 220 },
    mv: { x: 720, y: 250, l: '@model_validator', i: 'scale', sub: 'across fields', w: 220 },
    app: { x: 720, y: 100, l: 'Booking service', i: 'code', sub: 'trusts the object', w: 210 },
    env: { k: 'doc', x: 140, y: 300, l: '.env / environment', i: 'key', sub: 'DATABASE_URL, JWT_SECRET', w: 220 },
    settings: { x: 400, y: 400, l: 'Settings(BaseSettings)', i: 'gear', sub: 'typed config', w: 240 },
    note: { k: 'text', x: 760, y: 420, w: 330, l: 'RULE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Types are not enough', h: 'Valid types, invalid booking',
      p: ['Mei’s hotel API accepts `{"guest": "  ada lovelace ", "check_in": "2026-07-10", "check_out": "2026-07-08", "room_code": "dlx-12"}`. Every field has the right *type*: two dates and two strings. Pydantic happily builds a `Booking`. But check-out is before check-in, the name has stray spaces and wrong capitalisation, and room codes are supposed to be upper case.', 'The booking service later computes `nights = (check_out - check_in).days` and gets `-2`, charges a negative amount, and the bug reaches the finance report.'],
      c: ['key', 'Types describe shape. Business rules about values and relationships between fields need validators.'],
      show: ['client', 'model', 'app', 'note'], o: { model: { s: 'hot', sub: 'accepts check_out < check_in' }, app: { s: 'bad', sub: 'nights = -2' }, note: { t: 'check_in 2026-07-10 · check_out 2026-07-08 · both valid dates, booking is nonsense' } }, f: [['client', 'model', 'acc2', 'POST /bookings'], ['model', 'app', 'bad', 'accepted']], m: ['!yes', '!no', '!runtime', '!2'] },
    { tag: 'SOLUTION', n: 'field_validator', h: '@field_validator: rules for one field',
      p: ['A field validator is a classmethod that receives the value and returns the (possibly transformed) value, or raises `ValueError` with a clear message. `@field_validator("room_code")` can upper-case and check the format; `@field_validator("guest")` can strip whitespace and reject names that are empty after stripping.', 'The error you raise becomes a normal validation error (`type: value_error`, with your message and the field’s `loc`), so the client gets it in the same 422 list as type errors. Do not raise `HTTPException` inside validators: they should not know about HTTP.'],
      c: ['tip', 'Raise `ValueError` (or `PydanticCustomError` for a custom type code) in validators; never `HTTPException`.'],
      add: ['fv'], o: { fv: { s: 'good', sub: 'normalise + check' }, note: { t: '@field_validator("room_code") @classmethod def norm(cls, v: str) -> str: v = v.strip().upper(); if not ROOM.match(v): raise ValueError("invalid room code"); return v' } }, f: [['model', 'fv', 'good', 'room_code, guest']], d: ['+ Values normalised in one place', '+ Clear message in the 422 list'] },
    { tag: 'CONCEPT', n: 'before / after', h: 'Before, after, wrap and plain modes',
      p: ['An **after** validator (the default) runs after Pydantic’s own type validation, so it receives a real `str` or `date`: the safe choice for business rules. A **before** validator runs on the raw input first, which is useful to reshape data before typing, for example accepting `"a, b, c"` and splitting it into a list, or treating an empty string as `None`.', '`mode="wrap"` lets you run code around the standard validation (try it, fall back on failure) and `mode="plain"` replaces it entirely. You can also attach validators to a reusable type with `Annotated[str, AfterValidator(normalise)]`, so every model using that type gets the rule.'],
      c: ['key', 'Prefer after validators for rules; use before validators only to reshape raw input.'],
      o: { note: { t: 'RoomCode = Annotated[str, AfterValidator(to_upper_and_check)]   ·   @field_validator("tags", mode="before") splits "a,b"' } } },
    { tag: 'PROBLEM', n: 'Cross-field rule', h: 'Some rules involve several fields',
      p: ['“check_out must be after check_in” cannot live in a field validator for one date, because it needs both. Neither can “a booking of more than 30 nights requires a corporate account” or “either `email` or `phone` must be present”. Putting such rules in the endpoint means every endpoint that accepts bookings (create, update, import) must remember them.', 'Mei’s team found three code paths creating bookings; only one checked the dates.'],
      c: ['warn', 'Rules repeated in each endpoint drift apart. Put invariants of the data next to the data.'],
      o: { app: { s: 'bad', sub: '1 of 3 paths checks dates' }, note: { t: 'create ✓ checks dates · import ✗ · admin update ✗' } }, m: ['!yes', '!no', '!runtime', '!2'] },
    { tag: 'SOLUTION', n: 'model_validator', h: '@model_validator: rules across fields',
      p: ['`@model_validator(mode="after")` runs once the whole model is built and receives `self`. It can compare fields and raise: `if self.check_out <= self.check_in: raise ValueError("check_out must be after check_in")`, then `return self`. Now every code path that constructs a `Booking` gets the rule for free, including imports and tests.', 'A `mode="before"` model validator receives the raw dict, which is handy for backwards compatibility, such as accepting an old field name and moving it to the new one before validation.'],
      c: ['key', 'Model validators make invariants impossible to bypass: there is no way to hold a `Booking` that breaks them.'],
      add: ['mv'], o: { mv: { s: 'good', sub: 'check_out > check_in' }, model: { s: 'good', sub: 'types + rules' }, app: { s: 'good', sub: 'trusts every Booking' }, note: { t: '@model_validator(mode="after") def dates(self): if self.check_out <= self.check_in: raise ValueError(...); return self' } }, f: [['model', 'fv', 'good', 'fields'], ['fv', 'mv', 'good', 'then whole model'], ['mv', 'app', 'good', 'valid Booking']], d: ['+ Cross-field invariants enforced everywhere', '- Rules duplicated in endpoints'], m: ['+no', '+yes', 'runtime', '!2'] },
    { tag: 'SOLUTION', n: 'Computed fields', h: 'Derived values and custom serialisation',
      p: ['`@computed_field` turns a property into a serialised field: `nights` computed from the two dates appears in `model_dump()` and in the API response schema, but clients cannot send it. That removes a whole class of “client sent nights=3 but dates say 2” inconsistencies.', '`@field_serializer("total")` controls output format, such as sending a `Decimal` as a string `"399.00"` to avoid float rounding in JavaScript clients. Keep these for presentation; keep business rules in validators.'],
      c: ['tip', 'Derived values should be computed, not accepted from input.'],
      o: { note: { t: '@computed_field @property def nights(self) -> int: return (self.check_out - self.check_in).days' } } },
    { tag: 'SOLUTION', n: 'Settings', h: 'pydantic-settings: typed configuration',
      p: ['The same idea fixes configuration. `class Settings(BaseSettings): database_url: PostgresDsn; jwt_secret: SecretStr; debug: bool = False; allowed_origins: list[str] = []` reads values from environment variables (case-insensitive by default) and optionally a `.env` file via `model_config = SettingsConfigDict(env_file=".env")`.', 'If `DATABASE_URL` is missing or malformed, the app fails **at startup** with a clear validation error instead of crashing on the first query at 3 a.m. `SecretStr` prints as `**********` in logs and reprs; call `.get_secret_value()` only where needed.'],
      c: ['warn', 'Never commit `.env` with real secrets. Commit a `.env.example` with placeholders instead.'],
      add: ['env', 'settings'], o: { settings: { s: 'good', sub: 'validated at startup' }, note: { t: 'DATABASE_URL missing → app refuses to start: "Field required [type=missing]"' } }, f: [['env', 'settings', 'good', 'env vars']], d: ['+ Config validated at startup', '+ Secrets masked in logs'], m: ['no', 'yes', '+startup', '+0'] },
    { tag: 'CASE', n: 'Where rules live', h: 'Case: what belongs in a validator',
      p: ['Good validator rules depend only on the data itself: formats, ranges, normalisation, relationships between fields. Rules that need the outside world do **not** belong there: “is this email already registered?”, “is the room free on those dates?”, “does this user own the order?”. Those need the database or the current user, so they go in the service layer or a dependency, and they produce 409 or 403, not 422.', 'Keeping validators pure also keeps them fast and testable: `Booking.model_validate({...})` in a unit test, no database needed.'],
      c: ['key', 'Validators: pure checks on the data (→ 422). Service layer: checks against state or identity (→ 404/409/403).'],
      o: { note: { t: 'validator: dates order, formats ✓ · service: room availability, ownership, uniqueness ✓' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: validators and settings',
      table: [['Tool', 'Use'], ['`@field_validator`', 'Normalise / check one field'], ['`mode="before"`', 'Reshape raw input before typing'], ['`AfterValidator` in Annotated', 'Reusable validated type'], ['`@model_validator(mode="after")`', 'Cross-field invariants'], ['`@computed_field`', 'Derived output fields'], ['`@field_serializer`', 'Custom output format'], ['`BaseSettings`', 'Typed, validated config from env'], ['`SecretStr`', 'Masked secrets']],
      c: ['tip', 'Next module: your first FastAPI app, where these models become request and response schemas.'],
      o: { note: { t: 'Types for shape, validators for rules, services for state.' } }, m: ['no', 'yes', 'startup', '0'] },
  ],
  code: { title: 'PYTHON', src: `# pip install pydantic pydantic-settings
import re
from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import (AfterValidator, BaseModel, Field, PostgresDsn, SecretStr,
                      computed_field, field_serializer, field_validator, model_validator)
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOM = re.compile(r"^(STD|DLX|STE)-\\d{2}$")

def room_code(v: str) -> str:
    v = v.strip().upper()
    if not ROOM.match(v):
        raise ValueError("room code must look like DLX-12")
    return v

RoomCode = Annotated[str, AfterValidator(room_code)]   # reusable validated type

class Booking(BaseModel):
    guest: str = Field(min_length=1, max_length=80)
    room_code: RoomCode
    check_in: date
    check_out: date
    nightly_rate: Decimal = Field(gt=0, decimal_places=2)

    @field_validator("guest")
    @classmethod
    def tidy_name(cls, v: str) -> str:
        v = " ".join(v.split()).title()
        if not v:
            raise ValueError("guest name is empty")
        return v

    @model_validator(mode="after")
    def dates_in_order(self) -> "Booking":
        if self.check_out <= self.check_in:
            raise ValueError("check_out must be after check_in")
        if (self.check_out - self.check_in).days > 30:
            raise ValueError("bookings are limited to 30 nights")
        return self

    @computed_field
    @property
    def nights(self) -> int:
        return (self.check_out - self.check_in).days

    @computed_field
    @property
    def total(self) -> Decimal:
        return self.nightly_rate * self.nights

    @field_serializer("nightly_rate", "total")
    def money(self, v: Decimal) -> str:
        return f"{v:.2f}"                 # exact string for JS clients

b = Booking(guest="  ada   lovelace ", room_code="dlx-12",
            check_in="2026-07-08", check_out="2026-07-10", nightly_rate="120.00")
print(b.model_dump())   # guest 'Ada Lovelace', room_code 'DLX-12', nights 2, total '240.00'

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: PostgresDsn
    jwt_secret: SecretStr
    debug: bool = False
    allowed_origins: list[str] = []      # JSON in env: ALLOWED_ORIGINS='["https://app.example.com"]'

# settings = Settings()   # raises at startup if DATABASE_URL / JWT_SECRET are missing
# print(settings.jwt_secret)  → **********` },
  quiz: [
    ['Where should “check_out must be after check_in” live?', ['In each endpoint', 'In a @model_validator on the model', 'In a field validator on check_in'], 1, 'It involves two fields and must hold on every code path.'],
    ['What should a validator raise for a bad value?', ['HTTPException(422)', 'ValueError with a clear message', 'SystemExit'], 1, 'Pydantic turns it into a validation error; FastAPI turns that into the 422 list.'],
    ['“Is this email already registered?” belongs…', ['in a field validator', 'in the service layer / a dependency that can query the database', 'in Settings'], 1, 'Validators should be pure; state checks give 409, not 422.'],
  ],
},
};
