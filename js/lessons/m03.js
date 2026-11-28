// Module 03 · Dependency Injection (detailed)
export default {
'depends-basics': {
  min: 15,
  learn: ['Explain the problem dependency injection solves in an API', 'Write a dependency function and use it with Depends()', 'Declare reusable Annotated dependency aliases', 'Understand sub-dependencies and the dependency graph', 'Know that dependencies are cached per request', 'Replace a dependency in tests'],
  met: ['Copies of the same logic', 'Lines per endpoint', 'Places to change a rule', 'Testable without network'],
  nodes: {
    req: { k: 'user', x: 100, y: 110, n: 2, l: 'Request', sub: 'GET /orders?page=2' },
    e1: { x: 380, y: 80, l: 'list_orders', i: 'code', sub: 'endpoint', w: 170 },
    e2: { x: 380, y: 190, l: 'list_invoices', i: 'code', sub: 'endpoint', w: 170 },
    e3: { x: 380, y: 300, l: 'list_customers', i: 'code', sub: 'endpoint', w: 170 },
    page: { x: 700, y: 110, l: 'pagination()', i: 'filter', sub: 'page, size → offset', w: 200 },
    user: { x: 700, y: 260, l: 'get_current_user()', i: 'user', sub: 'needs token', w: 210 },
    token: { x: 900, y: 380, l: 'get_token()', i: 'key', sub: 'reads header', w: 170 },
    graph: { k: 'chips', x: 640, y: 420, w: 260, l: 'RESOLVED ONCE PER REQUEST', c: ['get_token', 'get_current_user', 'pagination'] },
    note: { k: 'text', x: 240, y: 440, w: 380, l: 'CODE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Copy-paste', h: 'The same five lines in every endpoint',
      p: ['Ravi has 14 list endpoints. Each one starts with the same block: read `page` and `size` from the query, check `size <= 100`, compute `offset = (page - 1) * size`. Nine of them also read the `Authorization` header, decode the token, load the user and raise 401 if anything fails.', 'When product asks to raise the page-size cap to 200, Ravi finds it in 11 of 14 places; the other three were written by a colleague with slightly different names. A security fix to token handling has to be applied nine times, and one copy is missed.'],
      c: ['key', 'Logic that every endpoint needs but no endpoint owns (pagination, auth, DB sessions, settings) should be declared once and injected.'],
      show: ['req', 'e1', 'e2', 'e3', 'note'], o: { e1: { s: 'hot', sub: 'pagination + auth copy' }, e2: { s: 'hot', sub: 'pagination + auth copy' }, e3: { s: 'bad', sub: 'size cap missing' }, note: { t: 'page = int(...); size = min(int(...), 100); offset = (page-1)*size; token = request.headers[...]  ×14' } }, f: [['req', 'e1', 'acc2', ''], ['req', 'e2', 'acc2', ''], ['req', 'e3', 'acc2', '']], m: ['!14', '!~20', '!14', '!no'] },
    { tag: 'CONCEPT', n: 'Depends', h: 'A dependency is a function FastAPI calls for you',
      p: ['Write the shared logic as an ordinary function whose parameters are declared exactly like endpoint parameters: `def pagination(page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100)) -> Page:`. Then ask for it: `def list_orders(p: Annotated[Page, Depends(pagination)])`. Before calling the endpoint, FastAPI calls `pagination`, reading and validating `page` and `size` from the query, and passes the return value in.', 'That is all dependency injection means here: the endpoint *declares* what it needs, and the framework *provides* it. The endpoint never knows how `Page` was built.'],
      c: ['key', '`Depends(fn)`: FastAPI calls `fn` (resolving its own parameters the same way) and injects the result.'],
      add: ['page'], o: { page: { s: 'good' }, e1: { s: 'good', sub: 'p: Page' }, e2: { s: 'good', sub: 'p: Page' }, e3: { s: 'good', sub: 'p: Page' }, note: { t: 'def pagination(page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100)) -> Page: return Page(page, size)' } }, f: [['page', 'e1', 'good', 'Page'], ['page', 'e2', 'good', 'Page'], ['page', 'e3', 'good', 'Page']], d: ['+ Pagination defined once', '+ Its query params validated and documented'], m: ['+1', '-~14', '+1', 'no'] },
    { tag: 'SOLUTION', n: 'Annotated alias', h: 'Name the dependency once with Annotated',
      p: ['Writing `Annotated[Page, Depends(pagination)]` in 14 signatures is still repetitive. Bind it to a name: `PageDep = Annotated[Page, Depends(pagination)]`. Endpoints now read `def list_orders(page: PageDep)`, which is short, type-checked (your editor knows `page` is a `Page`) and impossible to get subtly wrong.', 'The same pattern will give you `DB = Annotated[Session, Depends(get_db)]`, `CurrentUser = Annotated[User, Depends(get_current_user)]` and `SettingsDep = Annotated[Settings, Depends(get_settings)]` across the whole project.'],
      c: ['tip', 'Keep these aliases in `app/deps.py`. They become the vocabulary of your endpoints.'],
      o: { note: { t: 'PageDep = Annotated[Page, Depends(pagination)]   →   def list_orders(page: PageDep): ...' } } },
    { tag: 'CONCEPT', n: 'Sub-dependencies', h: 'Dependencies can depend on dependencies',
      p: ['`get_current_user` needs a token, so it declares one: `def get_current_user(token: Annotated[str, Depends(get_token)]) -> User`. And `get_token` reads the header: `def get_token(authorization: Annotated[str | None, Header()] = None) -> str`. FastAPI resolves the whole chain: header → token → user → endpoint.', 'This forms a **dependency graph** (a DAG). Each node declares only its direct needs; FastAPI works out the order. Header and query parameters declared deep in the graph still appear in the OpenAPI docs of every endpoint that uses them.'],
      c: ['key', 'Each dependency declares only what it directly needs. FastAPI builds and walks the graph.'],
      add: ['user', 'token'], o: { user: { s: 'good' }, token: { s: 'good' }, note: { t: 'Authorization header → get_token → get_current_user → list_orders' } }, f: [['token', 'user', 'good', 'token'], ['user', 'e1', 'good', 'User'], ['user', 'e2', 'good', 'User'], ['page', 'e1', 'good', 'Page']] },
    { tag: 'CONCEPT', n: 'Per-request cache', h: 'Each dependency runs once per request',
      p: ['If an endpoint uses `get_current_user` and also a `require_admin` dependency that itself uses `get_current_user`, the user is loaded **once**: within a single request FastAPI caches each dependency’s result and reuses it everywhere it is requested. The cache key is the dependency function (plus its security scopes).', 'Occasionally you want a fresh call (a dependency that generates a new ID each time it is used): `Depends(new_id, use_cache=False)`. The cache never crosses requests; for cross-request reuse use lifespan state or `functools.lru_cache` on something like settings.'],
      c: ['tip', 'Shared sub-dependencies are not re-run: one token decode and one user query per request.'],
      add: ['graph'], o: { graph: { hl: [0, 1, 2] }, note: { t: 'require_admin → get_current_user (cached) ← list_orders: user loaded once' } } },
    { tag: 'SOLUTION', n: 'Raise from deps', h: 'Dependencies can stop the request',
      p: ['A dependency can raise `HTTPException`: `get_current_user` raises 401 when the token is missing or invalid, `require_admin` raises 403. The endpoint body never runs, so authorisation rules live in one place and cannot be forgotten.', 'Dependencies that only check something (and return nothing useful) can be attached without a parameter: `@router.delete("/{id}", dependencies=[Depends(require_admin)])`. That is common for guards like “must be admin” or “feature flag enabled”.'],
      c: ['key', 'Guards as dependencies make “forgot to check permissions” a declaration you can see in the signature or decorator.'],
      o: { user: { s: 'good', sub: '401 if token invalid' }, e3: { s: 'good', sub: 'dependencies=[require_admin]' }, note: { t: '@router.delete("/{id}", dependencies=[Depends(require_admin)])  → 403 before the body runs' } }, m: ['+1', '+~3', '+1', 'no'] },
    { tag: 'SOLUTION', n: 'Overrides', h: 'Swap dependencies in tests',
      p: ['Because endpoints receive collaborators instead of creating them, tests can replace them: `app.dependency_overrides[get_current_user] = lambda: User(id=1, role="admin")`. Now tests call endpoints without real tokens. The same trick swaps the database session for a test session, or an external payment client for a fake.', 'Clear overrides after each test (`app.dependency_overrides.clear()` in a fixture) so they do not leak into other tests. The testing module covers this in depth.'],
      c: ['tip', 'Anything an endpoint needs from the outside world should come through `Depends`, so tests can override it.'],
      o: { user: { s: 'acc2', sub: 'overridden in tests' }, note: { t: 'app.dependency_overrides[get_current_user] = lambda: User(id=1, role="admin")' } }, m: ['1', '~3', '1', '+yes'] },
    { tag: 'TRADE-OFF', n: 'Limits', h: 'Trade-off: where Depends belongs',
      p: ['Depends is a request-scoped mechanism of the HTTP layer. It is ideal for request concerns: auth, sessions, pagination, request-scoped clients. It is a poor home for core business logic: services called from a CLI command or a background worker do not have a FastAPI request to resolve dependencies from.', 'A healthy pattern: dependencies *construct* things (session, current user, service objects) and endpoints pass them into plain Python services. Deep dependency chains (eight levels) also become hard to follow; keep graphs shallow and well named.'],
      c: ['warn', 'Do not hide business rules in dependencies. Keep them in services you can call without FastAPI.'],
      o: { note: { t: 'deps build things (session, user, clients) → endpoint → service(session, user, data)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: Depends basics',
      table: [['Concept', 'Meaning'], ['`Depends(fn)`', 'FastAPI calls fn and injects the result'], ['Dependency params', 'Resolved like endpoint params (query, header…)'], ['`Annotated` alias', '`PageDep = Annotated[Page, Depends(pagination)]`'], ['Sub-dependencies', 'A graph resolved automatically'], ['Per-request cache', 'Each dep runs once per request'], ['`dependencies=[...]`', 'Guards without a parameter'], ['`dependency_overrides`', 'Swap in tests']],
      c: ['tip', 'Next: dependencies with yield, for resources that must be closed after the request.'],
      o: { note: { t: 'Declare what you need; let FastAPI provide it.' } }, m: ['1', '~3', '1', 'yes'] },
  ],
  code: { title: 'PYTHON', src: `from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Query, status

app = FastAPI()

@dataclass
class Page:
    page: int
    size: int
    @property
    def offset(self) -> int:
        return (self.page - 1) * self.size

def pagination(page: Annotated[int, Query(ge=1)] = 1,
               size: Annotated[int, Query(ge=1, le=100)] = 20) -> Page:
    return Page(page, size)

PageDep = Annotated[Page, Depends(pagination)]

@dataclass
class User:
    id: int
    role: str

TOKENS = {"t-ada": User(1, "admin"), "t-bob": User(2, "member")}

def get_token(authorization: Annotated[str | None, Header()] = None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token",
                            headers={"WWW-Authenticate": "Bearer"})
    return authorization.removeprefix("Bearer ")

def get_current_user(token: Annotated[str, Depends(get_token)]) -> User:
    print("loading user")                       # printed once per request, even if used twice
    user = TOKENS.get(token)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token",
                            headers={"WWW-Authenticate": "Bearer"})
    return user

CurrentUser = Annotated[User, Depends(get_current_user)]

def require_admin(user: CurrentUser) -> None:
    if user.role != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admins only")

ORDERS = [{"id": i, "owner": 1 + i % 2} for i in range(1, 101)]

@app.get("/orders")
def list_orders(page: PageDep, user: CurrentUser) -> dict:
    mine = [o for o in ORDERS if o["owner"] == user.id]
    return {"page": page.page, "items": mine[page.offset: page.offset + page.size]}

@app.delete("/orders/{order_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_order(order_id: int, user: CurrentUser) -> None:   # get_current_user runs once
    ORDERS[:] = [o for o in ORDERS if o["id"] != order_id]

# curl -H "Authorization: Bearer t-bob" "localhost:8000/orders?page=2&size=5"
# curl -X DELETE -H "Authorization: Bearer t-bob" localhost:8000/orders/3   → 403
# In tests: app.dependency_overrides[get_current_user] = lambda: User(1, "admin")` },
  quiz: [
    ['What does `Depends(pagination)` do?', ['Imports pagination lazily', 'Makes FastAPI call pagination, resolving its parameters, and inject the result', 'Runs pagination once at startup'], 1, 'Dependencies are called per request.'],
    ['An endpoint and its `require_admin` dependency both need `get_current_user`. How many times does it run per request?', ['Twice', 'Once (cached per request)', 'Once per app lifetime'], 1, 'Results are cached within a request unless use_cache=False.'],
    ['Why put auth in a dependency rather than in each endpoint body?', ['It is faster', 'One definition, visible in signatures, overridable in tests', 'FastAPI requires it'], 1, 'Guards declared as dependencies cannot be silently forgotten.'],
  ],
},

'yield-dependencies': {
  min: 15,
  learn: ['Write dependencies that set up and tear down resources', 'Explain what runs before and after the response', 'Manage a database session per request with commit/rollback', 'Handle exceptions inside a yield dependency correctly', 'Know the ordering and timing rules (including streaming)', 'Avoid leaking connections and transactions'],
  met: ['Leaked DB connections', 'Pool usage', 'Half-written transactions', 'Cleanup code copies'],
  nodes: {
    req: { k: 'user', x: 100, y: 110, n: 3, l: 'Requests', sub: '200 concurrent' },
    dep: { x: 400, y: 110, l: 'get_db()', i: 'gear', sub: 'yield session', w: 190 },
    ep: { x: 700, y: 110, l: 'create_order(db)', i: 'code', sub: 'uses the session', w: 210 },
    pool: { k: 'db', x: 400, y: 300, l: 'Connection pool', i: 'db', sub: '10 + 20 overflow', w: 220, v: 30 },
    pg: { k: 'db', x: 760, y: 300, l: 'Postgres', i: 'db', sub: 'max_connections 100', w: 190 },
    steps: { k: 'chips', x: 160, y: 300, w: 200, l: 'LIFECYCLE', c: ['before yield', 'endpoint', 'response', 'after yield'] },
    note: { k: 'text', x: 520, y: 440, w: 560, l: 'LOG', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Sessions by hand', h: 'Open, use, close… usually',
      p: ['Mei’s endpoints each do `db = SessionLocal()`, run queries, `db.commit()` and `db.close()`. On the happy path that works. But when a query raises halfway through, the `close()` line never runs: the connection is not returned to the pool and the transaction stays open in Postgres, holding row locks.', 'Under load, the 30 pooled connections all end up leaked by error paths. New requests wait 30 s for a connection and fail with `QueuePool limit of size 10 overflow 20 reached`.'],
      c: ['warn', 'Cleanup that only runs on the happy path is not cleanup. Every resource needs a guaranteed release.'],
      show: ['req', 'ep', 'pool', 'pg', 'note'], o: { ep: { s: 'bad', sub: 'close() skipped on error' }, pool: { s: 'bad', v: 100, sub: '30/30 leaked' }, note: { t: 'sqlalchemy.exc.TimeoutError: QueuePool limit of size 10 overflow 20 reached, connection timed out, timeout 30.00' } }, f: [['ep', 'pool', 'bad', 'never returned']], m: ['!30', '!100%', '!yes', '!12'] },
    { tag: 'CONCEPT', n: 'yield', h: 'Setup, yield, teardown',
      p: ['A dependency can be a generator: code before `yield` runs before the endpoint, the yielded value is injected, and code after `yield` runs after the endpoint finishes. `def get_db(): db = SessionLocal(); try: yield db; finally: db.close()`. The `finally` guarantees `close()` even if the endpoint raised.', 'This is the same idea as a context manager (`with`), and FastAPI drives it for you per request. Async generators (`async def ...: yield`) work the same way for async resources.'],
      c: ['key', 'Before yield = acquire. yield = hand it to the endpoint. After yield (in finally) = always release.'],
      add: ['dep', 'steps'], o: { dep: { s: 'good' }, ep: { s: '', sub: 'db: Session injected' }, steps: { hl: [0, 3] }, note: { t: 'def get_db(): db = SessionLocal(); try: yield db; finally: db.close()' } }, f: [['req', 'dep', 'acc2', 'per request'], ['dep', 'ep', 'good', 'yield db']] },
    { tag: 'SOLUTION', n: 'Per-request session', h: 'One session per request, always closed',
      p: ['Every endpoint now declares `db: DB` with `DB = Annotated[Session, Depends(get_db)]`. Each request gets its own session; when the request finishes, success or failure, the session is closed and its connection goes back to the pool.', 'With leaks gone, Mei’s pool sits at around 30% at peak traffic, because a connection is held only while a request actually needs it.'],
      c: ['tip', 'One session per request is the standard SQLAlchemy + FastAPI pattern. Never share a session between concurrent requests.'],
      o: { pool: { s: 'good', v: 30, sub: '9/30 in use' }, ep: { s: 'good' }, note: { t: 'request → get_db opens session → endpoint → finally: db.close() → connection back to pool' } }, f: [['dep', 'ep', 'good', 'session'], ['dep', 'pool', 'good', 'borrow / return'], ['pool', 'pg', 'good', '']], d: ['+ Connection always returned', '- Manual close() in every endpoint'], m: ['+0', '+30%', '!yes', '+1'] },
    { tag: 'PROBLEM', n: 'Commit where?', h: 'Who commits, who rolls back?',
      p: ['Closing is solved; committing is not. Some endpoints commit, some forget, and one commits after the first of two inserts, so an error in the second leaves half an order in the database. Where should transaction boundaries live?', 'A common, robust choice: the yield dependency owns the **unit of work**. After the endpoint returns normally, commit; if anything raised, roll back; always close.'],
      c: ['warn', 'Commit in one well-defined place. Scattered commits create half-written data on errors.'],
      o: { ep: { s: 'hot', sub: 'commit after insert 1 of 2' }, note: { t: 'insert order ✓ commit ✓ · insert lines ✗ error → order without lines stays in DB' } }, m: ['0', '30%', '!yes', '1'] },
    { tag: 'SOLUTION', n: 'Unit of work', h: 'Commit on success, roll back on error',
      p: ['`def get_db(): with SessionLocal() as db: try: yield db; db.commit() except Exception: db.rollback(); raise`. Since FastAPI 0.106, exceptions raised in the endpoint (including `HTTPException`) are thrown **into** the generator at the `yield`, so the `except` block sees them, rolls back and must re-raise so FastAPI can still produce the right error response.', 'Endpoints just call `db.add(...)` and `db.flush()` when they need generated IDs; they never commit. Either the whole request’s changes persist, or none do.'],
      c: ['key', 'Always re-raise in a yield dependency’s except block. Swallowing the exception would turn errors into hangs or wrong responses.'],
      o: { dep: { sub: 'commit / rollback / close' }, ep: { s: 'good', sub: 'add + flush only' }, steps: { hl: [0, 1, 3] }, note: { t: 'success → commit · any exception → rollback + re-raise · always → close' } }, d: ['+ All-or-nothing per request', '+ Endpoints never commit'], m: ['0', '30%', '+no', '1'] },
    { tag: 'CONCEPT', n: 'Timing', h: 'When exactly does teardown run?',
      p: ['Teardown runs after the endpoint returns, and the exact moment relative to sending the response has changed across FastAPI versions (0.106 moved it before the response; later releases adjusted it again for streaming). Do not build logic that depends on that ordering: if the client must only see success after the commit, call `db.commit()` explicitly in the endpoint (or service) before returning, and keep the dependency’s commit as the default for simple cases.', 'For `StreamingResponse`, assume the request’s dependencies may already be cleaned up while the body streams: open a dedicated session inside the stream generator instead of reusing the request session. Multiple yield dependencies tear down in reverse order of setup, like nested `with` blocks.'],
      c: ['warn', 'Do not use the request’s DB session inside a StreamingResponse generator; it is already closed when the stream runs.'],
      o: { steps: { c: ['setup A', 'setup B', 'endpoint', 'teardown B', 'teardown A', 'send response'], hl: [3, 4] }, note: { t: 'setup A → setup B → endpoint → exit B → exit A → response sent' } } },
    { tag: 'CASE', n: 'Other resources', h: 'Case: more than databases',
      p: ['The same shape fits any per-request resource: acquire a Redis lock and release it, start a tracing span and end it, create a temp directory and delete it, take a semaphore slot to limit concurrent calls to a fragile upstream.', 'For resources that should live for the whole app (an `httpx.AsyncClient`, a connection pool, an ML model), do **not** create them per request; create them once in the lifespan handler and hand them out with a simple dependency. Creating a new HTTP client per request throws away connection reuse.'],
      c: ['tip', 'Per-request resource → yield dependency. App-wide resource → lifespan + simple dependency that returns it.'],
      o: { note: { t: 'per request: session, lock, span, temp dir · per app (lifespan): httpx client, pools, models' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: dependencies with yield',
      table: [['Rule', 'Detail'], ['Before yield', 'Acquire / set up'], ['yield value', 'Injected into the endpoint'], ['After yield in finally', 'Always release'], ['except → rollback, raise', 'Unit of work; must re-raise'], ['Commit timing', 'Version-dependent; commit explicitly when it matters'], ['Streaming', 'Deps closed before body streams'], ['Order', 'Teardown in reverse order'], ['App-wide resources', 'Lifespan, not per request']],
      c: ['tip', 'Next: class-based and parameterised dependencies.'],
      o: { note: { t: 'Every resource acquired is released, on every path.' } }, m: ['0', '30%', 'no', '1'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" sqlalchemy
from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from sqlalchemy import ForeignKey, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

engine = create_engine("sqlite:///./shop.db", pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    customer: Mapped[str]

class OrderLine(Base):
    __tablename__ = "order_lines"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    sku: Mapped[str]

Base.metadata.create_all(engine)

def get_db() -> Iterator[Session]:
    with SessionLocal() as db:          # always closed
        try:
            yield db
            db.commit()                 # success → commit
        except Exception:
            db.rollback()               # any error, including HTTPException → rollback
            raise                       # re-raise so FastAPI builds the error response

DB = Annotated[Session, Depends(get_db)]
app = FastAPI()

@app.post("/orders", status_code=201)
def create_order(customer: str, skus: list[str], db: DB) -> dict:
    order = Order(customer=customer)
    db.add(order)
    db.flush()                          # get order.id without committing
    for sku in skus:
        if not sku.isalnum():
            raise HTTPException(422, f"bad sku {sku!r}")   # → rollback: no half order
        db.add(OrderLine(order_id=order.id, sku=sku))
    return {"id": order.id}

@app.get("/orders/count")
def count(db: DB) -> dict:
    return {"orders": len(db.scalars(select(Order)).all())}

# POST /orders?customer=ada with body ["DESK1", "bad-sku!"] → 422 and nothing is stored` },
  quiz: [
    ['Where should `db.close()` go in a yield dependency?', ['Before yield', 'In a finally block (or a with block) after yield', 'In each endpoint'], 1, 'So it runs on success and on error.'],
    ['In the except block of a yield dependency, after rollback, you should…', ['return None', 're-raise the exception', 'raise HTTPException(500)'], 1, 'Swallowing it breaks FastAPI’s error handling.'],
    ['An httpx.AsyncClient used by many endpoints should be…', ['created per request in a yield dependency', 'created once in lifespan and provided by a dependency', 'a global created at import with no cleanup'], 1, 'Per-request clients waste connection reuse; lifespan gives proper startup and shutdown.'],
  ],
},

'class-dependencies': {
  min: 14,
  learn: ['Use classes as dependencies', 'Build parameterised dependencies with callable instances and factories', 'Create a reusable permission checker', 'Inject service objects that receive their own dependencies', 'Understand how FastAPI inspects __init__ and __call__', 'Choose between functions, classes and factories'],
  met: ['Permission check variants', 'Hard-coded roles', 'Endpoint body lines', 'Reuse'],
  nodes: {
    ep1: { x: 160, y: 100, l: 'delete_order', i: 'code', sub: 'needs orders:delete', w: 190 },
    ep2: { x: 160, y: 220, l: 'refund_payment', i: 'code', sub: 'needs payments:refund', w: 200 },
    ep3: { x: 160, y: 340, l: 'export_report', i: 'code', sub: 'needs reports:read', w: 190 },
    perm: { x: 520, y: 220, l: 'RequirePermission(p)', i: 'shield', sub: 'configured instance', w: 240 },
    user: { x: 840, y: 120, l: 'get_current_user', i: 'user', sub: 'cached per request', w: 210 },
    svc: { x: 840, y: 330, l: 'OrderService', i: 'gear', sub: 'db + user injected', w: 200 },
    note: { k: 'text', x: 520, y: 440, w: 560, l: 'CODE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Many similar guards', h: 'require_admin, require_support, require_finance…',
      p: ['Mei’s API grew from two roles to a permissions model: `orders:delete`, `payments:refund`, `reports:read` and 20 more. Her first attempt wrote one guard function per permission: `require_orders_delete`, `require_payments_refund`… 23 near-identical functions, each with the same five lines and a different string.', 'A dependency function takes its inputs from the *request*. What she needs is a dependency that is also configured by the *endpoint*: “check permission X”.'],
      c: ['key', 'When dependencies differ only by a setting, parameterise them instead of copying them.'],
      show: ['ep1', 'ep2', 'ep3', 'user', 'note'], o: { ep1: { s: 'hot' }, ep2: { s: 'hot' }, ep3: { s: 'hot' }, note: { t: 'def require_orders_delete(user=Depends(get_current_user)): ... × 23 functions' } }, f: [['user', 'ep1', 'good', ''], ['user', 'ep2', 'good', ''], ['user', 'ep3', 'good', '']], m: ['!23', '!yes', '5', '!low'] },
    { tag: 'CONCEPT', n: 'Any callable', h: 'Depends accepts any callable',
      p: ['FastAPI does not require a function: `Depends(x)` works with anything callable, and it inspects that callable’s signature to find its parameters. A **class** is callable (calling it runs `__init__`), so `Depends(Pagination)` makes FastAPI read `__init__`’s parameters from the request and inject the new instance.', 'An **instance** with a `__call__` method is callable too. Then FastAPI inspects `__call__`, not `__init__`. That distinction is the trick: `__init__` takes configuration when you write the endpoint; `__call__` takes request data when the request arrives.'],
      c: ['key', 'Class → FastAPI reads `__init__`. Instance → FastAPI reads `__call__`. Configure in `__init__`, check in `__call__`.'],
      o: { note: { t: 'Depends(Pagination) → reads Pagination.__init__ · Depends(RequirePermission("x")) → reads instance.__call__' } } },
    { tag: 'SOLUTION', n: 'Callable instance', h: 'A configurable permission checker',
      p: ['`class RequirePermission: def __init__(self, perm: str): self.perm = perm` and `def __call__(self, user: CurrentUser) -> User: if self.perm not in user.permissions: raise HTTPException(403); return user`. Endpoints write `dependencies=[Depends(RequirePermission("orders:delete"))]` or take the user from it: `user: Annotated[User, Depends(RequirePermission("payments:refund"))]`.', 'One class replaces 23 functions. The permission each endpoint needs is visible in its declaration, which also makes it easy to generate a permissions report from the routes.'],
      c: ['tip', 'Because `__call__` depends on `get_current_user`, the user is still loaded only once per request.'],
      add: ['perm'], o: { perm: { s: 'good' }, ep1: { s: 'good', sub: 'RequirePermission("orders:delete")' }, ep2: { s: 'good', sub: 'RequirePermission("payments:refund")' }, ep3: { s: 'good', sub: 'RequirePermission("reports:read")' }, note: { t: '@router.delete("/{id}", dependencies=[Depends(RequirePermission("orders:delete"))])' } }, f: [['user', 'perm', 'good', 'User'], ['perm', 'ep1', 'good', 'ok / 403'], ['perm', 'ep2', 'good', 'ok / 403'], ['perm', 'ep3', 'good', 'ok / 403']], d: ['+ One configurable guard', '- 23 copied functions'], m: ['+1', '+no', '5', '+high'] },
    { tag: 'SOLUTION', n: 'Factory', h: 'The same idea with a factory function',
      p: ['If you prefer functions, a factory returns a configured dependency: `def require(perm: str): def checker(user: CurrentUser) -> User: ...; return checker`, used as `Depends(require("orders:delete"))`. It behaves the same as the callable instance.', 'One subtlety: the per-request cache keys on the dependency callable. Each call to `require(...)` creates a new function, so two `Depends(require("x"))` declarations will each run. That is harmless for a cheap check; for expensive ones, create the dependency once at module level (`can_delete = require("orders:delete")`) and reuse it.'],
      c: ['tip', 'Define configured dependencies once at module level and reuse the object, so caching and identity work as expected.'],
      o: { note: { t: 'can_delete = require("orders:delete")  →  dependencies=[Depends(can_delete)]' } } },
    { tag: 'SOLUTION', n: 'Class as dependency', h: 'Classes that collect request parameters',
      p: ['Without `__call__`, a class works as a typed bundle of request inputs: `class OrderFilters: def __init__(self, status: str | None = None, since: date | None = None, q: Annotated[str | None, Query(max_length=50)] = None)`. `filters: Annotated[OrderFilters, Depends()]` (with `Depends()` empty, FastAPI uses the annotated type) gives the endpoint an object with typed attributes.', 'Dataclasses work nicely here. For pure query models, the `Annotated[Model, Query()]` form from the parameters lesson is now often simpler.'],
      c: ['tip', '`Annotated[OrderFilters, Depends()]`: an empty Depends uses the annotation as the dependency.'],
      o: { note: { t: 'filters: Annotated[OrderFilters, Depends()]  → filters.status, filters.since, filters.q' } } },
    { tag: 'SOLUTION', n: 'Service injection', h: 'Inject services that get their own dependencies',
      p: ['A service class can declare what it needs in `__init__`: `class OrderService: def __init__(self, db: DB, user: CurrentUser)`. Endpoints then ask for `svc: Annotated[OrderService, Depends()]` and call `svc.cancel(order_id)`. FastAPI builds the service with the request’s session and user; the endpoint stays a thin HTTP adapter.', 'In tests you can override `OrderService` itself with a fake, or keep the real service and override only `get_db`.'],
      c: ['key', 'Thin endpoints, injected services: HTTP concerns in the router, rules in the service.'],
      add: ['svc'], o: { svc: { s: 'good' }, ep1: { sub: 'svc.cancel(order_id)' }, note: { t: 'def cancel_order(order_id: int, svc: Annotated[OrderService, Depends()]): return svc.cancel(order_id)' } }, f: [['user', 'svc', 'good', 'user'], ['svc', 'ep1', 'good', 'service'], ['perm', 'ep2', 'good', '']], m: ['1', 'no', '+1', 'high'] },
    { tag: 'TRADE-OFF', n: 'Choosing', h: 'Trade-off: function, class or factory?',
      p: ['Use a **plain function** for most dependencies; it is the most readable. Use a **callable instance** or **factory** when the same check needs configuration per endpoint. Use a **class with `__init__`** for typed bundles of inputs or for services. Avoid stateful instances that mutate `self` in `__call__`: one instance is shared by all requests and all threads.', 'Keep constructors cheap. Expensive work (loading a model, opening a pool) belongs in lifespan.'],
      c: ['warn', 'A dependency instance is shared across requests. Never store per-request data on `self`.'],
      o: { note: { t: 'function: default · instance/factory: configured guard · class: bundle or service · never mutate self per request' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: class and parameterised dependencies',
      table: [['Form', 'FastAPI reads'], ['`Depends(func)`', 'func’s parameters'], ['`Depends(Class)`', '`__init__` parameters'], ['`Depends(instance)`', '`__call__` parameters'], ['`Annotated[T, Depends()]`', 'Uses T itself'], ['Factory `require("x")`', 'Returned function’s parameters'], ['Service classes', 'Receive db/user via __init__'], ['Shared instance', 'Never store request state on self']],
      c: ['tip', 'Next: applying dependencies to whole routers and the app.'],
      o: { note: { t: 'Configure at declaration time, check at request time.' } }, m: ['1', 'no', '1', 'high'] },
  ],
  code: { title: 'PYTHON', src: `from dataclasses import dataclass, field
from datetime import date
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Query, status

app = FastAPI()

@dataclass
class User:
    id: int
    permissions: set[str] = field(default_factory=set)

USERS = {"t-ada": User(1, {"orders:delete", "reports:read"}), "t-bob": User(2, {"reports:read"})}

def get_current_user(x_token: Annotated[str, Header()]) -> User:
    user = USERS.get(x_token)
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token")
    return user

CurrentUser = Annotated[User, Depends(get_current_user)]

class RequirePermission:
    def __init__(self, perm: str):          # configuration, at import time
        self.perm = perm
    def __call__(self, user: CurrentUser) -> User:   # request time
        if self.perm not in user.permissions:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Missing permission {self.perm}")
        return user

can_delete_orders = RequirePermission("orders:delete")
can_read_reports = RequirePermission("reports:read")

class OrderFilters:
    def __init__(self, status: str | None = None, since: date | None = None,
                 q: Annotated[str | None, Query(max_length=50)] = None):
        self.status, self.since, self.q = status, since, q

ORDERS = {1: {"id": 1, "owner": 1, "status": "paid"}, 2: {"id": 2, "owner": 2, "status": "pending"}}

class OrderService:
    def __init__(self, user: CurrentUser):   # would also take db: DB
        self.user = user
    def cancel(self, order_id: int) -> dict:
        order = ORDERS.get(order_id)
        if order is None:
            raise HTTPException(404, "Order not found")
        order["status"] = "cancelled"
        return order

@app.get("/orders")
def list_orders(filters: Annotated[OrderFilters, Depends()], user: CurrentUser) -> list[dict]:
    return [o for o in ORDERS.values() if not filters.status or o["status"] == filters.status]

@app.post("/orders/{order_id}/cancel")
def cancel(order_id: int, svc: Annotated[OrderService, Depends()]) -> dict:
    return svc.cancel(order_id)

@app.delete("/orders/{order_id}", status_code=204, dependencies=[Depends(can_delete_orders)])
def delete(order_id: int) -> None:
    ORDERS.pop(order_id, None)

@app.get("/reports/sales")
def sales(user: Annotated[User, Depends(can_read_reports)]) -> dict:
    return {"requested_by": user.id, "total": 1234}

# DELETE /orders/1 with X-Token: t-bob → 403 "Missing permission orders:delete"` },
  quiz: [
    ['For `Depends(RequirePermission("x"))`, which method’s parameters does FastAPI resolve from the request?', ['__init__', '__call__', 'Both'], 1, 'It is an instance, so FastAPI inspects __call__.'],
    ['What does `Annotated[OrderFilters, Depends()]` do?', ['Nothing', 'Uses OrderFilters itself as the dependency', 'Raises an error'], 1, 'An empty Depends falls back to the annotated type.'],
    ['Why must you not store request data on `self` in a callable-instance dependency?', ['It is slower', 'The instance is shared by all concurrent requests', 'FastAPI forbids attributes'], 1, 'Requests would overwrite each other’s data.'],
  ],
},

'global-dependencies': {
  min: 14,
  learn: ['Attach dependencies to a router or the whole app', 'Combine router-, include- and operation-level dependencies', 'Know the execution order and when to use each level', 'Share app-wide resources from lifespan via request.app.state', 'Cache settings with lru_cache and a dependency', 'Avoid surprising global side effects'],
  met: ['Unprotected admin routes', 'Places auth is declared', 'Settings parsed per request', 'Clients created per request'],
  nodes: {
    app: { x: 500, y: 70, l: 'FastAPI app', i: 'bolt', sub: 'dependencies=[request_id]', w: 260 },
    pub: { x: 200, y: 220, l: 'public router', i: 'globe', sub: '/catalog', w: 190 },
    users: { x: 500, y: 220, l: 'users router', i: 'user', sub: '/me + CurrentUser', w: 200 },
    admin: { x: 800, y: 220, l: 'admin router', i: 'shield', sub: '/admin + require_admin', w: 220 },
    newep: { x: 800, y: 360, l: 'GET /admin/export', i: 'code', sub: 'new endpoint', w: 200 },
    life: { k: 'db', x: 200, y: 380, l: 'lifespan state', i: 'layers', sub: 'httpx client, settings', w: 210 },
    note: { k: 'text', x: 500, y: 440, w: 360, l: 'LEVELS', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Forgotten guard', h: 'The endpoint that forgot its guard',
      p: ['Mei’s admin area has 18 endpoints, each with `dependencies=[Depends(require_admin)]` on its decorator. A new teammate adds `GET /admin/export` (a CSV of all customers) and copies a decorator from a public endpoint. It ships without the guard. Anyone who guesses the URL downloads every customer’s email.', 'Per-operation declarations are explicit, but an area-wide rule declared 18 times is one copy-paste away from a breach.'],
      c: ['warn', 'Rules that apply to a whole area of the API should be declared once for that area, not on each endpoint.'],
      show: ['app', 'pub', 'admin', 'newep', 'note'], o: { newep: { s: 'bad', sub: 'no require_admin!' }, admin: { sub: 'guard on each endpoint ×18' }, note: { t: '@router.get("/export")  # copied from a public endpoint → no auth' } }, f: [['app', 'admin', 'good', ''], ['admin', 'newep', 'bad', 'unguarded']], m: ['!1', '!18', '–', '–'] },
    { tag: 'SOLUTION', n: 'Router level', h: 'Guard the whole router',
      p: ['Move the guard to the router: `admin = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])`. Every endpoint registered on this router, including ones added next year, runs `require_admin` first. The new export endpoint is protected without anyone remembering anything.', 'You can also attach dependencies when including: `app.include_router(admin, dependencies=[Depends(audit_log)])`, useful when the same router is mounted in two apps with different policies.'],
      c: ['key', 'Secure by default: put area-wide guards on the router so new endpoints inherit them.'],
      add: ['users'], o: { admin: { s: 'good', sub: 'dependencies=[require_admin]' }, newep: { s: 'good', sub: 'inherits the guard' }, note: { t: 'APIRouter(prefix="/admin", dependencies=[Depends(require_admin)]) → all /admin/* guarded' } }, f: [['app', 'admin', 'good', ''], ['admin', 'newep', 'good', 'guarded'], ['app', 'users', 'good', ''], ['app', 'pub', 'good', '']], d: ['+ One declaration guards the area', '+ New endpoints protected automatically'], m: ['+0', '+1', '–', '–'] },
    { tag: 'CONCEPT', n: 'Levels', h: 'Four levels, one order',
      p: ['Dependencies can be declared on the **app** (`FastAPI(dependencies=[...])`), on a **router**, at **include** time, and on the **operation** (decorator `dependencies=` or parameters). They are combined, not replaced: an admin endpoint runs app-level, then include-level, then router-level, then operation-level dependencies, then the endpoint’s own parameter dependencies.', 'Because of per-request caching, if several levels need `get_current_user`, it still runs once.'],
      c: ['tip', 'Levels add up. Put each rule at the widest level where it is always true.'],
      o: { note: { t: 'app deps → include deps → router deps → decorator deps → parameter deps → endpoint' } } },
    { tag: 'SOLUTION', n: 'App level', h: 'App-wide dependencies, used carefully',
      p: ['App-level dependencies run for every route, including `/docs` and health checks. Good candidates are cheap, universal checks: verifying an `X-Request-ID` format, an API-version header, or a global maintenance switch. Bad candidates are anything that queries the database or requires auth, because health checks and docs would then need a token and a DB.', 'Cross-cutting concerns that must see every request and response (timing, logging, CORS) are usually better as middleware, covered in module 05.'],
      c: ['warn', 'An app-wide auth dependency also locks out your load balancer’s health checks.'],
      o: { app: { s: 'good', sub: 'dependencies=[check_request_id]' }, note: { t: 'app = FastAPI(dependencies=[Depends(check_request_id)])  # cheap, universal only' } } },
    { tag: 'PROBLEM', n: 'Per-request waste', h: 'Rebuilding expensive things on every request',
      p: ['Mei’s `get_settings()` dependency returns `Settings()`, which re-reads environment variables and the `.env` file on every request. Her `get_http()` creates a new `httpx.AsyncClient` per request, so every call to the payments API pays a fresh TCP and TLS handshake (~80 ms).', 'Dependencies run per request by design. Things that should be built once need a different home.'],
      c: ['warn', 'A new HTTP client per request discards connection pooling and keep-alive.'],
      o: { users: { s: 'hot', sub: 'new client per request' }, note: { t: 'Settings() parsed ×1,000/s · httpx.AsyncClient() ×1,000/s → TLS handshake each time' } }, m: ['0', '1', '!every request', '!every request'] },
    { tag: 'SOLUTION', n: 'Cached settings', h: 'lru_cache for settings',
      p: ['Wrap the settings factory: `@lru_cache def get_settings() -> Settings: return Settings()`. The first call parses and validates; later calls return the same object. Inject it as `SettingsDep = Annotated[Settings, Depends(get_settings)]`, and tests can still override `get_settings` with different values.', 'This keeps configuration typed and overridable without a global import-time object that tests cannot change.'],
      c: ['tip', '`@lru_cache` + `Depends(get_settings)` = parsed once, still overridable in tests.'],
      o: { note: { t: '@lru_cache\\ndef get_settings() -> Settings: return Settings()  →  parsed once per process' } }, m: ['0', '1', '+once', '!every request'] },
    { tag: 'SOLUTION', n: 'Lifespan state', h: 'App-wide resources from lifespan',
      p: ['Create long-lived resources in the lifespan handler and store them on the app: `async with httpx.AsyncClient(timeout=10) as client: app.state.http = client; yield`. A tiny dependency hands it out: `def get_http(request: Request) -> httpx.AsyncClient: return request.app.state.http`. The client is created once at startup, reused with keep-alive, and closed cleanly at shutdown.', 'Lifespan can also `yield {"http": client}` to put it in `request.state`. Either way, endpoints keep declaring `http: HttpDep` and tests can override it with a mock transport.'],
      c: ['key', 'Lifespan owns app-wide resources; a dependency exposes them; tests override the dependency.'],
      add: ['life'], o: { life: { s: 'good', sub: 'one client, keep-alive' }, users: { s: 'good', sub: 'http: HttpDep' }, note: { t: 'lifespan: app.state.http = AsyncClient() · def get_http(request): return request.app.state.http' } }, f: [['life', 'users', 'good', 'shared client'], ['life', 'admin', 'good', 'shared client']], m: ['0', '1', 'once', '+once'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: router and app dependencies',
      table: [['Level', 'Use for'], ['App `dependencies=`', 'Cheap checks true for every route'], ['Router `dependencies=`', 'Area-wide guards (admin, auth)'], ['`include_router(..., dependencies=)`', 'Policy per mount'], ['Decorator `dependencies=`', 'Extra guard on one operation'], ['Parameter `Depends`', 'Values the endpoint uses'], ['`@lru_cache get_settings`', 'Config parsed once'], ['Lifespan + `request.app.state`', 'Shared clients and pools']],
      c: ['tip', 'Next module: databases with SQLAlchemy 2.0.'],
      o: { note: { t: 'Declare each rule once, at the widest level where it always holds.' } }, m: ['0', '1', 'once', 'once'] },
  ],
  code: { title: 'PYTHON', src: `from contextlib import asynccontextmanager
from functools import lru_cache
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Request
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    admin_token: str = "change-me"
    payments_url: str = "https://httpbin.org"

@lru_cache
def get_settings() -> Settings:
    return Settings()

SettingsDep = Annotated[Settings, Depends(get_settings)]

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with httpx.AsyncClient(timeout=10) as client:   # created once
        app.state.http = client
        yield                                              # closed at shutdown

def get_http(request: Request) -> httpx.AsyncClient:
    return request.app.state.http

HttpDep = Annotated[httpx.AsyncClient, Depends(get_http)]

def check_request_id(x_request_id: Annotated[str | None, Header(max_length=64)] = None) -> None:
    pass                                                   # cheap, universal check

def require_admin(settings: SettingsDep, x_admin_token: Annotated[str | None, Header()] = None) -> None:
    if x_admin_token != settings.admin_token:
        raise HTTPException(403, "Admins only")

app = FastAPI(lifespan=lifespan, dependencies=[Depends(check_request_id)])

catalog = APIRouter(prefix="/catalog", tags=["catalog"])
admin = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])

@catalog.get("/items")
async def items() -> list[str]:
    return ["desk", "lamp"]

@admin.get("/stats")
async def stats() -> dict:
    return {"orders": 42}

@admin.get("/export")                 # added later: guarded automatically
async def export() -> dict:
    return {"rows": 1000}

@catalog.get("/upstream")
async def upstream(http: HttpDep, settings: SettingsDep) -> dict:
    r = await http.get(f"{settings.payments_url}/get")   # reuses pooled connections
    return {"status": r.status_code}

app.include_router(catalog)
app.include_router(admin)

# GET /admin/export without X-Admin-Token → 403 · GET /catalog/items → 200` },
  quiz: [
    ['How do you make sure every future /admin endpoint requires admin rights?', ['Remember to add it to each decorator', 'Put `dependencies=[Depends(require_admin)]` on the admin APIRouter', 'Add it to the app'], 1, 'Router-level dependencies apply to all its routes.'],
    ['Why not add an auth dependency at the app level?', ['It is not supported', 'It would also apply to health checks and docs', 'It runs too late'], 1, 'App-level dependencies run for every route.'],
    ['Best way to share one httpx.AsyncClient?', ['Create it per request', 'Create it in lifespan, expose it via a dependency', 'Create one per endpoint module at import'], 1, 'One pooled client, closed at shutdown, overridable in tests.'],
  ],
},
};
