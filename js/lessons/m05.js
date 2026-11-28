// Module 05 · Errors, Validation & Middleware (detailed)
export default {
'http-exceptions': {
  min: 15,
  learn: ['Raise HTTPException with status, detail and headers', 'Define domain exceptions that know nothing about HTTP', 'Map domain exceptions to responses with exception handlers', 'Return a consistent error body across the API', 'Handle unexpected exceptions without leaking internals', 'Log errors with enough context to debug them'],
  met: ['Error body shapes', 'Tracebacks leaked', 'HTTP code in services', 'Errors with request id'],
  nodes: {
    client: { k: 'user', x: 100, y: 110, n: 2, l: 'Client', sub: 'parses errors' },
    route: { x: 380, y: 110, l: 'Router', i: 'route', sub: 'HTTP layer', w: 170 },
    svc: { x: 660, y: 110, l: 'OrderService', i: 'gear', sub: 'business rules', w: 200 },
    handlers: { x: 380, y: 280, l: 'Exception handlers', i: 'shield', sub: 'domain error → HTTP', w: 230 },
    log: { k: 'doc', x: 660, y: 280, l: 'Error log', i: 'doc', sub: 'traceback + request id', w: 210 },
    shapes: { k: 'chips', x: 150, y: 300, w: 210, l: 'ERROR BODIES', c: ['{"error": ...}', '{"detail": ...}', '{"msg": ...}', 'HTML traceback'] },
    note: { k: 'text', x: 540, y: 430, w: 620, l: 'RESPONSE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Four shapes', h: 'Every endpoint fails differently',
      p: ['Mei’s mobile team keeps a list of the API’s error formats: some endpoints return `{"error": "not found"}` with 200, some `{"detail": "..."}` with 404, one returns `{"msg": ...}`, and an unhandled exception in staging once returned an HTML page with a full Python traceback, including a database hostname.', 'The client code has a different parser for each. Error handling is the part of an API that clients depend on most when things go wrong, and it was designed least.'],
      c: ['key', 'Errors are part of the API contract. One shape, correct status codes, no internals.'],
      show: ['client', 'route', 'svc', 'shapes', 'note'], o: { shapes: { bad: [0, 2, 3] }, note: { t: 'Traceback (most recent call last): ... psycopg.OperationalError: could not connect to db-prod-3.internal' } }, f: [['route', 'client', 'bad', '4 shapes']], m: ['!4', '!yes', '?', '!0'] },
    { tag: 'CONCEPT', n: 'HTTPException', h: 'HTTPException stops the request',
      p: ['`raise HTTPException(status_code=404, detail="Order not found")` aborts the handler wherever it is (even inside a dependency) and FastAPI responds with that status and `{"detail": "Order not found"}`. `detail` can be any JSON-serialisable value, such as a dict with a code. `headers=` adds headers: `WWW-Authenticate` for 401, `Retry-After` for 429/503.', 'Because it is an exception, you do not need to thread error values back through return statements; this keeps happy-path code readable.'],
      c: ['tip', '`detail` can be structured: `detail={"code": "ORDER_NOT_FOUND", "message": "..."}`.'],
      o: { route: { s: 'good', sub: 'raise HTTPException(404)' }, note: { t: 'HTTP/1.1 404 Not Found · {"detail": "Order not found"}' } }, f: [['route', 'client', 'good', '404']] },
    { tag: 'PROBLEM', n: 'HTTP in services', h: 'HTTP leaking into business logic',
      p: ['It is tempting to `raise HTTPException(409, "Order already shipped")` inside `OrderService.cancel()`. Now the service depends on FastAPI. When the same `cancel()` runs from a nightly job or a CLI command, there is no HTTP response to send, and the job crashes with a confusing web exception. Tests of business rules must assert status codes instead of meaning.', 'Business code should say *what* went wrong; the HTTP layer should decide *how* to express it.'],
      c: ['warn', 'Services that raise HTTPException cannot be reused outside FastAPI.'],
      o: { svc: { s: 'bad', sub: 'raise HTTPException(409)' }, note: { t: 'nightly_job.py → OrderService.cancel() → HTTPException 409 … in a cron job' } }, m: ['4', 'yes', '!yes', '0'] },
    { tag: 'SOLUTION', n: 'Domain errors', h: 'Domain exceptions, mapped in one place',
      p: ['Define plain exceptions: `class DomainError(Exception): code = "domain_error"; status = 400`, with subclasses `NotFound(status=404)`, `Conflict(status=409)`, `OrderAlreadyShipped(Conflict)`. Services raise them with a message. Then one handler maps them: `@app.exception_handler(DomainError) async def on_domain(request, exc): return JSONResponse(status_code=exc.status, content={...})`.', 'The service stays framework-free and testable (`pytest.raises(OrderAlreadyShipped)`), and the API produces consistent responses for every domain error, including ones added later.'],
      c: ['key', 'Services raise domain errors; exception handlers translate them to HTTP.'],
      add: ['handlers'], o: { svc: { s: 'good', sub: 'raise OrderAlreadyShipped' }, handlers: { s: 'good' }, note: { t: 'OrderAlreadyShipped → handler → 409 {"type": "order_already_shipped", "title": "...", "status": 409}' } }, f: [['svc', 'handlers', 'good', 'DomainError'], ['handlers', 'client', 'good', '409 JSON']], d: ['+ Business code free of HTTP', '+ One mapping for all domain errors'], m: ['4', 'yes', '+no', '0'] },
    { tag: 'SOLUTION', n: 'One shape', h: 'One error body for the whole API',
      p: ['Pick a format and use it everywhere. **RFC 9457 Problem Details** (`application/problem+json`) is the standard: `{"type": "https://api.example.com/errors/order-already-shipped", "title": "Order already shipped", "status": 409, "detail": "Order 123 shipped on 2026-07-01", "instance": "/orders/123"}`, plus your own fields such as `code` or `errors`.', 'Override FastAPI’s handlers for `HTTPException` (actually `starlette.exceptions.HTTPException`, so 404/405 from routing are covered too) and `RequestValidationError` so they produce the same shape. Now clients need one parser.'],
      c: ['tip', 'Register the handler for `starlette.exceptions.HTTPException` to also catch routing 404 and 405.'],
      o: { shapes: { c: ['application/problem+json'], bad: [], hl: [0] }, note: { t: '{"type": ".../order-already-shipped", "title": "Order already shipped", "status": 409, "detail": "...", "instance": "/orders/123"}' } }, m: ['+1', 'yes', 'no', '0'] },
    { tag: 'PROBLEM', n: 'Unexpected', h: 'The bug you did not anticipate',
      p: ['A `KeyError` deep in a pricing function escapes. With debug settings on, a framework may render the traceback; behind some proxies an HTML error page leaks hostnames. Even Starlette’s default plain `Internal Server Error` text breaks clients expecting JSON, and nothing ties the client’s report (“checkout failed around 14:02”) to a log line.', 'Unexpected errors need a generic, safe response for the client and a detailed log for you.'],
      c: ['warn', 'Never return tracebacks, SQL or hostnames to clients. Never run with debug=True in production.'],
      o: { shapes: { c: ['problem+json', 'plain text 500'], bad: [1], hl: [0] }, log: { s: 'hot', sub: 'no request id' }, note: { t: 'KeyError: "vat_rate" → 500 "Internal Server Error" (text/plain), no way to find the log line' } }, m: ['2', '!yes', 'no', '!0'] },
    { tag: 'SOLUTION', n: 'Catch-all', h: 'A catch-all handler with a request id',
      p: ['`@app.exception_handler(Exception)` returns a generic Problem Details 500 (`"title": "Internal Server Error"`) containing a `request_id`, and logs the exception with `logger.exception(...)` including the same id, path and user. The client shows “Something went wrong (ref 7f3c…)”, support searches the logs for that id, and the full traceback is there.', 'Starlette routes a generic `Exception` handler through its server error middleware, which still re-raises so the ASGI server sees the error; that is expected, and the client gets your JSON.'],
      c: ['key', 'Generic message + request id to the client; full traceback + same id to the logs.'],
      add: ['log'], o: { log: { s: 'good', sub: 'traceback + request_id' }, shapes: { c: ['problem+json (all errors)'], bad: [], hl: [0] }, note: { t: '500 {"type": "about:blank", "title": "Internal Server Error", "status": 500, "request_id": "7f3c9a…"}' } }, f: [['handlers', 'client', 'good', 'safe 500'], ['handlers', 'log', 'good', 'logger.exception']], m: ['1', '+no', 'no', '+all'] },
    { tag: 'TRADE-OFF', n: 'How much detail', h: 'Trade-off: helpful vs revealing',
      p: ['Detailed 4xx messages help clients fix requests: “quantity must be ≤ 50”. But some details help attackers: “password incorrect” vs “email not found” enables account enumeration; “no permission on order 123” confirms that order 123 exists. For auth and authorisation, prefer uniform messages (“invalid credentials”) and 404 for things the caller must not know exist.', 'Machine-readable `type`/`code` values let clients branch on errors without parsing messages, and let you change wording freely.'],
      c: ['tip', 'Be specific about the request’s mistakes; be vague about what exists and why access failed.'],
      o: { note: { t: '422/409: specific · 401: "invalid credentials" · 403 vs 404: hide existence when needed' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: errors done right',
      table: [['Tool', 'Use'], ['`HTTPException`', 'Stop a request with status, detail, headers'], ['Domain exceptions', 'Raised by services, no HTTP'], ['`@app.exception_handler(X)`', 'Map exception type → response'], ['Starlette HTTPException handler', 'Also covers routing 404/405'], ['Problem Details', 'One error shape (RFC 9457)'], ['Catch-all `Exception` handler', 'Safe 500 + request id'], ['Logs', 'Full traceback with the same id']],
      c: ['tip', 'Next: validation errors (422) in detail.'],
      o: { note: { t: 'Say what went wrong, consistently, without revealing internals.' } }, m: ['1', 'no', 'no', 'all'] },
  ],
  code: { title: 'PYTHON', src: `import logging
import uuid

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("api")
app = FastAPI()

# ---- domain layer: no FastAPI imports -------------------------------------------
class DomainError(Exception):
    status = 400
    type = "domain-error"
    title = "Request could not be processed"
    def __init__(self, detail: str):
        super().__init__(detail)
        self.detail = detail

class NotFound(DomainError):
    status, type, title = 404, "not-found", "Resource not found"

class Conflict(DomainError):
    status, type, title = 409, "conflict", "Conflict with current state"

class OrderAlreadyShipped(Conflict):
    type, title = "order-already-shipped", "Order already shipped"

ORDERS = {1: {"id": 1, "status": "shipped"}, 2: {"id": 2, "status": "paid"}}

def cancel_order(order_id: int) -> dict:              # a service function
    order = ORDERS.get(order_id)
    if order is None:
        raise NotFound(f"Order {order_id} does not exist")
    if order["status"] == "shipped":
        raise OrderAlreadyShipped(f"Order {order_id} has already shipped")
    order["status"] = "cancelled"
    return order

# ---- HTTP layer ---------------------------------------------------------------------
def problem(request: Request, status: int, type_: str, title: str, detail: str | None = None, **extra) -> JSONResponse:
    body = {"type": f"https://api.example.com/errors/{type_}", "title": title, "status": status,
            "instance": request.url.path, **({"detail": detail} if detail else {}), **extra}
    return JSONResponse(body, status_code=status, media_type="application/problem+json")

@app.middleware("http")
async def request_id(request: Request, call_next):
    request.state.request_id = request.headers.get("x-request-id") or uuid.uuid4().hex
    response = await call_next(request)
    response.headers["X-Request-ID"] = request.state.request_id
    return response

@app.exception_handler(DomainError)
async def on_domain(request: Request, exc: DomainError):
    return problem(request, exc.status, exc.type, exc.title, exc.detail)

@app.exception_handler(StarletteHTTPException)          # also routing 404 / 405
async def on_http(request: Request, exc: StarletteHTTPException):
    return problem(request, exc.status_code, "http-error", str(exc.detail))

@app.exception_handler(Exception)
async def on_unexpected(request: Request, exc: Exception):
    rid = getattr(request.state, "request_id", "-")
    log.exception("unhandled error", extra={"request_id": rid, "path": request.url.path})
    return problem(request, 500, "internal", "Internal Server Error", request_id=rid)

@app.post("/orders/{order_id}/cancel")
async def cancel(order_id: int) -> dict:
    return cancel_order(order_id)

@app.get("/boom")
async def boom() -> dict:
    return {"vat": {}["vat_rate"]}                    # KeyError → safe 500 + request id

# POST /orders/1/cancel → 409 problem+json · /orders/9/cancel → 404 · GET /nope → 404 problem+json` },
  quiz: [
    ['Why should a service raise `OrderAlreadyShipped` instead of `HTTPException(409)`?', ['It is shorter', 'So the service works outside HTTP and the mapping lives in one handler', 'HTTPException cannot be raised in services'], 1, 'Domain code says what happened; the web layer decides the status.'],
    ['Which exception class should your handler target to also reformat routing 404s?', ['fastapi.HTTPException', 'starlette.exceptions.HTTPException', 'ValueError'], 1, 'Routing raises Starlette’s HTTPException, which FastAPI’s subclasses.'],
    ['What should a 500 response contain?', ['The traceback', 'A generic message and a request id that matches the logs', 'Nothing at all'], 1, 'Clients get a reference; you get the details in logs.'],
  ],
},

'validation-errors': {
  min: 14,
  learn: ['Read every field of a FastAPI 422 response', 'Know the difference between RequestValidationError and ResponseValidationError', 'Customise the 422 body into your error format', 'Add custom error types and messages from validators', 'Decide between 400 and 422', 'Test validation behaviour reliably'],
  met: ['Clients parsing 422', 'Error format', 'Inputs echoed back', 'Tests on messages'],
  nodes: {
    client: { k: 'user', x: 100, y: 110, n: 2, l: 'Mobile app', sub: 'shows field errors' },
    fa: { x: 400, y: 110, l: 'FastAPI', i: 'filter', sub: 'validates request', w: 190 },
    rve: { x: 700, y: 110, l: 'RequestValidationError', i: 'x', sub: 'exc.errors()', w: 250 },
    handler: { x: 700, y: 270, l: 'Custom handler', i: 'shield', sub: '→ problem+json', w: 200 },
    resp: { k: 'doc', x: 400, y: 300, l: '422 body', i: 'doc', sub: 'errors[]', w: 190 },
    note: { k: 'text', x: 500, y: 440, w: 640, l: '422', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'The default 422', h: 'What FastAPI sends by default',
      p: ['A sign-up form posts `{"email": "ada", "age": "abc"}`. FastAPI replies **422** with `{"detail": [{"type": "value_error", "loc": ["body", "email"], "msg": "value is not a valid email address: ...", "input": "ada", "ctx": {...}}, {"type": "int_parsing", "loc": ["body", "age"], "msg": "Input should be a valid integer, unable to parse string as an integer", "input": "abc"}]}`.', 'It is precise and complete. The mobile team still wants a few things: to map `loc` to their form fields, show their own translated messages, and get the same envelope as every other error in the API.'],
      c: ['key', 'Each error item has: `type` (stable code), `loc` (where), `msg` (English text), `input` (what was sent), sometimes `ctx` (constraint values).'],
      show: ['client', 'fa', 'resp', 'note'], o: { resp: { s: 'hot', sub: 'default {"detail": [...]}' }, note: { t: '{"detail": [{"type": "int_parsing", "loc": ["body", "age"], "msg": "Input should be a valid integer…", "input": "abc"}]}' } }, f: [['client', 'fa', 'acc2', 'POST'], ['fa', 'resp', 'good', '422']], m: ['custom code', 'different', 'yes', 'on msg'] },
    { tag: 'CONCEPT', n: 'loc and type', h: 'loc and type are the machine interface',
      p: ['`loc` is a path: first the source (`body`, `query`, `path`, `header`, `cookie`), then field names and list indexes: `["body", "lines", 2, "quantity"]`. For a single body model, `loc[1:]` is the JSON path inside the body. Clients map that to form fields.', '`type` values come from pydantic-core and are stable (`missing`, `string_too_short`, `greater_than`, `int_parsing`, `literal_error`, `value_error`…). Branch and translate on `type` plus `ctx`, never on `msg`, which is English prose that can change between versions.'],
      c: ['tip', 'Clients and tests should key on `type` and `loc`. Treat `msg` as a debugging aid.'],
      o: { note: { t: 'loc ["body","lines",2,"quantity"] → field lines[2].quantity · type greater_than · ctx {"gt": 0}' } } },
    { tag: 'CONCEPT', n: 'Request vs response', h: 'Two validation errors, two meanings',
      p: ['**RequestValidationError** means the client sent bad data: FastAPI returns 422. **ResponseValidationError** means *your* return value did not match the response model: that is a server bug and becomes a 500. They look similar in logs; they mean opposite things.', 'Pydantic `ValidationError` raised inside your own code (for example validating a third-party API response) is also a server-side problem unless you deliberately translate it.'],
      c: ['warn', 'A ResponseValidationError is your bug. Never convert it into a 422 that blames the client.'],
      add: ['rve'], o: { rve: { s: 'good' }, note: { t: 'RequestValidationError → 422 (client) · ResponseValidationError → 500 (server) · ValidationError in your code → 500 unless mapped' } }, f: [['fa', 'rve', 'good', 'raise']] },
    { tag: 'SOLUTION', n: 'Custom handler', h: 'Reshape 422 into your error format',
      p: ['`@app.exception_handler(RequestValidationError) async def on_invalid(request, exc)` receives the exception; `exc.errors()` returns the list. Build your Problem Details body: `{"type": ".../validation", "title": "Invalid request", "status": 422, "errors": [{"field": "lines[2].quantity", "code": "greater_than", "message": "...", "limit": 0}]}`.', 'Drop `input` from the output if requests may contain secrets (passwords in sign-up bodies would otherwise be echoed back). Use `jsonable_encoder` if you keep `ctx`, since it may contain non-JSON values like exceptions.'],
      c: ['warn', 'The default 422 echoes `input`. Remove it for sensitive endpoints so passwords are not reflected in responses or logs.'],
      add: ['handler'], o: { handler: { s: 'good' }, resp: { s: 'good', sub: 'problem+json, errors[]' }, note: { t: '{"title": "Invalid request", "status": 422, "errors": [{"field": "age", "code": "int_parsing", "message": "…"}]}' } }, f: [['rve', 'handler', 'good', 'exc.errors()'], ['handler', 'resp', 'good', 'reshaped'], ['resp', 'client', 'good', '422']], d: ['+ Same envelope as all other errors', '+ Field paths clients can map', '- Echoed sensitive input'], m: ['+type', '+same', '+no', 'on msg'] },
    { tag: 'SOLUTION', n: 'Custom types', h: 'Your own error codes from validators',
      p: ['A `ValueError` in a validator produces `type: value_error` with your message. For a stable custom code, raise `PydanticCustomError("weak_password", "Password must contain a digit", {"min_digits": 1})`. The error then has `type: weak_password` and `ctx: {"min_digits": 1}`, which clients can translate.', 'This is how domain-level input rules (“postcode not valid for this country”) become first-class, machine-readable validation errors rather than free text.'],
      c: ['tip', '`PydanticCustomError(type, message_template, ctx)` gives you stable custom error codes.'],
      o: { note: { t: 'raise PydanticCustomError("weak_password", "Password must contain at least {min_digits} digit", {"min_digits": 1})' } } },
    { tag: 'CASE', n: '400 or 422', h: 'Case: should it be 400?',
      p: ['Some teams prefer 400 for all bad input, matching their older APIs or gateway conventions. You can return 400 from the handler. The common split is: **400** for malformed requests (invalid JSON, wrong content type, unreadable headers) and **422** for well-formed requests whose values fail validation, which is what FastAPI does by default.', 'Whatever you choose, document it in OpenAPI and keep it consistent; changing it later is a breaking change for clients that branch on status codes.'],
      c: ['key', 'Choosing 400 or 422 matters less than being consistent and documenting it.'],
      o: { note: { t: 'malformed JSON → 400 (or 422 json_invalid) · invalid values → 422 · pick one convention, document it' } } },
    { tag: 'SOLUTION', n: 'Testing', h: 'Testing validation without brittle asserts',
      p: ['Test that bad input is rejected, where, and why: `r = client.post("/signup", json={"email": "ada", "age": -1}); assert r.status_code == 422; codes = {(e["field"], e["code"]) for e in r.json()["errors"]}; assert ("age", "greater_than_equal") in codes`. Asserting on codes and fields survives Pydantic message changes.', 'Also unit-test models directly: `with pytest.raises(ValidationError) as e: SignUp(email="ada", age=-1)` and check `e.value.errors()`. It is faster and pinpoints model rules.'],
      c: ['tip', 'Assert on (field, code) pairs, not on messages.'],
      o: { note: { t: 'assert ("age", "greater_than_equal") in {(e["field"], e["code"]) for e in r.json()["errors"]}' } }, m: ['type', 'same', 'no', '+on codes'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: validation errors',
      table: [['Item', 'Meaning'], ['422', 'Request values invalid; handler not run'], ['`loc`', '[source, ...path]'], ['`type` + `ctx`', 'Stable code + constraint values'], ['`msg`', 'Human text; may change'], ['RequestValidationError', 'Client error → 422'], ['ResponseValidationError', 'Server bug → 500'], ['Custom handler', 'Reshape, drop `input` for secrets'], ['PydanticCustomError', 'Custom stable error codes']],
      c: ['tip', 'Next: middleware, code that runs around every request.'],
      o: { note: { t: 'Make 422s easy for machines to read and safe to return.' } }, m: ['type', 'same', 'no', 'on codes'] },
  ],
  code: { title: 'PYTHON', src: `from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel, EmailStr, Field, field_validator
from pydantic_core import PydanticCustomError

app = FastAPI()

class SignUp(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12)
    age: int = Field(ge=13)

    @field_validator("password")
    @classmethod
    def has_digit(cls, v: str) -> str:
        if not any(c.isdigit() for c in v):
            raise PydanticCustomError("weak_password",
                                      "Password must contain at least {min_digits} digit",
                                      {"min_digits": 1})
        return v

def field_path(loc: tuple) -> str:
    parts = [p for p in loc[1:]] if loc and loc[0] == "body" else list(loc)
    out = ""
    for p in parts:
        out += f"[{p}]" if isinstance(p, int) else (f".{p}" if out else str(p))
    return out or str(loc[0])

SENSITIVE = {"password"}

@app.exception_handler(RequestValidationError)
async def on_invalid(request: Request, exc: RequestValidationError):
    errors = []
    for e in exc.errors():
        item = {"field": field_path(tuple(e["loc"])), "source": e["loc"][0],
                "code": e["type"], "message": e["msg"]}
        if e.get("ctx"):
            item["ctx"] = jsonable_encoder(e["ctx"], custom_encoder={Exception: str})
        if not SENSITIVE & {str(p) for p in e["loc"]}:
            item["input"] = jsonable_encoder(e.get("input"))   # never echo passwords
        errors.append(item)
    return JSONResponse(status_code=422, media_type="application/problem+json", content={
        "type": "https://api.example.com/errors/validation", "title": "Invalid request",
        "status": 422, "instance": request.url.path, "errors": errors})

@app.post("/signup", status_code=201)
async def signup(body: SignUp) -> dict:
    return {"email": body.email}

client = TestClient(app)
r = client.post("/signup", json={"email": "ada", "password": "letmeinplease", "age": 9})
assert r.status_code == 422
codes = {(e["field"], e["code"]) for e in r.json()["errors"]}
assert ("age", "greater_than_equal") in codes
assert ("password", "weak_password") in codes
assert all("input" not in e for e in r.json()["errors"] if e["field"] == "password")
print(r.json())` },
  quiz: [
    ['What should clients branch on in a 422 error item?', ['msg', 'type and loc', 'input'], 1, 'msg is human text that may change.'],
    ['Your endpoint returns data that does not match its response model. What status results?', ['422', '500', '400'], 1, 'ResponseValidationError is a server bug.'],
    ['Why remove `input` from 422 items on a sign-up endpoint?', ['It is too long', 'It may echo the password back into responses and logs', 'Clients cannot parse it'], 1, 'The default includes the offending input.'],
  ],
},

'middleware': {
  min: 15,
  learn: ['Explain the middleware “onion” around every request', 'Write function middleware with @app.middleware("http")', 'Add request IDs and timing headers', 'Configure CORS, GZip and TrustedHost correctly', 'Know the limits of BaseHTTPMiddleware and when to write pure ASGI middleware', 'Choose between middleware and dependencies'],
  met: ['Requests with id', 'Timing visibility', 'CORS errors', 'Per-request overhead'],
  nodes: {
    client: { k: 'user', x: 90, y: 230, n: 2, l: 'Browser', sub: 'app.example.com' },
    cors: { x: 300, y: 230, l: 'CORSMiddleware', i: 'globe', sub: 'outermost', w: 190 },
    rid: { x: 500, y: 230, l: 'RequestID', i: 'key', sub: 'X-Request-ID', w: 160 },
    timing: { x: 690, y: 230, l: 'Timing', i: 'clock', sub: 'Server-Timing', w: 150 },
    router: { x: 880, y: 230, l: 'Router + endpoint', i: 'code', sub: 'your code', w: 180 },
    note: { k: 'text', x: 500, y: 420, w: 620, l: 'ORDER', t: '—' },
    gzip: { x: 500, y: 90, l: 'GZipMiddleware', i: 'layers', sub: 'compress ≥ 1 KB', w: 200 },
  },
  steps: [
    { tag: 'SETUP', n: 'Cross-cutting', h: 'Things every request needs',
      p: ['Ravi wants every request to get a request ID (taken from the incoming `X-Request-ID` or generated), every response to carry `X-Request-ID` and a `Server-Timing` header, the browser frontend on another origin to be allowed to call the API, and large JSON responses to be compressed.', 'None of this belongs to any endpoint. Putting it in 60 endpoints (or even in 60 dependency declarations) would be repetitive and easy to forget, and some of it must act on the *response*, which dependencies do not touch.'],
      c: ['key', 'Middleware wraps the whole app: it sees every request before routing and every response after it.'],
      show: ['client', 'router', 'note'], o: { note: { t: 'request id · timing · CORS · compression → needed for every request, owned by no endpoint' } }, f: [['client', 'router', 'acc2', 'request']], m: ['!0%', '!none', '!blocked', '–'] },
    { tag: 'CONCEPT', n: 'The onion', h: 'Middleware is an onion',
      p: ['Each middleware receives the request, can act on it, calls the next layer (`await call_next(request)`), receives the response, can act on it, and returns it. Stack several and you get an onion: the request goes in through every layer to the router, the response comes back out through them in reverse.', 'In Starlette, `app.add_middleware(X)` adds X as the **outermost** layer so far. So the last middleware you add runs first on the request. Order matters: CORS must be outermost so even error responses get CORS headers.'],
      c: ['warn', 'The last `add_middleware` call is the outermost layer. Add CORS last (or reason carefully about order).'],
      add: ['cors', 'rid', 'timing'], o: { note: { t: 'request → CORS → RequestID → Timing → router → endpoint → Timing → RequestID → CORS → response' } }, f: [['client', 'cors', 'acc2', ''], ['cors', 'rid', 'acc2', ''], ['rid', 'timing', 'acc2', ''], ['timing', 'router', 'acc2', '']] },
    { tag: 'SOLUTION', n: 'Function middleware', h: '@app.middleware("http"): request id and timing',
      p: ['`@app.middleware("http") async def add_request_id(request, call_next):` reads or creates the id, stores it on `request.state.request_id` (endpoints and exception handlers can read it), calls `response = await call_next(request)`, sets `response.headers["X-Request-ID"]`, and returns. A timing middleware records `time.perf_counter()` before and after and sets `Server-Timing: app;dur=12.3`.', 'Use `contextvars` to make the id available to logging anywhere, without passing `request` around: a logging filter reads the context variable and adds it to every log line.'],
      c: ['tip', 'Put the request id in a ContextVar so every log line in that request can include it.'],
      o: { rid: { s: 'good' }, timing: { s: 'good' }, note: { t: 'X-Request-ID: 7f3c9a2e… · Server-Timing: app;dur=12.4' } }, f: [['client', 'cors', 'acc2', ''], ['cors', 'rid', 'good', 'id'], ['rid', 'timing', 'good', 'start'], ['timing', 'router', 'good', ''], ['router', 'timing', 'good', 'response']], d: ['+ Every response carries an id and timing', '+ Logs correlate by request id'], m: ['+100%', '+every response', '!blocked', '+~0.1 ms'] },
    { tag: 'PROBLEM', n: 'CORS', h: 'The browser blocks the frontend',
      p: ['The React app at `https://app.example.com` calls `https://api.example.com/orders` with an `Authorization` header. The browser first sends a **preflight** `OPTIONS` request asking whether that origin, method and header are allowed. The API answers 405 (no OPTIONS route) with no CORS headers, and the browser blocks the real request: “has been blocked by CORS policy”.', 'curl and Postman work fine, which confuses everyone: CORS is enforced by browsers, not by servers.'],
      c: ['key', 'CORS is a browser rule. The server only declares which origins may read its responses.'],
      o: { cors: { s: 'bad', sub: 'not configured' }, client: { s: 'bad' }, note: { t: 'Access to fetch at api.example.com from origin app.example.com has been blocked by CORS policy' } }, f: [['client', 'cors', 'bad', 'OPTIONS → 405']], m: ['100%', 'every response', '!blocked', '~0.1 ms'] },
    { tag: 'SOLUTION', n: 'CORSMiddleware', h: 'Configure CORS precisely',
      p: ['`app.add_middleware(CORSMiddleware, allow_origins=["https://app.example.com"], allow_methods=["GET", "POST", "PATCH", "DELETE"], allow_headers=["Authorization", "Content-Type", "X-Request-ID"], allow_credentials=True, expose_headers=["X-Request-ID"], max_age=600)`. Preflights are answered by the middleware; real responses get `Access-Control-Allow-Origin` for allowed origins.', 'Never combine `allow_origins=["*"]` with credentials (browsers reject it anyway), and do not reflect arbitrary origins. List exact origins per environment from settings. `expose_headers` lets frontend code read custom response headers.'],
      c: ['warn', 'Wildcard origins with cookies or tokens is a security hole. List exact origins from settings.'],
      o: { cors: { s: 'good', sub: 'app.example.com allowed' }, client: { s: 'good' }, note: { t: 'OPTIONS → 200 Access-Control-Allow-Origin: https://app.example.com · Allow-Headers: Authorization, …' } }, f: [['client', 'cors', 'good', 'preflight ok'], ['cors', 'rid', 'good', ''], ['rid', 'timing', 'good', ''], ['timing', 'router', 'good', '']], m: ['100%', 'every response', '+ok', '~0.1 ms'] },
    { tag: 'SOLUTION', n: 'Built-ins', h: 'GZip, TrustedHost, HTTPS redirect',
      p: ['`GZipMiddleware(minimum_size=1000)` compresses responses over 1 KB when the client accepts gzip, often shrinking JSON lists by 70–90%. `TrustedHostMiddleware(allowed_hosts=["api.example.com"])` rejects requests with forged `Host` headers. `HTTPSRedirectMiddleware` redirects HTTP to HTTPS, though TLS and redirects are usually handled by the reverse proxy or load balancer.', 'Compression costs CPU; if your proxy (nginx, a CDN) already compresses, do not do it twice.'],
      c: ['tip', 'Let the edge (proxy/CDN) do TLS and often compression; keep app middleware for app concerns.'],
      add: ['gzip'], o: { gzip: { s: 'good', sub: '480 KB → 61 KB' }, note: { t: 'GZipMiddleware(minimum_size=1000) · TrustedHostMiddleware(allowed_hosts=["api.example.com"])' } }, f: [['gzip', 'client', 'good', 'gzip']] },
    { tag: 'TRADE-OFF', n: 'Pure ASGI', h: 'Trade-off: BaseHTTPMiddleware vs pure ASGI',
      p: ['`@app.middleware("http")` is built on Starlette’s `BaseHTTPMiddleware`: easy to write, but it adds some overhead per request and has had historical issues with streaming responses and contextvars propagation. For high-traffic or streaming-heavy apps, write **pure ASGI middleware**: a class with `async def __call__(self, scope, receive, send)` that wraps `send` to modify headers.', 'It is more code, but it never buffers bodies and works with WebSockets and streaming. Libraries such as asgi-correlation-id provide ready-made pure ASGI request-id middleware.'],
      c: ['tip', 'Start with `@app.middleware("http")`; switch hot or streaming paths to pure ASGI middleware when it matters.'],
      o: { note: { t: 'class RequestID: async def __call__(self, scope, receive, send): wrap send → add header on http.response.start' } } },
    { tag: 'CASE', n: 'Middleware or Depends', h: 'Case: middleware or dependency?',
      p: ['Use **middleware** when the concern applies to every request (including 404s and docs), needs the response (headers, timing, compression), or must run before routing. Use **dependencies** when it applies to some routes, needs route-specific config, needs validated parameters, or should appear in OpenAPI (auth schemes, pagination).', 'Authentication is usually a dependency: it needs to know which routes are public, it produces a typed `User`, and it documents the security scheme. Rate limiting can be either: global limits in middleware or at the proxy, per-route limits as dependencies.'],
      c: ['key', 'Every request + response-level → middleware. Route-specific + typed values → dependency.'],
      o: { note: { t: 'middleware: request id, timing, CORS, gzip, security headers · dependency: auth, permissions, db session, pagination' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: middleware',
      table: [['Tool', 'Use'], ['`@app.middleware("http")`', 'Simple request/response wrapper'], ['`add_middleware` order', 'Last added = outermost'], ['`request.state`', 'Pass data to handlers'], ['ContextVar', 'Request id in every log line'], ['CORSMiddleware', 'Exact origins, outermost'], ['GZip / TrustedHost', 'Compression, Host header checks'], ['Pure ASGI', 'Streaming-safe, lower overhead']],
      c: ['tip', 'Next: lifespan, startup and graceful shutdown.'],
      o: { note: { t: 'Wrap every request once, in the right order.' } }, m: ['100%', 'every response', 'ok', '~0.1 ms'] },
  ],
  code: { title: 'PYTHON', src: `import logging
import time
import uuid
from contextvars import ContextVar

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

request_id_var: ContextVar[str] = ContextVar("request_id", default="-")

class RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_var.get()
        return True

handler = logging.StreamHandler()
handler.addFilter(RequestIdFilter())
handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s [%(request_id)s] %(message)s"))
log = logging.getLogger("api")
log.addHandler(handler)
log.setLevel(logging.INFO)

app = FastAPI()

@app.middleware("http")
async def timing(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    response.headers["Server-Timing"] = f"app;dur={(time.perf_counter() - start) * 1000:.1f}"
    return response

@app.middleware("http")                       # added after timing → wraps it (outer)
async def request_id(request: Request, call_next):
    rid = request.headers.get("x-request-id") or uuid.uuid4().hex
    request.state.request_id = rid
    token = request_id_var.set(rid)
    try:
        response = await call_next(request)
    finally:
        request_id_var.reset(token)
    response.headers["X-Request-ID"] = rid
    return response

# Pure ASGI alternative (streaming-safe):
class SecurityHeaders:
    def __init__(self, app):
        self.app = app
    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                message.setdefault("headers", []).extend([
                    (b"x-content-type-options", b"nosniff"),
                    (b"referrer-policy", b"no-referrer")])
            await send(message)
        await self.app(scope, receive, send_wrapper)

app.add_middleware(SecurityHeaders)
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["api.example.com", "localhost", "127.0.0.1", "testserver"])
app.add_middleware(                            # added last → outermost
    CORSMiddleware,
    allow_origins=["https://app.example.com", "http://localhost:5173"],
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
    allow_credentials=True,
    expose_headers=["X-Request-ID", "Server-Timing"],
    max_age=600,
)

@app.get("/orders")
async def orders() -> list[dict]:
    log.info("listing orders")                 # log line includes the request id
    return [{"id": i, "note": "x" * 50} for i in range(100)]   # > 1 KB → gzipped` },
  quiz: [
    ['With `add_middleware(A)` then `add_middleware(B)`, which runs first on the request?', ['A', 'B', 'They run in parallel'], 1, 'Each add wraps the existing stack, so B is outermost.'],
    ['curl works but the browser reports a CORS error. Why?', ['The API is down', 'CORS is enforced by browsers; the API did not allow that origin/preflight', 'curl bypasses HTTPS'], 1, 'Configure CORSMiddleware with the exact frontend origin.'],
    ['Authentication with a typed current user is usually best as…', ['Middleware', 'A dependency', 'A lifespan handler'], 1, 'It is route-specific, typed and documented in OpenAPI.'],
  ],
},

'lifespan-events': {
  min: 14,
  learn: ['Use the lifespan context manager for startup and shutdown', 'Create shared resources once and close them cleanly', 'Pass resources to endpoints via state and dependencies', 'Fail fast at startup when configuration or dependencies are broken', 'Understand graceful shutdown under Uvicorn and orchestrators', 'Avoid slow startups and import-time side effects'],
  met: ['Startup failures found', 'Connections leaked on deploy', 'Requests dropped on deploy', 'Startup time'],
  nodes: {
    uv: { x: 130, y: 110, l: 'Uvicorn', i: 'server', sub: 'starts / stops app', w: 170 },
    life: { x: 430, y: 110, l: 'lifespan()', i: 'clock', sub: 'before yield / after yield', w: 230 },
    pool: { k: 'db', x: 760, y: 70, l: 'DB engine', i: 'db', sub: 'pool', w: 160 },
    http: { x: 760, y: 190, l: 'httpx.AsyncClient', i: 'globe', sub: 'keep-alive', w: 200 },
    model: { x: 760, y: 310, l: 'ML model', i: 'brain', sub: '400 MB, load once', w: 190 },
    eps: { x: 430, y: 300, l: 'Endpoints', i: 'code', sub: 'use shared resources', w: 190 },
    note: { k: 'text', x: 400, y: 440, w: 620, l: 'LOG', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Import-time setup', h: 'Resources created at import time',
      p: ['Mei’s `main.py` creates the database engine, an HTTP client and loads a 400 MB recommendation model at module level, the moment Python imports the file. Tests that import anything from `app.main` now try to load the model and connect to production-like services. Nothing is ever closed: on each deploy, open connections are simply dropped.', 'When the model file is missing, the import fails with a long traceback that does not say which setting was wrong.'],
      c: ['warn', 'Import-time side effects make tests slow and fragile and give no chance to clean up.'],
      show: ['uv', 'pool', 'http', 'model', 'note'], o: { model: { s: 'hot', sub: 'loaded on import' }, http: { s: 'hot', sub: 'never closed' }, note: { t: 'import app.main → connect DB, open client, load 400 MB model… even in unit tests' } }, m: ['!late', '!yes', '?', '!slow tests'] },
    { tag: 'CONCEPT', n: 'lifespan', h: 'The lifespan context manager',
      p: ['FastAPI accepts `lifespan=`: an async context manager. Code before `yield` runs once when the server starts, before any request is accepted. Code after `yield` runs once when the server shuts down, after requests stop. `@asynccontextmanager async def lifespan(app): <startup>; yield; <shutdown>` and `app = FastAPI(lifespan=lifespan)`.', 'It replaces the older `@app.on_event("startup")` / `"shutdown"` hooks, which are deprecated. One function holds both halves, so whatever you open you visibly close.'],
      c: ['key', 'Before yield: create shared resources. After yield: release them. `on_event` is deprecated.'],
      add: ['life'], o: { life: { s: 'good' }, note: { t: '@asynccontextmanager async def lifespan(app): engine = ...; client = ...; yield; await client.aclose(); await engine.dispose()' } }, f: [['uv', 'life', 'good', 'startup / shutdown']] },
    { tag: 'SOLUTION', n: 'Shared resources', h: 'Create once, share with every request',
      p: ['Inside lifespan, create the engine, the `httpx.AsyncClient` and load the model, then expose them. Two options: assign to `app.state.http = client`, or `yield {"http": client, "model": model}` (a lifespan state dict, available as `request.state.http` in each request). Tiny dependencies return them, so endpoints declare `http: HttpDep` and tests can override.', 'After `yield`, `await client.aclose()` and `await engine.dispose()` close connections cleanly, so the database sees orderly disconnects instead of abrupt drops.'],
      c: ['tip', 'Yielding a dict from lifespan gives typed-ish per-request access via `request.state` without globals.'],
      add: ['eps'], o: { pool: { s: 'good' }, http: { s: 'good', sub: 'closed on shutdown' }, model: { s: 'good', sub: 'loaded at startup' }, eps: { s: 'good' }, note: { t: 'startup: engine ✓ http ✓ model ✓ (2.1 s) · shutdown: http closed · engine disposed' } }, f: [['life', 'pool', 'good', 'create'], ['life', 'http', 'good', 'create'], ['life', 'model', 'good', 'load'], ['http', 'eps', 'good', 'shared'], ['model', 'eps', 'good', 'shared']], d: ['+ Created once, closed cleanly', '+ Tests import the app without side effects'], m: ['late', '+no', '?', '+fast tests'] },
    { tag: 'SOLUTION', n: 'Fail fast', h: 'Fail fast at startup',
      p: ['Startup is the right time to check what the app cannot live without: settings parse (pydantic-settings raises on missing `DATABASE_URL`), the model file exists, and optionally `SELECT 1` against the database. If something is wrong, raise: Uvicorn logs “Application startup failed. Exiting.” and the deploy fails before taking traffic.', 'Be careful with hard dependencies on *other services*: if a recommendations API is down at deploy time, should your whole API refuse to start? Usually not. Check critical internals at startup; let readiness checks and retries handle external services.'],
      c: ['key', 'Missing config or broken internals → fail at startup. Flaky external services → handle at runtime.'],
      o: { life: { sub: 'validates settings + SELECT 1' }, note: { t: 'ERROR: Application startup failed. Exiting.  ← DATABASE_URL missing (caught before any request)' } }, m: ['+startup', 'no', '?', 'fast tests'] },
    { tag: 'PROBLEM', n: 'Dropped requests', h: 'Deploys that drop requests',
      p: ['During each deploy the orchestrator stops the old container. Requests in flight (a 3 s report, an upload) are cut off with connection resets, and the payment webhook handler is killed halfway through. Clients see errors on every release.', 'Clean shutdown needs cooperation: the process must stop accepting new connections, finish in-flight requests within a deadline, then run lifespan shutdown.'],
      c: ['warn', 'SIGKILL gives no chance to finish anything. Make sure your process gets SIGTERM and enough time.'],
      o: { eps: { s: 'bad', sub: 'killed mid-request' }, note: { t: 'Container stopped → in-flight requests: connection reset by peer' } }, m: ['startup', 'no', '!dozens', 'fast tests'] },
    { tag: 'SOLUTION', n: 'Graceful shutdown', h: 'Graceful shutdown with Uvicorn',
      p: ['On SIGTERM, Uvicorn stops accepting new connections, waits for in-flight requests to complete (bounded by `--timeout-graceful-shutdown`), then runs the lifespan shutdown half. Configure the orchestrator’s grace period to be longer (Kubernetes `terminationGracePeriodSeconds`, Docker `stop_grace_period`), run Uvicorn as PID 1 or under a proper init so it actually receives the signal (exec-form `CMD`).', 'Pair it with readiness: mark the instance not-ready first so the load balancer stops sending new traffic, then shut down. The deployment module shows the full setup.'],
      c: ['tip', 'Exec-form CMD + SIGTERM + graceful timeout < orchestrator grace period = zero dropped requests.'],
      o: { eps: { s: 'good', sub: 'finishes in-flight work' }, life: { s: 'good', sub: 'shutdown after drain' }, note: { t: 'SIGTERM → stop accepting → drain (≤ 20 s) → lifespan shutdown → exit 0' } }, m: ['startup', 'no', '+0', 'fast tests'] },
    { tag: 'TRADE-OFF', n: 'Startup cost', h: 'Trade-off: heavy startup',
      p: ['Loading big models or warming caches at startup makes the first request fast but slows deploys, autoscaling and restarts: a new instance cannot serve until it finishes. Each Uvicorn worker process runs lifespan separately, so four workers load the model four times (memory × 4).', 'Options: keep heavy models in a separate inference service, lazy-load on first use behind a lock, or use fewer workers with more async concurrency. Keep startup under a few seconds when you can.'],
      c: ['warn', 'Lifespan runs once per worker process. Four workers = four copies of anything loaded there.'],
      o: { model: { s: 'hot', sub: '×4 workers = 1.6 GB' }, note: { t: 'workers=4 → lifespan runs 4× → model loaded 4× → 1.6 GB RAM' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: lifespan and shutdown',
      table: [['Concept', 'Rule'], ['`lifespan=`', 'Async context manager for startup/shutdown'], ['Before yield', 'Create engines, clients, load models'], ['After yield', 'Close / dispose them'], ['Expose resources', '`app.state` or yielded state + dependency'], ['Fail fast', 'Raise on broken config/internals'], ['Graceful shutdown', 'SIGTERM, drain, then lifespan shutdown'], ['Per worker', 'Lifespan runs in every worker process']],
      c: ['tip', 'Next module: authentication and authorization.'],
      o: { model: { s: 'good' }, note: { t: 'Open once, share safely, close cleanly.' } }, m: ['startup', 'no', '0', 'fast tests'] },
  ],
  code: { title: 'PYTHON', src: `from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated, TypedDict

import httpx
from fastapi import Depends, FastAPI, Request
from pydantic_settings import BaseSettings
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

class Settings(BaseSettings):
    database_url: str = "sqlite+aiosqlite:///./app.db"
    upstream_url: str = "https://httpbin.org"

class State(TypedDict):
    engine: AsyncEngine
    http: httpx.AsyncClient
    model: dict

def load_model() -> dict:
    return {"weights": [0.1, 0.4, 0.5]}           # stands in for a large model

@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[State]:
    settings = Settings()                          # fails fast if config is invalid
    engine = create_async_engine(settings.database_url, pool_pre_ping=True)
    async with engine.connect() as conn:           # fail fast if the DB is unreachable
        await conn.execute(text("SELECT 1"))
    http = httpx.AsyncClient(base_url=settings.upstream_url, timeout=10)
    model = load_model()
    print("startup complete")
    try:
        yield {"engine": engine, "http": http, "model": model}   # → request.state.*
    finally:
        await http.aclose()                        # shutdown: after in-flight requests drain
        await engine.dispose()
        print("shutdown complete")

app = FastAPI(lifespan=lifespan)

def get_http(request: Request) -> httpx.AsyncClient:
    return request.state.http

def get_model(request: Request) -> dict:
    return request.state.model

HttpDep = Annotated[httpx.AsyncClient, Depends(get_http)]
ModelDep = Annotated[dict, Depends(get_model)]

@app.get("/recommend")
async def recommend(model: ModelDep) -> dict:
    return {"top": max(model["weights"])}

@app.get("/upstream")
async def upstream(http: HttpDep) -> dict:
    r = await http.get("/get")
    return {"status": r.status_code}

# Run: uvicorn main:app --timeout-graceful-shutdown 20
# Docker: CMD ["uvicorn", "main:app", "--host", "0.0.0.0"]   (exec form → receives SIGTERM)
# Tests: with TestClient(app) as client: ...   # runs lifespan startup/shutdown` },
  quiz: [
    ['What replaces `@app.on_event("startup")` in modern FastAPI?', ['Middleware', 'The lifespan context manager', 'A dependency'], 1, 'on_event is deprecated.'],
    ['With 4 Uvicorn workers, how many times does lifespan startup run?', ['Once', 'Four times, once per worker process', 'Once per request'], 1, 'Each worker is a separate process with its own app instance.'],
    ['A required DATABASE_URL is missing. Best behaviour?', ['Start anyway and fail on first query', 'Fail at startup so the deploy fails before taking traffic', 'Use a default production URL'], 1, 'Fail fast on broken configuration.'],
  ],
},
};
