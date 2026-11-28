// Module 09 · Testing (detailed)
export default {
'testclient-pytest': {
  min: 15,
  learn: ['Structure tests with pytest: arrange, act, assert', 'Call endpoints in-process with TestClient', 'Assert status codes, bodies and headers precisely', 'Share setup with fixtures and parametrize cases', 'Run lifespan in tests with a context manager', 'Decide what to test at which level'],
  met: ['Manual checks per release', 'Test run time', 'Bugs caught before merge', 'Confidence to refactor'],
  nodes: {
    dev: { k: 'user', x: 100, y: 110, n: 1, l: 'Developer', sub: 'clicks through /docs' },
    pytest: { x: 380, y: 110, l: 'pytest', i: 'check', sub: 'test_*.py', w: 170 },
    tc: { x: 660, y: 110, l: 'TestClient(app)', i: 'code', sub: 'in-process ASGI', w: 200 },
    app: { x: 660, y: 280, l: 'FastAPI app', i: 'bolt', sub: 'real routing + validation', w: 220 },
    ci: { x: 380, y: 280, l: 'CI pipeline', i: 'gear', sub: 'every push', w: 170 },
    pyr: { k: 'chips', x: 160, y: 300, w: 220, l: 'TEST LEVELS', c: ['unit: services', 'API: TestClient', 'few E2E'] },
    note: { k: 'text', x: 470, y: 430, w: 640, l: 'TEST', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Manual testing', h: 'Testing by clicking around',
      p: ['Before each release, Mei opens `/docs`, creates a product, tries a negative price, deletes it, and checks a few lists. It takes 40 minutes, covers maybe a tenth of the behaviour, and depends on her remembering. A refactor of the pagination dependency silently broke `/invoices` and nobody noticed for a week.', 'FastAPI apps are easy to test automatically because the whole app is an ASGI callable that can be driven in-process, with no server and no network.'],
      c: ['key', 'Automated tests turn “I hope it still works” into a check that runs on every push.'],
      show: ['dev', 'app', 'note'], o: { dev: { s: 'hot', sub: '40 min per release' }, note: { t: 'manual checklist: 12 steps, ~10% of behaviour, skipped when busy' } }, f: [['dev', 'app', 'acc2', 'clicks']], m: ['!40 min', '–', '!few', '!low'] },
    { tag: 'CONCEPT', n: 'pytest', h: 'pytest in one minute',
      p: ['pytest discovers files named `test_*.py` and functions named `test_*`, runs them, and reports failures with a readable diff of the failing `assert`. A test follows **arrange, act, assert**: set up data, perform one action, check the outcome. Keep each test focused on one behaviour and name it after it: `test_create_product_rejects_negative_price`.', 'Run `pytest -q` locally and in CI. `-x` stops at the first failure, `-k price` runs matching tests, `--lf` reruns last failures.'],
      c: ['tip', 'One behaviour per test, named after that behaviour. Failing names then read like a bug report.'],
      add: ['pytest'], o: { pytest: { s: 'good' }, note: { t: 'def test_create_product_rejects_negative_price(): …  # arrange · act · assert' } } },
    { tag: 'SOLUTION', n: 'TestClient', h: 'TestClient: real requests, no server',
      p: ['`from fastapi.testclient import TestClient; client = TestClient(app)`. `client.post("/products", json={...})` runs the full stack in-process: middleware, routing, dependency injection, validation, your code and response serialisation, and returns an httpx `Response` with `.status_code`, `.json()`, `.headers`.', 'It is fast (milliseconds per request) and exercises exactly what a client would see, which makes these API-level tests the backbone of a FastAPI test suite.'],
      c: ['key', 'TestClient drives the real app through the ASGI interface: all layers, no network.'],
      add: ['tc'], o: { tc: { s: 'good' }, app: { s: 'good' }, note: { t: 'r = client.post("/products", json={"name": "Desk", "price": -1}); assert r.status_code == 422' } }, f: [['pytest', 'tc', 'good', 'run'], ['tc', 'app', 'good', 'ASGI call']], d: ['+ Full stack tested in milliseconds', '+ No server to start'], m: ['40 min', '+2 s', 'few', 'low'] },
    { tag: 'SOLUTION', n: 'Assertions', h: 'Assert what clients depend on',
      p: ['Check the status code first (it gives the clearest failure), then the parts of the body that matter: `assert r.json()["name"] == "Desk"`, and that ids and timestamps exist rather than their exact values. Check important headers: `Location` on 201, `WWW-Authenticate` on 401, `Retry-After` on 429. For errors, assert error codes and fields, not English messages.', 'Comparing a whole JSON body against a literal makes tests brittle; compare stable fields, or normalise volatile ones (ids, dates) before comparing.'],
      c: ['tip', 'Assert status, key fields and contract headers. Avoid asserting volatile values.'],
      o: { note: { t: 'assert r.status_code == 201 · assert r.headers["location"].endswith(f"/products/{r.json()[‘id’]}")' } } },
    { tag: 'SOLUTION', n: 'Fixtures', h: 'Fixtures and parametrize',
      p: ['Put shared setup in `conftest.py` fixtures: `@pytest.fixture def client(): with TestClient(app) as c: yield c`. Using `TestClient` as a context manager runs the **lifespan** (startup and shutdown), so resources created there exist during the test. Fixtures compose: a `product` fixture can use `client` to create a product and return it.', '`@pytest.mark.parametrize("price,code", [(0, 422), (-1, 422), (10, 201)])` turns a table of cases into separate tests, ideal for validation rules.'],
      c: ['warn', 'Without `with TestClient(app)`, lifespan does not run and resources set up there are missing.'],
      add: ['pyr'], o: { note: { t: '@pytest.mark.parametrize("price,status", [(0, 422), (-1, 422), (10, 201)])' } }, m: ['40 min', '2 s', '+many', 'low'] },
    { tag: 'CONCEPT', n: 'Levels', h: 'What to test where',
      p: ['**Unit tests** for pure business logic in services and Pydantic models: thousands per second, no app needed. **API tests** with TestClient for each endpoint’s contract: status codes, validation, auth rules, error shapes. A **few end-to-end tests** against a deployed environment for critical journeys (sign-up → order → payment) to catch configuration and integration problems.', 'Most bugs in APIs are in contracts and rules, so API and unit tests should carry most of the weight.'],
      c: ['key', 'Many unit + API tests, few end-to-end tests. Test behaviour, not implementation details.'],
      o: { pyr: { hl: [0, 1] }, note: { t: 'services/models: unit · endpoints: TestClient · journeys: a handful of E2E' } } },
    { tag: 'SOLUTION', n: 'CI', h: 'Run tests on every push',
      p: ['A CI job installs dependencies from the lock file, runs `pytest -q --cov=app` and fails the build on test failures. Add `ruff` (lint), `mypy` (types) and `pip-audit` to the same pipeline. Branch protection requires green checks before merge.', 'Now the pagination refactor that broke `/invoices` fails in CI with `test_list_invoices_paginates` before it is merged.'],
      c: ['tip', 'Coverage is a flashlight, not a goal: use it to find untested paths, not to chase 100%.'],
      add: ['ci'], o: { ci: { s: 'good' }, dev: { s: 'good', sub: 'reviews green PRs' }, note: { t: 'FAILED tests/test_invoices.py::test_list_invoices_paginates - assert 422 == 200' } }, f: [['ci', 'pytest', 'good', 'on push'], ['pytest', 'tc', 'good', ''], ['tc', 'app', 'good', '']], m: ['+0', '2 s', 'many', '+high'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: pytest and TestClient',
      table: [['Tool', 'Use'], ['pytest', 'Discover and run `test_*` functions'], ['`TestClient(app)`', 'In-process requests through the full stack'], ['`with TestClient(app)`', 'Runs lifespan'], ['Assertions', 'Status, key fields, contract headers'], ['Fixtures / conftest.py', 'Shared setup'], ['`parametrize`', 'Tables of cases'], ['CI', 'Tests + lint + types on every push']],
      c: ['tip', 'Next: replacing dependencies in tests.'],
      o: { note: { t: 'Every endpoint’s contract, checked on every push.' } }, m: ['0', '2 s', 'many', 'high'] },
  ],
  code: { title: 'PYTHON', src: `# app/main.py ---------------------------------------------------------------
from contextlib import asynccontextmanager
from decimal import Decimal

from fastapi import FastAPI, HTTPException, Request, Response
from pydantic import BaseModel, Field

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.products = {}                     # resource created at startup
    yield

app = FastAPI(lifespan=lifespan)

class ProductIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    price: Decimal = Field(gt=0)

@app.post("/products", status_code=201)
def create(body: ProductIn, request: Request, response: Response) -> dict:
    store = request.app.state.products
    pid = len(store) + 1
    store[pid] = {"id": pid, **body.model_dump(mode="json")}
    response.headers["Location"] = f"/products/{pid}"
    return store[pid]

@app.get("/products/{pid}")
def read(pid: int, request: Request) -> dict:
    product = request.app.state.products.get(pid)
    if product is None:
        raise HTTPException(404, "Product not found")
    return product

# tests/conftest.py -------------------------------------------------------------
import pytest
from fastapi.testclient import TestClient
# from app.main import app

@pytest.fixture
def client():
    with TestClient(app) as c:                  # runs lifespan startup/shutdown
        yield c

@pytest.fixture
def product(client):
    return client.post("/products", json={"name": "Desk", "price": "199.00"}).json()

# tests/test_products.py --------------------------------------------------------
def test_create_product_returns_201_and_location(client):
    r = client.post("/products", json={"name": "Lamp", "price": "24.50"})
    assert r.status_code == 201
    body = r.json()
    assert body["name"] == "Lamp" and body["price"] == "24.50"
    assert r.headers["location"] == f"/products/{body['id']}"

@pytest.mark.parametrize("payload,field", [
    ({"name": "", "price": "10"}, "name"),
    ({"name": "Desk", "price": "0"}, "price"),
    ({"name": "Desk"}, "price"),
])
def test_create_product_validation(client, payload, field):
    r = client.post("/products", json=payload)
    assert r.status_code == 422
    assert ["body", field] in [e["loc"] for e in r.json()["detail"]]

def test_read_existing_product(client, product):
    r = client.get(f"/products/{product['id']}")
    assert r.status_code == 200 and r.json() == product

def test_read_missing_product_is_404(client):
    assert client.get("/products/999").status_code == 404

# Run: pytest -q   ·   pytest -q -k validation   ·   pytest --cov=app` },
  quiz: [
    ['What does `TestClient(app)` exercise?', ['Only the endpoint function', 'The full ASGI stack in-process: middleware, routing, validation, your code', 'A deployed server over the network'], 1, 'It calls the app directly through ASGI.'],
    ['Why use `with TestClient(app) as client`?', ['Faster requests', 'It runs the lifespan startup and shutdown', 'It enables cookies'], 1, 'Without it, lifespan resources are not created.'],
    ['Which tests should be most numerous for an API?', ['End-to-end against staging', 'Unit and TestClient API tests', 'Manual tests'], 1, 'They are fast, precise and cover contracts and rules.'],
  ],
},

'dependency-overrides': {
  min: 15,
  learn: ['Replace dependencies in tests with app.dependency_overrides', 'Fake the current user to test authorization rules', 'Swap external clients (payments, email) for fakes', 'Control time and randomness through dependencies', 'Clean up overrides reliably with fixtures', 'Avoid over-mocking'],
  met: ['Tests needing real services', 'Auth test setup lines', 'Flaky time-based tests', 'Real emails sent by tests'],
  nodes: {
    test: { x: 120, y: 110, l: 'test_refund', i: 'check', sub: 'pytest', w: 170 },
    app: { x: 420, y: 110, l: 'FastAPI app', i: 'bolt', sub: 'dependency_overrides', w: 220 },
    user: { x: 760, y: 60, l: 'get_current_user', i: 'user', sub: 'real: JWT + DB', w: 210 },
    pay: { x: 760, y: 170, l: 'get_payments', i: 'dollar', sub: 'real: Stripe', w: 190 },
    clock: { x: 760, y: 280, l: 'get_clock', i: 'clock', sub: 'real: now()', w: 170 },
    fakes: { k: 'chips', x: 420, y: 300, w: 260, l: 'FAKES', c: ['User(role=support)', 'FakePayments', 'Clock(2026-07-01)'] },
    note: { k: 'text', x: 470, y: 440, w: 640, l: 'TEST', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Hard to test', h: 'The refund endpoint touches everything',
      p: ['`POST /orders/{id}/refund` requires a support agent’s JWT, calls Stripe to refund, sends an email, and allows refunds only within 30 days of purchase. A test would need a real signed token for a support user, Stripe test keys and network access, an email inbox, and an order created exactly 29 or 31 days ago. So nobody wrote one.', 'All four collaborators reach the endpoint through `Depends`. That is the seam where tests can replace them.'],
      c: ['key', 'Anything injected with Depends can be replaced in tests without touching the endpoint code.'],
      show: ['test', 'app', 'user', 'pay', 'clock', 'note'], o: { user: { s: 'hot' }, pay: { s: 'hot', sub: 'real network call' }, clock: { s: 'hot', sub: 'real time' }, note: { t: 'needs: signed JWT · Stripe network · inbox · order exactly 31 days old' } }, f: [['test', 'app', 'acc2', 'POST /refund'], ['app', 'user', 'bad', ''], ['app', 'pay', 'bad', 'network'], ['app', 'clock', 'bad', '']], m: ['!3', '!~40', '!yes', '!possible'] },
    { tag: 'SOLUTION', n: 'Overrides', h: 'app.dependency_overrides',
      p: ['`app.dependency_overrides` is a dict mapping an original dependency callable to a replacement: `app.dependency_overrides[get_current_user] = lambda: User(id=5, role="support")`. When FastAPI resolves dependencies, it checks this dict first, everywhere the original is used, including inside sub-dependencies like `RequirePermission`.', 'The key must be the exact function object used in `Depends(...)`. Overriding a function that the endpoint imports under a different object will silently do nothing.'],
      c: ['warn', 'Override the same function object the app uses in Depends; otherwise the override is ignored.'],
      add: ['fakes'], o: { user: { s: 'acc2', sub: 'overridden' }, fakes: { hl: [0] }, note: { t: 'app.dependency_overrides[get_current_user] = lambda: User(id=5, role="support")' } }, f: [['test', 'app', 'acc2', ''], ['fakes', 'app', 'good', 'User']], m: ['3', '+1', 'yes', 'possible'] },
    { tag: 'SOLUTION', n: 'Auth rules', h: 'Testing authorization with fake users',
      p: ['With the user overridable, auth tests become one line each: a fixture `as_user(role)` sets the override; then assert that a `customer` gets 403, a `support` agent gets 200, and with no override and no token the endpoint returns 401 (the real `oauth2_scheme` still runs).', 'Keep one or two tests that use real tokens end-to-end through `/auth/token`, so the actual JWT code is covered too.'],
      c: ['tip', 'Fake the user for permission tests; keep a couple of real-token tests for the auth flow itself.'],
      o: { note: { t: 'customer → 403 · support → 200 · no token → 401 · (real JWT flow tested separately)' } } },
    { tag: 'SOLUTION', n: 'Fake clients', h: 'Fakes for external services',
      p: ['Wrap Stripe in your own small interface (`class Payments(Protocol): async def refund(self, charge_id: str, amount: int) -> str`) provided by `get_payments`. In tests override it with a `FakePayments` that records calls and can be told to fail. Assert that the endpoint called `refund` once with the right amount, and that a provider failure yields a 502 and no “refunded” status.', 'Same for email: a `FakeMailer` collecting messages lets you assert the customer was notified, and guarantees tests never email real people.'],
      c: ['key', 'Own a thin interface around each external service; fakes implement the same interface.'],
      o: { pay: { s: 'acc2', sub: 'FakePayments' }, fakes: { hl: [0, 1] }, note: { t: 'fake.calls == [("ch_123", 4999)] · fake.fail = True → 502, order stays "paid"' } }, f: [['fakes', 'app', 'good', 'User, Payments']], d: ['+ No network in tests', '+ Failure paths testable on demand'], m: ['+0', '1', 'yes', '+never'] },
    { tag: 'PROBLEM', n: 'Time', h: 'Tests that fail at midnight',
      p: ['The 30-day rule uses `datetime.now()` inside the endpoint. Tests create orders “30 days ago” and sometimes fail around midnight or month ends, or when CI runs slowly across a second boundary. Randomness (generated ids, tokens) causes similar flakiness.', 'Time and randomness are dependencies too; they just were not declared as such.'],
      c: ['warn', 'Calling `datetime.now()` deep in code makes time-based rules untestable and flaky.'],
      o: { clock: { s: 'bad', sub: 'datetime.now() inline' }, note: { t: 'test_refund_window: passed 97×, failed 3× (ran across midnight)' } }, m: ['0', '1', '!yes', 'never'] },
    { tag: 'SOLUTION', n: 'Clock', h: 'Inject a clock',
      p: ['Provide time through a dependency: `def get_clock() -> Callable[[], datetime]: return lambda: datetime.now(timezone.utc)`. The endpoint asks for `now: Clock`. Tests override it with a fixed time: `app.dependency_overrides[get_clock] = lambda: (lambda: datetime(2026, 7, 31, tzinfo=timezone.utc))` and create orders on exact dates: day 30 allowed, day 31 rejected.', 'Libraries like `time-machine` or `freezegun` can freeze time globally, but an explicit dependency documents that the code depends on time and keeps tests deterministic without patching.'],
      c: ['tip', 'Inject clocks and id generators; boundary tests (day 30 vs 31) become exact.'],
      o: { clock: { s: 'acc2', sub: 'fixed 2026-07-31' }, fakes: { hl: [0, 1, 2] }, note: { t: 'order on 2026-07-01 → refund on 07-31 allowed (30 d) · on 08-01 → 409 (31 d)' } }, f: [['fakes', 'app', 'good', 'User, Payments, Clock']], m: ['0', '1', '+no', 'never'] },
    { tag: 'SOLUTION', n: 'Cleanup', h: 'Clean up overrides with fixtures',
      p: ['Overrides live on the app object, so they leak into later tests if not removed. Set them in fixtures and clear them on teardown: `yield client` then `app.dependency_overrides.clear()`. A tidy pattern is a fixture that accepts a dict of overrides and restores the previous state afterwards.', 'For larger suites, an app factory (`create_app()`) that builds a fresh app per test avoids shared state entirely.'],
      c: ['warn', 'Always clear overrides after each test, or one test’s fake user will appear in the next.'],
      o: { note: { t: '@pytest.fixture: app.dependency_overrides.update(o); yield; app.dependency_overrides.clear()' } } },
    { tag: 'TRADE-OFF', n: 'Over-mocking', h: 'Trade-off: fakes vs real things',
      p: ['Every fake is an assumption about how the real thing behaves. Override the database and you can no longer catch a wrong query, a missing migration or a unique-constraint error. Fake everything and tests pass while production fails.', 'A good balance: fake things **outside your control** (payment providers, email, third-party APIs, time); use the **real** database (next lesson) and your real services. Add contract tests or sandbox runs for the most important integrations.'],
      c: ['key', 'Fake what you do not own. Run what you do own, especially the database, for real.'],
      o: { note: { t: 'fake: Stripe, email, clock, 3rd-party APIs · real: DB, your services, your validation' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: dependency overrides',
      table: [['Technique', 'Use'], ['`dependency_overrides[dep] = fake`', 'Replace any Depends in tests'], ['Same object', 'Override the exact function used'], ['Fake user', 'One-line auth tests'], ['Fake clients', 'Own interface, record calls, simulate failures'], ['Injected clock', 'Deterministic time rules'], ['Fixture cleanup', '`.clear()` after each test'], ['Balance', 'Fake external, run internal for real']],
      c: ['tip', 'Next: testing with a real database, fast.'],
      o: { note: { t: 'Swap the outside world, keep your own code real.' } }, m: ['0', '1', 'no', 'never'] },
  ],
  code: { title: 'PYTHON', src: `from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Annotated, Protocol

import pytest
from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient

# ---- app ------------------------------------------------------------------------
@dataclass
class User:
    id: int
    role: str

def get_current_user() -> User:            # real version decodes a JWT
    raise HTTPException(401, "Not authenticated")

class Payments(Protocol):
    def refund(self, charge_id: str, amount: int) -> str: ...

def get_payments() -> Payments:             # real version returns a Stripe wrapper
    raise RuntimeError("configure Stripe")

def get_clock() -> Callable[[], datetime]:
    return lambda: datetime.now(timezone.utc)

ORDERS = {1: {"id": 1, "charge": "ch_123", "amount": 4999, "paid_at": datetime(2026, 7, 1, tzinfo=timezone.utc), "status": "paid"}}

app = FastAPI()

@app.post("/orders/{order_id}/refund")
def refund(order_id: int,
           user: Annotated[User, Depends(get_current_user)],
           payments: Annotated[Payments, Depends(get_payments)],
           now: Annotated[Callable[[], datetime], Depends(get_clock)]) -> dict:
    if user.role != "support":
        raise HTTPException(403, "Support only")
    order = ORDERS[order_id]
    if now() - order["paid_at"] > timedelta(days=30):
        raise HTTPException(409, "Refund window closed")
    try:
        ref = payments.refund(order["charge"], order["amount"])
    except Exception:
        raise HTTPException(502, "Payment provider error")
    order["status"] = "refunded"
    return {"refund": ref}

# ---- tests ----------------------------------------------------------------------
@dataclass
class FakePayments:
    calls: list = field(default_factory=list)
    fail: bool = False
    def refund(self, charge_id: str, amount: int) -> str:
        if self.fail:
            raise RuntimeError("provider down")
        self.calls.append((charge_id, amount))
        return "re_1"

@pytest.fixture
def fake_payments():
    return FakePayments()

@pytest.fixture
def client_as(fake_payments):
    def make(role: str, today: datetime):
        app.dependency_overrides.update({
            get_current_user: lambda: User(5, role),
            get_payments: lambda: fake_payments,
            get_clock: lambda: (lambda: today),
        })
        ORDERS[1]["status"] = "paid"
        return TestClient(app)
    yield make
    app.dependency_overrides.clear()          # never leak overrides

def at(day: int) -> datetime:
    return datetime(2026, 7, 1, tzinfo=timezone.utc) + timedelta(days=day)

def test_support_can_refund_within_30_days(client_as, fake_payments):
    r = client_as("support", at(30)).post("/orders/1/refund")
    assert r.status_code == 200
    assert fake_payments.calls == [("ch_123", 4999)]

def test_refund_rejected_after_30_days(client_as, fake_payments):
    assert client_as("support", at(31)).post("/orders/1/refund").status_code == 409
    assert fake_payments.calls == []

def test_customer_cannot_refund(client_as):
    assert client_as("customer", at(1)).post("/orders/1/refund").status_code == 403

def test_provider_failure_is_502_and_order_stays_paid(client_as, fake_payments):
    fake_payments.fail = True
    assert client_as("support", at(1)).post("/orders/1/refund").status_code == 502
    assert ORDERS[1]["status"] == "paid"

def test_no_auth_is_401():
    assert TestClient(app).post("/orders/1/refund").status_code == 401` },
  quiz: [
    ['What is the key in `app.dependency_overrides[...]`?', ['The parameter name', 'The exact dependency function object used in Depends', 'The route path'], 1, 'A different object means the override is ignored.'],
    ['How do you make a 30-day rule testable at exact boundaries?', ['Sleep in tests', 'Inject a clock dependency and override it', 'Run tests at midnight'], 1, 'Time becomes an input you control.'],
    ['What should you usually NOT fake in API tests?', ['The payment provider', 'Your own database', 'The email service'], 1, 'Fake what you do not own; run your database for real.'],
  ],
},

'test-database': {
  min: 16,
  learn: ['Test against the same database engine as production', 'Create the schema once per test session with migrations', 'Isolate tests with a transaction rolled back after each one', 'Override get_db to use the test session', 'Create test data with factories', 'Run Postgres in CI with Testcontainers or a service container'],
  met: ['DB bugs caught', 'Test isolation', 'Suite time', 'Setup per test'],
  nodes: {
    tests: { x: 120, y: 110, l: '300 tests', i: 'check', sub: 'pytest session', w: 170 },
    pg: { k: 'db', x: 760, y: 110, l: 'Postgres 16', i: 'db', sub: 'Testcontainers', w: 190 },
    mig: { x: 440, y: 60, l: 'alembic upgrade head', i: 'gear', sub: 'once per session', w: 220 },
    tx: { x: 440, y: 200, l: 'BEGIN … ROLLBACK', i: 'layers', sub: 'per test', w: 200 },
    sess: { x: 440, y: 330, l: 'get_db override', i: 'code', sub: 'bound to the test connection', w: 250 },
    sqlite: { k: 'db', x: 760, y: 300, l: 'SQLite', i: 'db', sub: 'what we used before', w: 160 },
    note: { k: 'text', x: 470, y: 450, w: 640, l: 'RESULT', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'SQLite in tests', h: 'Tests pass, production fails',
      p: ['Ravi’s tests used an in-memory SQLite database because it was easy. Production runs Postgres. A release passes all tests and fails in production: a query uses `ILIKE`, which SQLite does not support the same way; a JSONB column behaves differently; and a `CHECK` constraint and a partial unique index exist only in the Postgres migration. SQLite also silently accepted a string longer than `VARCHAR(20)`.', 'Tests that run against a different database test a different system.'],
      c: ['warn', 'SQLite in tests hides Postgres behaviour: types, constraints, JSONB, locking, case-insensitive search.'],
      show: ['tests', 'sqlite', 'note'], o: { sqlite: { s: 'bad', sub: 'passes, but not Postgres' }, note: { t: 'tests green · prod: ILIKE error, CHECK violation, JSONB operator missing' } }, f: [['tests', 'sqlite', 'bad', 'wrong engine']], m: ['!few', 'ok', '20 s', '?'] },
    { tag: 'SOLUTION', n: 'Real Postgres', h: 'Same engine as production',
      p: ['Run a real Postgres for tests. Locally and in CI, **Testcontainers** (`PostgresContainer("postgres:16")`) starts a throwaway container from pytest and gives you its URL; or CI provides a `services: postgres` container. Starting it once per test session costs a few seconds.', 'Now constraints, types, operators and query plans are the real ones, and the tests can catch the bugs that matter.'],
      c: ['key', 'Use the production database engine and version in tests.'],
      add: ['pg'], o: { pg: { s: 'good' }, sqlite: { s: 'dim' }, note: { t: 'PostgresContainer("postgres:16") → postgresql+psycopg://test:test@localhost:54031/test' } }, f: [['tests', 'pg', 'good', 'real engine']], m: ['+all', 'ok', '20 s', '?'] },
    { tag: 'SOLUTION', n: 'Schema once', h: 'Build the schema once per session',
      p: ['A session-scoped fixture runs `alembic upgrade head` (or `Base.metadata.create_all` if you must) once against the test database. Using migrations is better: tests then also prove that migrations produce a schema the code works with, and `alembic check` can verify models and migrations agree.', 'Creating and dropping tables per test would make a 300-test suite take minutes.'],
      c: ['tip', 'Run migrations, not create_all, in the test session: you test the schema you deploy.'],
      add: ['mig'], o: { mig: { s: 'good' }, note: { t: 'session start: container up (3 s) → alembic upgrade head (1 s)' } }, f: [['mig', 'pg', 'good', 'once']] },
    { tag: 'PROBLEM', n: 'Leaking data', h: 'Tests that depend on each other',
      p: ['Without isolation, data created in one test is visible in the next. `test_list_products` expects 2 products and gets 7 because three earlier tests created some. Tests pass alone and fail together, or fail only in a certain order, which is the worst kind of flaky.', 'Truncating all tables after each test works but is slow with many tables.'],
      c: ['warn', 'Order-dependent tests are flaky tests. Each test must start from the same state.'],
      o: { tx: { s: 'bad', sub: 'no isolation' }, note: { t: 'test_list_products: assert 7 == 2 (data left by earlier tests)' } }, m: ['all', '!leaks', '20 s', '?'] },
    { tag: 'SOLUTION', n: 'Rollback', h: 'One transaction per test, rolled back',
      p: ['Per test: open a connection, `BEGIN` a transaction, bind a Session to that connection with `join_transaction_mode="create_savepoint"`, and override `get_db` to yield that session. The endpoint’s `commit()` only releases a savepoint inside the outer transaction. After the test, roll back the outer transaction: every row the test created disappears instantly.', 'This gives perfect isolation at the cost of a rollback (microseconds), and tests can still exercise commits, constraints and savepoints.'],
      c: ['key', 'Outer transaction per test + savepoints for the app’s commits + rollback at the end = fast, isolated tests.'],
      add: ['tx', 'sess'], o: { tx: { s: 'good', sub: 'rolled back after each test' }, sess: { s: 'good' }, note: { t: 'BEGIN → test (app commits = savepoints) → ROLLBACK → next test sees an empty DB' } }, f: [['tests', 'sess', 'good', 'override get_db'], ['sess', 'tx', 'good', ''], ['tx', 'pg', 'good', 'BEGIN/ROLLBACK']], d: ['+ Every test starts clean', '+ Rollback costs microseconds'], m: ['all', '+isolated', '+25 s', '?'] },
    { tag: 'SOLUTION', n: 'Factories', h: 'Test data with factories',
      p: ['Tests need data: a customer with two orders, one shipped. Writing full objects inline each time is noisy and breaks when a required column is added. **Factories** create valid objects with sensible defaults and let each test override only what matters: `order = make_order(db, status="shipped")`. Libraries like factory_boy or polyfactory help; a few small helper functions are often enough.', 'Factories also keep tests readable: the arrange step shows only the facts relevant to the behaviour under test.'],
      c: ['tip', 'Factories: valid defaults, override only what the test is about.'],
      o: { note: { t: 'make_customer(db) · make_order(db, customer=c, status="shipped") · make_product(db, stock=0)' } }, m: ['all', 'isolated', '25 s', '+1 line'] },
    { tag: 'CASE', n: 'Concurrency tests', h: 'Case: tests that need real commits',
      p: ['Some behaviour cannot be tested inside one rolled-back transaction: two concurrent requests racing for the last item (row locks), behaviour across separate connections, or background workers reading committed data. Mark those tests (`@pytest.mark.db_commit`), let them commit for real, and truncate affected tables afterwards.', 'Keep them few; they are slower, but they test what transactions alone cannot.'],
      c: ['tip', 'Use a separate, small group of tests with real commits for concurrency and multi-connection behaviour.'],
      o: { note: { t: '@pytest.mark.db_commit test_two_checkouts_cannot_oversell → two threads, real commits, TRUNCATE after' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: testing with a real database',
      table: [['Practice', 'Why'], ['Same engine as prod', 'Catch real SQL, type and constraint behaviour'], ['Testcontainers / CI service', 'Throwaway Postgres per run'], ['Migrations once per session', 'Test the schema you deploy'], ['Transaction per test + savepoints', 'Isolation in microseconds'], ['Override get_db', 'App uses the test session'], ['Factories', 'Short, valid test data'], ['Commit tests', 'Few, for concurrency']],
      c: ['tip', 'Next: async tests and mocking HTTP calls.'],
      o: { note: { t: 'Real database, clean state for every test, still fast.' } }, m: ['all', 'isolated', '25 s', '1 line'] },
  ],
  code: { title: 'PYTHON', src: `# pip install pytest sqlalchemy psycopg[binary] testcontainers[postgres] alembic
# tests/conftest.py
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from testcontainers.postgres import PostgresContainer

from app.db import get_db
from app.main import app
from app.models import Base, Customer, Order

@pytest.fixture(scope="session")
def engine():
    with PostgresContainer("postgres:16-alpine", driver="psycopg") as pg:
        eng = create_engine(pg.get_connection_url())
        # Prefer: alembic.command.upgrade(alembic_cfg_pointing_at(eng.url), "head")
        Base.metadata.create_all(eng)
        yield eng
        eng.dispose()

@pytest.fixture
def db(engine):
    connection = engine.connect()
    outer = connection.begin()                    # outer transaction for this test
    session = Session(bind=connection, join_transaction_mode="create_savepoint",
                      expire_on_commit=False)    # app commits → savepoints
    try:
        yield session
    finally:
        session.close()
        outer.rollback()                          # wipe everything this test did
        connection.close()

@pytest.fixture
def client(db):
    app.dependency_overrides[get_db] = lambda: db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()

# tests/factories.py
_seq = iter(range(1, 10**9))

def make_customer(db: Session, **kw) -> Customer:
    n = next(_seq)
    c = Customer(**{"name": f"Customer {n}", "email": f"c{n}@example.com", **kw})
    db.add(c); db.flush()
    return c

def make_order(db: Session, customer: Customer | None = None, **kw) -> Order:
    o = Order(**{"customer": customer or make_customer(db), "status": "paid", "total": 1000, **kw})
    db.add(o); db.flush()
    return o

# tests/test_orders.py
def test_lists_only_this_customers_orders(client, db):
    me = make_customer(db)
    make_order(db, customer=me)
    make_order(db, customer=me, status="shipped")
    make_order(db)                                 # someone else's
    r = client.get("/orders", params={"customer_id": me.id})
    assert r.status_code == 200
    assert {o["status"] for o in r.json()} == {"paid", "shipped"}

def test_starts_empty(client, db):
    assert client.get("/orders").json() == []      # previous test was rolled back` },
  quiz: [
    ['Why not use SQLite to test a Postgres application?', ['SQLite is slow', 'It behaves differently (types, constraints, operators), so tests miss real bugs', 'pytest does not support it'], 1, 'Test the engine you run.'],
    ['How does the rollback-per-test pattern isolate tests?', ['Drops all tables', 'Wraps each test in an outer transaction that is rolled back afterwards', 'Creates a new database per test'], 1, 'App commits become savepoints inside it.'],
    ['Why run migrations rather than create_all in the test session?', ['It is faster', 'Tests then use the exact schema you deploy', 'create_all is deprecated'], 1, 'You also catch broken migrations.'],
  ],
},

'async-tests': {
  min: 15,
  learn: ['Write async tests with pytest and AnyIO', 'Call the app with httpx.AsyncClient and ASGITransport', 'Mock outbound HTTP calls with respx or MockTransport', 'Test WebSocket endpoints with TestClient', 'Run lifespan for async clients', 'Know when async tests are necessary'],
  met: ['Event-loop errors in tests', 'Real HTTP calls from tests', 'WebSocket coverage', 'Suite time'],
  nodes: {
    test: { x: 130, y: 110, l: 'async test', i: 'check', sub: '@pytest.mark.anyio', w: 190 },
    ac: { x: 440, y: 110, l: 'httpx.AsyncClient', i: 'code', sub: 'ASGITransport(app)', w: 230 },
    app: { x: 760, y: 110, l: 'FastAPI app', i: 'bolt', sub: 'async endpoints', w: 190 },
    ext: { x: 760, y: 280, l: 'Shipping API', i: 'globe', sub: 'external HTTP', w: 190 },
    mock: { x: 440, y: 280, l: 'respx router', i: 'filter', sub: 'mocked responses', w: 190 },
    ws: { x: 130, y: 300, l: 'WebSocket test', i: 'chat', sub: 'websocket_connect', w: 200 },
    note: { k: 'text', x: 470, y: 440, w: 640, l: 'TEST', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Async code', h: 'Tests that need to await',
      p: ['Mei’s quote endpoint is `async def` and calls an external shipping API with `httpx.AsyncClient`. Her test also needs to await things: seed data through an async session, then call the endpoint, then check the database. Mixing the sync `TestClient` (which runs the app in its own event loop thread) with async fixtures leads to “attached to a different loop” errors.', 'When the test itself is async, call the app asynchronously too.'],
      c: ['key', 'Sync tests → TestClient. Async tests → httpx.AsyncClient with ASGITransport.'],
      show: ['test', 'app', 'ext', 'note'], o: { test: { s: 'bad', sub: 'loop mismatch' }, ext: { s: 'hot', sub: 'real calls from tests' }, note: { t: 'RuntimeError: Task got Future attached to a different loop' } }, f: [['test', 'app', 'bad', 'TestClient + async fixtures'], ['app', 'ext', 'bad', 'real network']], m: ['!yes', '!yes', '!0', '?'] },
    { tag: 'SOLUTION', n: 'AsyncClient', h: 'httpx.AsyncClient with ASGITransport',
      p: ['Mark the test as async with the AnyIO pytest plugin (installed with FastAPI’s dependencies): `@pytest.mark.anyio async def test_quote():`. Inside, `async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac: r = await ac.get("/quote")`. The request goes straight into the ASGI app on the same event loop as your async fixtures.', 'Set `anyio_backend` to `"asyncio"` in a fixture to avoid also running every test on trio.'],
      c: ['tip', 'Define `@pytest.fixture def anyio_backend(): return "asyncio"` in conftest.py.'],
      add: ['ac'], o: { test: { s: 'good' }, ac: { s: 'good' }, note: { t: 'async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac: await ac.get("/quote")' } }, f: [['test', 'ac', 'good', 'await'], ['ac', 'app', 'good', 'ASGI']], m: ['+no', 'yes', '0', '?'] },
    { tag: 'CONCEPT', n: 'Lifespan', h: 'Lifespan with AsyncClient',
      p: ['`ASGITransport` does not run lifespan events by itself. If your app creates its HTTP client or DB engine in lifespan, wrap the test client with the `asgi-lifespan` package: `async with LifespanManager(app) as manager: async with AsyncClient(transport=ASGITransport(app=manager.app), ...)`.', 'Alternatively design dependencies so tests override the lifespan-provided resources (an `HttpDep` dependency returning `request.state.http`) and skip lifespan entirely.'],
      c: ['warn', 'ASGITransport alone does not trigger startup/shutdown; use LifespanManager when the app relies on lifespan.'],
      o: { note: { t: 'async with LifespanManager(app) as m: async with AsyncClient(transport=ASGITransport(app=m.app)) as ac: ...' } } },
    { tag: 'PROBLEM', n: 'Real HTTP', h: 'Tests that call the real shipping API',
      p: ['The quote endpoint calls `https://api.shipco.example/rates`. Tests hit the real API: they are slow (400 ms each), fail when ShipCo has an outage or rate-limits CI, cannot test error handling (how do you make ShipCo return a 503 on demand?), and may cost money.', 'Outbound HTTP must be intercepted in tests.'],
      c: ['warn', 'Tests that call real third-party APIs are slow, flaky and cannot cover failure paths.'],
      o: { ext: { s: 'bad', sub: '400 ms, flaky, rate-limited' }, note: { t: 'CI: 3 of 40 runs failed with httpx.ConnectTimeout to api.shipco.example' } }, m: ['no', '!yes', '0', '!slow'] },
    { tag: 'SOLUTION', n: 'respx', h: 'Mock outbound HTTP with respx',
      p: ['`respx` intercepts httpx at the transport level: `respx_mock.get("https://api.shipco.example/rates").mock(return_value=Response(200, json={"rate": 499}))`. The app’s real httpx code runs unchanged; only the network is replaced. Simulate failures with `Response(503)` or `side_effect=httpx.ConnectTimeout`, and assert what your app sent: `route.calls.last.request.url.params["postcode"]`.', 'Without extra libraries, `httpx.MockTransport(handler)` on an injected client does the same; another reason to provide the client through a dependency.'],
      c: ['key', 'Mock at the HTTP transport: your client code is tested; the network is not.'],
      add: ['mock'], o: { mock: { s: 'good' }, ext: { s: 'dim', sub: 'not called' }, note: { t: 'shipco 503 → our API returns 502 {"title": "Shipping quotes unavailable"} · asserted in 4 ms' } }, f: [['app', 'mock', 'good', 'intercepted'], ['test', 'ac', 'good', ''], ['ac', 'app', 'good', '']], d: ['+ No real network in tests', '+ Failure paths testable'], m: ['no', '+no', '0', '+fast'] },
    { tag: 'SOLUTION', n: 'WebSockets', h: 'Testing WebSocket endpoints',
      p: ['TestClient supports WebSockets: `with client.websocket_connect("/ws/orders/81?ticket=t") as ws: ws.send_json({"lat": 1, "lng": 2}); assert ws.receive_json()["lat"] == 1`. Test rejection too: connecting without a valid ticket raises `WebSocketDisconnect` with code 1008.', 'For broadcast behaviour, open two connections in the same test and check that a message sent on one arrives on the other.'],
      c: ['tip', 'Use `client.websocket_connect` for WebSockets; assert both happy paths and close codes.'],
      add: ['ws'], o: { ws: { s: 'good' }, note: { t: 'with pytest.raises(WebSocketDisconnect) as e: client.websocket_connect("/ws/orders/81") … e.value.code == 1008' } }, f: [['ws', 'app', 'good', 'websocket_connect']], m: ['no', 'no', '+covered', 'fast'] },
    { tag: 'TRADE-OFF', n: 'Sync or async', h: 'Trade-off: do you need async tests?',
      p: ['TestClient works for async endpoints too; it runs them in its own loop. Use plain sync tests whenever the test itself does not need to await anything: they are simpler and just as thorough. Switch to async tests when fixtures or assertions must await (async DB sessions, async factories, checking async side effects) or when you test concurrency within one loop.', 'Mixing both styles in one suite is fine; keep each test consistent.'],
      c: ['key', 'Async endpoints do not require async tests. Async fixtures do.'],
      o: { note: { t: 'sync test + TestClient: default · async test + AsyncClient: when the test awaits' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: async tests and HTTP mocking',
      table: [['Tool', 'Use'], ['`@pytest.mark.anyio`', 'Async test functions'], ['`AsyncClient(transport=ASGITransport(app=app))`', 'Call the app in the same loop'], ['`LifespanManager`', 'Run lifespan with ASGITransport'], ['respx / MockTransport', 'Mock outbound httpx calls'], ['`websocket_connect`', 'Test WebSockets and close codes'], ['Sync by default', 'Async only when the test awaits']],
      c: ['tip', 'Next module: performance.'],
      o: { note: { t: 'Same loop for app and test; no real network.' } }, m: ['no', 'no', 'covered', 'fast'] },
  ],
  code: { title: 'PYTHON', src: `# pip install pytest httpx respx asgi-lifespan "fastapi[standard]"
from contextlib import asynccontextmanager
from typing import Annotated

import httpx
import pytest
import respx
from asgi_lifespan import LifespanManager
from fastapi import Depends, FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect, status
from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient, Response

SHIPCO = "https://api.shipco.example"

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with httpx.AsyncClient(base_url=SHIPCO, timeout=3) as client:
        app.state.http = client
        yield

app = FastAPI(lifespan=lifespan)

def get_http(request: Request) -> httpx.AsyncClient:
    return request.app.state.http

@app.get("/quote")
async def quote(postcode: str, http: Annotated[httpx.AsyncClient, Depends(get_http)]) -> dict:
    try:
        r = await http.get("/rates", params={"postcode": postcode})
        r.raise_for_status()
    except httpx.HTTPError:
        raise HTTPException(502, "Shipping quotes unavailable")
    return {"postcode": postcode, "rate": r.json()["rate"]}

@app.websocket("/ws/echo")
async def echo(ws: WebSocket, token: str = "") -> None:
    if token != "ok":
        await ws.close(code=status.WS_1008_POLICY_VIOLATION)
        return
    await ws.accept()
    while True:
        await ws.send_json(await ws.receive_json())

# ---- tests ----------------------------------------------------------------------
@pytest.fixture
def anyio_backend():
    return "asyncio"

@pytest.fixture
async def ac():
    async with LifespanManager(app) as manager:
        async with AsyncClient(transport=ASGITransport(app=manager.app), base_url="http://test") as client:
            yield client

@pytest.mark.anyio
@respx.mock
async def test_quote_success(ac):
    route = respx.get(f"{SHIPCO}/rates").mock(return_value=Response(200, json={"rate": 499}))
    r = await ac.get("/quote", params={"postcode": "LS1"})
    assert r.status_code == 200 and r.json()["rate"] == 499
    assert route.calls.last.request.url.params["postcode"] == "LS1"

@pytest.mark.anyio
@respx.mock
async def test_quote_upstream_down_is_502(ac):
    respx.get(f"{SHIPCO}/rates").mock(side_effect=httpx.ConnectTimeout("boom"))
    r = await ac.get("/quote", params={"postcode": "LS1"})
    assert r.status_code == 502

def test_websocket_echo():
    with TestClient(app) as client:
        with client.websocket_connect("/ws/echo?token=ok") as ws:
            ws.send_json({"hi": 1})
            assert ws.receive_json() == {"hi": 1}

def test_websocket_rejects_without_token():
    with TestClient(app) as client:
        with pytest.raises(WebSocketDisconnect) as exc:
            with client.websocket_connect("/ws/echo") as ws:
                ws.receive_json()
        assert exc.value.code == 1008` },
  quiz: [
    ['Which client calls a FastAPI app from an async test on the same event loop?', ['requests', 'httpx.AsyncClient with ASGITransport(app=app)', 'TestClient inside asyncio.run'], 1, 'It talks to the ASGI app directly.'],
    ['How do you make a third-party API return 503 in a test?', ['Wait for an outage', 'Mock the httpx route with respx (or MockTransport)', 'Disable the network'], 1, 'Mocking at the transport lets you script any response.'],
    ['Does an async def endpoint require an async test?', ['Yes, always', 'No: TestClient handles async endpoints; use async tests when the test itself awaits', 'Only for POST'], 1, 'Async fixtures are the reason to go async.'],
  ],
},
};
