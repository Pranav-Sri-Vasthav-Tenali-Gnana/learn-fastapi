// Module 02 · FastAPI Basics (detailed)
export default {
'first-app': {
  min: 14,
  learn: ['Explain what ASGI is and where Uvicorn fits', 'Create and run a minimal FastAPI app', 'Understand path operations and decorators', 'Use the interactive docs at /docs and /redoc', 'Read the generated OpenAPI schema', 'Lay out a small project sensibly'],
  met: ['Lines of code', 'Docs written by hand', 'Time to first call', 'Server reload'],
  nodes: {
    client: { k: 'user', x: 100, y: 110, n: 2, l: 'Browser / curl', sub: 'GET /health' },
    uv: { x: 360, y: 110, l: 'Uvicorn', i: 'server', sub: 'ASGI server', w: 190 },
    star: { x: 620, y: 110, l: 'Starlette', i: 'route', sub: 'routing, requests', w: 180 },
    fa: { x: 620, y: 260, l: 'FastAPI', i: 'bolt', sub: 'params, validation, docs', w: 230 },
    fn: { x: 880, y: 260, l: 'health()', i: 'code', sub: 'your function', w: 150 },
    schema: { k: 'doc', x: 360, y: 300, l: '/openapi.json', i: 'doc', sub: 'OpenAPI 3.1', w: 200 },
    docs: { x: 140, y: 300, l: '/docs', i: 'eye', sub: 'Swagger UI', w: 160 },
    note: { k: 'text', x: 560, y: 430, w: 600, l: 'TERMINAL', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'The goal', h: 'A health endpoint in five lines',
      p: ['Ravi needs a tiny service for the warehouse team: `GET /health` returns `{"status": "ok"}` and `GET /items/{item_id}` returns an item. In a hand-rolled framework this means wiring a server, a router, JSON encoding, error handling and a docs page.', 'FastAPI’s promise is that the five lines that describe the endpoints are all you write: the server, parsing, validation, JSON and documentation come from the framework and from the type hints you already learned.'],
      c: ['key', 'FastAPI = Starlette (web toolkit) + Pydantic (validation) + automatic OpenAPI docs, driven by type hints.'],
      show: ['client', 'fn', 'note'], o: { note: { t: 'from fastapi import FastAPI · app = FastAPI() · @app.get("/health") def health(): return {"status": "ok"}' } }, f: [], m: ['5', '–', '–', '–'] },
    { tag: 'CONCEPT', n: 'ASGI', h: 'ASGI: the contract between server and app',
      p: ['**ASGI** (Asynchronous Server Gateway Interface) is the standard that lets any async Python web server talk to any async app. The app is just an async callable `app(scope, receive, send)`: `scope` describes the connection (HTTP or WebSocket, path, headers), `receive` yields incoming messages (body chunks), `send` emits the response start and body.', '**Uvicorn** is the ASGI server: it owns the socket, parses HTTP with a fast parser, runs the event loop and calls your app for each request. Starlette implements routing, requests, responses and middleware on top of ASGI; FastAPI subclasses Starlette and adds parameter handling, validation and docs.'],
      c: ['tip', 'ASGI is the async successor of WSGI. It supports long-lived connections (WebSockets, streaming) that WSGI cannot.'],
      add: ['uv', 'star', 'fa'], o: { note: { t: 'client → Uvicorn (HTTP parsing, event loop) → Starlette (routing) → FastAPI (params, validation) → your function' } }, f: [['client', 'uv', 'acc2', 'HTTP'], ['uv', 'star', 'good', 'ASGI call'], ['star', 'fa', 'good', 'route'], ['fa', 'fn', 'good', 'call']] },
    { tag: 'SOLUTION', n: 'Run it', h: 'Install and run in development',
      p: ['`pip install "fastapi[standard]"` installs FastAPI plus Uvicorn, the `fastapi` CLI and common extras. With the code in `main.py`, run `fastapi dev main.py`: it starts Uvicorn on `http://127.0.0.1:8000` with **auto-reload**, so saving a file restarts the server in a second. The equivalent raw command is `uvicorn main:app --reload`, where `main:app` means “the `app` object in module `main`”.', 'For production use `fastapi run main.py` (no reload, listens on 0.0.0.0) or Uvicorn/Gunicorn with workers, covered in the deployment module.'],
      c: ['warn', 'Never use `--reload` in production: it watches files and runs a single process.'],
      o: { uv: { s: 'good', sub: 'reload on save' }, note: { t: '$ fastapi dev main.py  →  Uvicorn running on http://127.0.0.1:8000 · Started reloader process' } }, m: ['5', '–', '+1 min', '+on save'] },
    { tag: 'CONCEPT', n: 'Path operations', h: 'Decorators map method + path to a function',
      p: ['`@app.get("/health")` registers a **path operation**: HTTP method GET on path `/health` is handled by the function below. There are decorators for every method: `@app.post`, `@app.put`, `@app.patch`, `@app.delete`. The function’s return value (a dict, list, Pydantic model, or many other types) is converted to JSON with `jsonable_encoder` and sent with status 200 by default.', 'Routes are matched in the order they are declared. A fixed path like `/items/featured` must be declared *before* `/items/{item_id}`, or the parameterised route will capture “featured” and fail to convert it to an int.'],
      c: ['warn', 'Declare fixed paths before parameterised ones that could match them.'],
      o: { fn: { s: 'good', l: 'get_item(item_id: int)' }, note: { t: '@app.get("/items/featured") first · then @app.get("/items/{item_id}") · otherwise "featured" → 422' } } },
    { tag: 'SOLUTION', n: '/docs', h: 'Interactive docs for free',
      p: ['Open `http://127.0.0.1:8000/docs`: Swagger UI lists every endpoint with its parameters, request body schema, response schema and status codes, and a **Try it out** button that sends real requests. `/redoc` shows the same information in a reading-friendly layout. Nobody wrote this documentation; it is generated from your code.', 'Because it is generated, it never drifts. Add a parameter and it appears; change a type and the schema changes. This is what makes FastAPI especially productive for teams with frontend or mobile clients.'],
      c: ['tip', 'Use `/docs` as your first manual test client while developing.'],
      add: ['docs'], o: { docs: { s: 'good' }, note: { t: 'GET /docs → Swagger UI · GET /redoc → ReDoc · both generated from the code' } }, f: [['docs', 'uv', 'acc2', 'try it out']], m: ['5', '+0', '+1 min', 'on save'] },
    { tag: 'CONCEPT', n: 'OpenAPI', h: 'The OpenAPI schema behind the docs',
      p: ['Both doc pages are renderers of one JSON document at `/openapi.json`, an **OpenAPI 3.1** description of the API: paths, parameters, JSON Schemas for bodies and responses (derived from Pydantic models), security schemes and tags. FastAPI builds it once on first request from the declared routes.', 'The schema is useful beyond docs: generate typed TypeScript or Python clients (openapi-typescript, openapi-generator), import into Postman, run contract tests, or diff it in CI to detect breaking changes.'],
      c: ['key', 'Your code produces a machine-readable contract. Treat `/openapi.json` as an artifact you can test and diff.'],
      add: ['schema'], o: { schema: { s: 'good' }, note: { t: '{"openapi": "3.1.0", "paths": {"/items/{item_id}": {"get": {"parameters": [{"name": "item_id", "in": "path", "schema": {"type": "integer"}}]}}}}' } }, f: [['fa', 'schema', 'good', 'generate'], ['schema', 'docs', 'good', 'render']] },
    { tag: 'SOLUTION', n: 'Metadata', h: 'Make the docs worth reading',
      p: ['`FastAPI(title="Warehouse API", version="1.2.0", description="...")` sets the header of the docs. On each operation, `summary=`, `description=` (or the function docstring), `tags=["items"]` for grouping, `response_description=` and `deprecated=True` enrich the schema. Field descriptions and `examples` on Pydantic models appear in the body schemas.', 'In production you may hide the docs (`docs_url=None, redoc_url=None, openapi_url=None`) for internal or sensitive APIs, or protect them behind auth.'],
      c: ['tip', 'Docstrings become descriptions. Write the docstring for the API consumer, not for yourself.'],
      o: { note: { t: 'app = FastAPI(title="Warehouse API", version="1.2.0") · @app.get("/items/{item_id}", tags=["items"], summary="Get one item")' } } },
    { tag: 'CASE', n: 'Project layout', h: 'Case: from one file to a package',
      p: ['One `main.py` is perfect for learning. Past a handful of endpoints, use a package: `app/main.py` (creates the app, includes routers), `app/routers/items.py` (APIRouter per area), `app/schemas.py` (Pydantic models), `app/models.py` (database models), `app/db.py`, `app/config.py` (Settings), and `tests/`.', 'Run it with `fastapi dev app/main.py`. The routers lesson at the end of this module shows how `APIRouter` and `include_router` split the app without losing the single generated schema.'],
      c: ['tip', 'Separate API schemas (Pydantic) from database models: they change for different reasons.'],
      o: { note: { t: 'app/main.py · app/routers/items.py · app/schemas.py · app/models.py · app/db.py · app/config.py · tests/' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: your first app',
      table: [['Piece', 'Role'], ['ASGI', 'Server ↔ app contract (async)'], ['Uvicorn', 'ASGI server: sockets, HTTP, event loop'], ['Starlette', 'Routing, requests, responses, middleware'], ['FastAPI', 'Params, validation, serialisation, docs'], ['`@app.get(path)`', 'Path operation'], ['`fastapi dev` / `fastapi run`', 'Dev with reload / production'], ['`/docs`, `/redoc`', 'Generated interactive docs'], ['`/openapi.json`', 'Machine-readable contract']],
      c: ['tip', 'Next: path and query parameters, and how FastAPI decides where each value comes from.'],
      o: { note: { t: 'Five lines of code → a running, validated, documented API.' } }, m: ['5', '0', '1 min', 'on save'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]"
# Run:  fastapi dev main.py      → http://127.0.0.1:8000/docs
from fastapi import FastAPI, HTTPException

app = FastAPI(
    title="Warehouse API",
    version="1.0.0",
    description="Items and stock for the warehouse team.",
)

ITEMS = {1: {"id": 1, "name": "Pallet jack", "stock": 4},
         2: {"id": 2, "name": "Shrink wrap", "stock": 120}}

@app.get("/health", tags=["ops"])
def health() -> dict:
    """Liveness check used by the load balancer."""
    return {"status": "ok"}

@app.get("/items/featured", tags=["items"])      # fixed path BEFORE /items/{item_id}
def featured() -> dict:
    return ITEMS[2]

@app.get("/items/{item_id}", tags=["items"], summary="Get one item")
def get_item(item_id: int) -> dict:
    """Return a single item by its numeric id."""
    if item_id not in ITEMS:
        raise HTTPException(status_code=404, detail="Item not found")
    return ITEMS[item_id]

# curl -s localhost:8000/items/1          → {"id":1,"name":"Pallet jack","stock":4}
# curl -s localhost:8000/items/abc        → 422 int_parsing
# curl -s localhost:8000/openapi.json | python -m json.tool | head -30` },
  quiz: [
    ['What is Uvicorn’s job?', ['Validating request bodies', 'Being the ASGI server that handles sockets and HTTP and calls your app', 'Generating docs'], 1, 'FastAPI and Starlette are the app; Uvicorn serves it.'],
    ['Why declare `/items/featured` before `/items/{item_id}`?', ['Alphabetical order is required', 'Routes match in declaration order, so the parameterised route would capture "featured"', 'It is faster'], 1, 'And "featured" would then fail int conversion with a 422.'],
    ['Where do /docs and /redoc get their content?', ['A docs folder you write', 'The generated /openapi.json schema', 'Docstrings only'], 1, 'Both render the same OpenAPI document generated from your code.'],
  ],
},

'path-query-params': {
  min: 15,
  learn: ['Know the rule FastAPI uses to decide where a parameter comes from', 'Declare path parameters with types and constraints', 'Declare required, optional and defaulted query parameters', 'Use Path() and Query() with Annotated for validation and docs', 'Accept lists, enums and Literal values in the query string', 'Read the 422 error FastAPI returns for bad parameters'],
  met: ['Manual parsing lines', 'Bad input → 500s', 'Errors per response', 'Params documented'],
  nodes: {
    client: { k: 'user', x: 100, y: 100, n: 2, l: 'Client', sub: 'GET /users/ada/orders?status=paid&limit=5' },
    req: { k: 'doc', x: 420, y: 100, l: 'Request', i: 'doc', sub: 'path + query string', w: 220 },
    rule: { x: 420, y: 250, l: 'FastAPI resolver', i: 'route', sub: 'reads the signature', w: 230 },
    path: { x: 160, y: 330, l: 'Path params', i: 'route', sub: '{username}', w: 180 },
    query: { x: 420, y: 400, l: 'Query params', i: 'filter', sub: 'status, limit', w: 180 },
    fn: { x: 760, y: 250, l: 'list_orders(...)', i: 'code', sub: 'typed arguments', w: 200 },
    err: { x: 780, y: 400, l: '422 response', i: 'x', sub: 'detail list', w: 180 },
    note: { k: 'text', x: 760, y: 100, w: 320, l: 'RULE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'The endpoint', h: 'One URL, several kinds of input',
      p: ['Ravi needs `GET /users/{username}/orders?status=paid&limit=5&tag=gift&tag=urgent`. The URL carries two kinds of input: the **path** identifies *which* resource (`ada`’s orders), the **query string** refines it (filter, page size, tags). Everything arrives as text.', 'In his old framework he read `request.path_params["username"]`, `request.query_params.get("limit", "20")`, converted with `int()`, checked bounds, collected repeated `tag` keys by hand and wrote a docs page. FastAPI replaces all of it with the function signature.'],
      c: ['key', 'Path = identity of the resource. Query = options on how to fetch it.'],
      show: ['client', 'req', 'fn', 'note'], o: { fn: { s: 'hot', sub: 'manual parsing' }, note: { t: 'username → path · status, limit, tag → query string · all text' } }, f: [['client', 'req', 'acc2', 'GET']], m: ['!15', '!yes', '!1', '!0'] },
    { tag: 'CONCEPT', n: 'The rule', h: 'How FastAPI decides where a parameter comes from',
      p: ['For each function parameter FastAPI applies a simple rule: if its name appears in the path template (`{username}`), it is a **path** parameter. Otherwise, if its type is a simple type (int, str, float, bool, enum, UUID, date, and lists of these), it is a **query** parameter. If its type is a Pydantic model, it is the **request body**. You can always override with explicit markers: `Path()`, `Query()`, `Header()`, `Cookie()`, `Body()`, `Form()`, `File()`.', 'So `def list_orders(username: str, status: str | None = None, limit: int = 20)` already says everything: username from the path, status and limit from the query string, with types and defaults.'],
      c: ['key', 'Name in the path → path. Simple type → query. Pydantic model → body. Explicit markers override.'],
      add: ['rule', 'path', 'query'], o: { rule: { s: 'good' }, note: { t: 'in path template → Path · simple type → Query · BaseModel → Body · Header()/Cookie() explicit' } }, f: [['req', 'rule', 'good', ''], ['rule', 'path', 'good', 'username'], ['rule', 'query', 'good', 'status, limit, tag']] },
    { tag: 'SOLUTION', n: 'Path params', h: 'Typed path parameters',
      p: ['`@app.get("/orders/{order_id}")` with `order_id: int` converts the segment and returns 422 for `/orders/abc`. Path parameters are always required (a URL cannot have an empty segment). Add constraints with `Annotated[int, Path(gt=0, description="Order number")]`, or for strings `Path(min_length=3, max_length=30, pattern="^[a-z0-9_]+$")`.', 'Types like `UUID` and `date` work too: `/reports/{day}` with `day: date` accepts `2026-07-01`. For a path that should capture slashes (a file path), use the `{file_path:path}` converter.'],
      c: ['tip', 'Validate ids at the edge: `Path(gt=0)` stops `/orders/-1` before it reaches the database.'],
      o: { path: { s: 'good', sub: 'str, 3–30 chars, ^[a-z0-9_]+$' }, note: { t: 'username: Annotated[str, Path(min_length=3, max_length=30, pattern="^[a-z0-9_]+$")]' } } },
    { tag: 'SOLUTION', n: 'Query params', h: 'Required, optional and defaulted query parameters',
      p: ['A query parameter **without a default is required**: `def search(q: str)` returns 422 `missing` if `?q=` is absent. With a default it is optional: `limit: int = 20`. To allow “not provided” use `status: str | None = None`. Booleans parse the usual spellings: `?shipped=true`, `1`, `yes`, `on` are True; `false`, `0`, `no`, `off` are False; anything else is a 422.', 'Add bounds with `Annotated[int, Query(ge=1, le=100)] = 20`. Bounding page sizes is a security control, not just tidiness: without it, `?limit=1000000` asks the database for a million rows.'],
      c: ['warn', 'Always put an upper bound on limit/page-size parameters.'],
      o: { query: { s: 'good', sub: 'limit 1–100, default 20' }, note: { t: 'limit: Annotated[int, Query(ge=1, le=100)] = 20 · shipped: bool | None = None · q: str (required)' } }, d: ['+ Required vs optional from defaults', '+ Bounds enforced before your code runs'], m: ['+0', '+no', '1', '+all'] },
    { tag: 'SOLUTION', n: 'Lists & enums', h: 'Repeated keys, enums and Literal',
      p: ['A list must be declared with `Query()` explicitly, otherwise FastAPI would assume a body: `tag: Annotated[list[str] | None, Query()] = None` turns `?tag=gift&tag=urgent` into `["gift", "urgent"]`. For a closed set of values use `Literal["pending", "paid", "shipped"]` or a `str` Enum subclass; invalid values get a `literal_error` / `enum` 422 that lists the allowed options, and the docs show a dropdown.', '`Query(alias="sort-by")` accepts a key that is not a valid Python name, and `Query(deprecated=True)` marks a parameter as deprecated in the docs while still accepting it.'],
      c: ['tip', 'Use Literal or Enum for every closed set: you get validation, docs and editor completion at once.'],
      o: { query: { sub: 'status: Literal[...], tag: list[str]' }, note: { t: '?tag=gift&tag=urgent → ["gift", "urgent"] · ?status=lost → 422 literal_error "Input should be ‘pending’, ‘paid’ or ‘shipped’"' } } },
    { tag: 'PROBLEM', n: 'Bad request', h: 'What the client sees when parameters are wrong',
      p: ['`GET /users/al/orders?limit=500&status=lost` breaks three rules. FastAPI validates **all** parameters, collects every error and returns one **422 Unprocessable Entity**: `{"detail": [{"type": "string_too_short", "loc": ["path", "username"], ...}, {"type": "less_than_equal", "loc": ["query", "limit"], "ctx": {"le": 100}, ...}, {"type": "literal_error", "loc": ["query", "status"], ...}]}`.', 'The `loc` tells the client where the problem is: first element is the source (`path`, `query`, `header`, `cookie`, `body`), then the name. Your function never runs, so it can assume valid inputs.'],
      c: ['key', 'A 422 from FastAPI means “your request is well-formed HTTP but the values are invalid”. The handler did not run.'],
      add: ['err'], o: { err: { s: 'bad', sub: '3 errors' }, fn: { s: 'dim', sub: 'not called' }, note: { t: 'loc ["path","username"] string_too_short · ["query","limit"] less_than_equal · ["query","status"] literal_error' } }, f: [['rule', 'err', 'bad', '422']], m: ['0', 'no', '+3 at once', 'all'] },
    { tag: 'SOLUTION', n: 'Query models', h: 'Group query parameters in a model',
      p: ['When many endpoints share filters, declare them once: `class OrderFilters(BaseModel): status: Literal[...] | None = None; limit: int = Field(20, ge=1, le=100); tag: list[str] = []` and use `filters: Annotated[OrderFilters, Query()]` (FastAPI 0.115+). Add `model_config = {"extra": "forbid"}` to reject unknown query keys, which catches client typos like `?limt=5`.', 'On older versions the same reuse comes from a dependency function or class (next module), which is also the way to share pagination logic.'],
      c: ['tip', '`extra="forbid"` on a query model turns silent typos into helpful 422 errors.'],
      o: { fn: { s: 'good', sub: 'filters: OrderFilters' }, err: { s: '' }, note: { t: 'def list_orders(username: Username, filters: Annotated[OrderFilters, Query()]): ...' } }, f: [['rule', 'fn', 'good', 'typed args']] },
    { tag: 'TRADE-OFF', n: 'Path vs query', h: 'Trade-off: path or query?',
      p: ['Put it in the **path** if it identifies the resource and the URL would be meaningless without it (`/orders/42`, `/users/ada/orders`). Put it in the **query** if it filters, sorts, paginates or toggles representation (`?status=paid&sort=-created_at&limit=20&include=lines`). Do not put secrets in either: URLs end up in logs, browser history and proxies.', 'Long or complex search criteria may outgrow the query string (URLs over ~8 KB get rejected by some proxies). Then a `POST /orders/search` with a body is acceptable, even though it is a read.'],
      c: ['warn', 'Never put tokens or passwords in query strings; they are logged everywhere.'],
      o: { note: { t: 'identity → path · filter/sort/page/options → query · secrets → headers · huge search → POST body' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: path and query parameters',
      table: [['Declaration', 'Meaning'], ['name in `{...}`', 'Path parameter (required)'], ['`x: int`', 'Required query parameter'], ['`x: int = 20`', 'Optional with default'], ['`x: str | None = None`', 'Optional, may be absent'], ['`Annotated[int, Query(ge=1, le=100)]`', 'Bounded query param'], ['`Annotated[list[str] | None, Query()]`', 'Repeated keys → list'], ['`Literal[...]` / Enum', 'Closed set + dropdown'], ['422 `loc`', '[source, name] of each error']],
      c: ['tip', 'Next: request bodies with Pydantic models.'],
      o: { fn: { s: 'good' }, note: { t: 'The signature is the parser, the validator and the docs.' } }, m: ['0', 'no', '3 at once', 'all'] },
  ],
  code: { title: 'PYTHON', src: `from datetime import date
from enum import Enum
from typing import Annotated, Literal

from fastapi import FastAPI, Path, Query
from pydantic import BaseModel, Field

app = FastAPI()

Username = Annotated[str, Path(min_length=3, max_length=30, pattern=r"^[a-z0-9_]+$")]

class Sort(str, Enum):
    newest = "newest"
    oldest = "oldest"
    total = "total"

@app.get("/users/{username}/orders")
def list_orders(
    username: Username,
    status: Literal["pending", "paid", "shipped"] | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    tag: Annotated[list[str] | None, Query()] = None,
    sort: Sort = Sort.newest,
    since: date | None = None,
) -> dict:
    return {"username": username, "status": status, "limit": limit,
            "tag": tag, "sort": sort, "since": since}

class OrderFilters(BaseModel):
    model_config = {"extra": "forbid"}
    status: Literal["pending", "paid", "shipped"] | None = None
    limit: int = Field(20, ge=1, le=100)
    tag: list[str] = []

@app.get("/orders")
def search_orders(filters: Annotated[OrderFilters, Query()]) -> OrderFilters:   # FastAPI ≥ 0.115
    return filters

@app.get("/files/{file_path:path}")
def read_file(file_path: str) -> dict:
    return {"file_path": file_path}          # /files/a/b/c.txt → "a/b/c.txt"

# /users/ada/orders?status=paid&tag=gift&tag=urgent&since=2026-01-01   → 200
# /users/al/orders?limit=500&status=lost                                → 422 with 3 errors
# /orders?limt=5                                                        → 422 extra_forbidden` },
  quiz: [
    ['`def f(item_id: int, q: str)` on route `/items/{item_id}`: what is `q`?', ['An optional query parameter', 'A required query parameter', 'A path parameter'], 1, 'Not in the path, simple type, no default → required query param.'],
    ['How do you accept `?tag=a&tag=b` as a list?', ['`tag: list[str] = []` alone', '`tag: Annotated[list[str] | None, Query()] = None`', '`tag: str`'], 1, 'Without Query(), a list type would be interpreted as a body.'],
    ['In a 422 response, what does `loc: ["query", "limit"]` mean?', ['The server crashed in the limit function', 'The query parameter limit failed validation', 'limit was missing from the body'], 1, 'The first element is the source, the second the parameter name.'],
  ],
},

'request-body': {
  min: 15,
  learn: ['Accept a JSON request body as a Pydantic model', 'Combine body, path and query parameters in one endpoint', 'Validate nested objects and lists in the body', 'Use Body() for single values, embedding and multiple bodies', 'Limit and document bodies with examples', 'Know when to use form data instead of JSON'],
  met: ['Body checks by hand', 'Invalid writes stored', 'Error precision', 'Schema in docs'],
  nodes: {
    client: { k: 'user', x: 100, y: 100, n: 2, l: 'Client', sub: 'POST /stores/7/orders' },
    req: { k: 'doc', x: 400, y: 100, l: 'HTTP request', i: 'doc', sub: 'path + query + JSON body', w: 240 },
    parse: { x: 400, y: 250, l: 'JSON parse', i: 'code', sub: 'bytes → JSON', w: 180 },
    model: { x: 680, y: 250, l: 'OrderIn model', i: 'filter', sub: 'nested validation', w: 200 },
    fn: { x: 880, y: 100, l: 'create_order(...)', i: 'code', sub: 'store_id, order, notify', w: 200 },
    db: { k: 'db', x: 880, y: 400, l: 'Database', i: 'db', sub: 'orders', w: 160 },
    err: { x: 560, y: 400, l: '422', i: 'x', sub: 'loc ["body", ...]', w: 160 },
    note: { k: 'text', x: 200, y: 400, w: 330, l: 'BODY', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Creating an order', h: 'Writes carry their data in the body',
      p: ['Ravi’s shop client creates an order with `POST /stores/7/orders?notify=true` and a JSON body: customer email, shipping address, and a list of lines with SKU and quantity. Unlike query strings, a body can carry large, nested, typed JSON (numbers, booleans, arrays, objects), so it is where create and update data belongs.', 'His old handler did `data = await request.json()` and then dug through the dict. A missing `lines` key raised `KeyError` (500), a quantity of `"lots"` reached the database and failed there, and nobody could tell clients what the body should look like.'],
      c: ['key', 'Bodies carry the representation you are creating or changing. They deserve a schema just like a database table.'],
      show: ['client', 'req', 'fn', 'db', 'note'], o: { fn: { s: 'bad', sub: 'data["lines"] → KeyError' }, db: { s: 'hot', sub: 'quantity="lots"' }, note: { t: 'data = await request.json(); data["lines"][0]["quantity"]  # KeyError / wrong type → 500' } }, f: [['client', 'req', 'acc2', 'POST'], ['req', 'fn', 'bad', 'raw dict'], ['fn', 'db', 'bad', 'unchecked']], m: ['!25 lines', '!yes', '!500s', '!none'] },
    { tag: 'SOLUTION', n: 'Model as body', h: 'Declare the body as a Pydantic model',
      p: ['Declare `class OrderIn(BaseModel)` with typed fields and use it as a parameter: `def create_order(order: OrderIn)`. Because the type is a Pydantic model, FastAPI reads the request body, parses the JSON and validates it against the model. Your function receives a real `OrderIn` instance or is never called.', 'The model also becomes the request schema in `/docs`, with field types, constraints and required markers, so frontend developers know exactly what to send.'],
      c: ['key', 'A parameter typed as a BaseModel is read from the JSON body.'],
      add: ['parse', 'model'], o: { model: { s: 'good' }, fn: { s: 'good', sub: 'order: OrderIn' }, db: { s: '' }, note: { t: 'class OrderIn(BaseModel): customer_email: EmailStr; shipping: Address; lines: list[OrderLine]' } }, f: [['req', 'parse', 'good', 'body bytes'], ['parse', 'model', 'good', 'validate'], ['model', 'fn', 'good', 'OrderIn']], d: ['+ Body parsed and validated before the handler', '+ Schema shown in docs'], m: ['+0', '+no', 'precise', '+full'] },
    { tag: 'SOLUTION', n: 'Mix sources', h: 'Path, query and body together',
      p: ['`def create_order(store_id: int, order: OrderIn, notify: bool = False)` on `/stores/{store_id}/orders` combines all three: `store_id` from the path (name in template), `notify` from the query (simple type), `order` from the body (model). FastAPI resolves each by the same rule from the previous lesson.', 'Ordering of parameters in the signature does not matter to FastAPI, though Python requires parameters without defaults before those with defaults; using `Annotated` avoids most of that friction.'],
      c: ['tip', 'Keep identity in the path, options in the query, and the data itself in the body.'],
      o: { fn: { l: 'create_order(store_id: int,\norder: OrderIn, notify: bool)' }, note: { t: 'store_id ← path · notify ← query · order ← JSON body' } } },
    { tag: 'PROBLEM', n: 'Errors in depth', h: 'Errors point inside the body',
      p: ['A client sends `{"customer_email": "x", "lines": [{"sku": "DSK-0001", "quantity": 2}, {"sku": "LMP-0002", "quantity": 0}]}`. FastAPI returns 422 with three errors: `loc: ["body", "customer_email"]` (not an email), `loc: ["body", "shipping"]` (missing), `loc: ["body", "lines", 1, "quantity"]` (must be greater than 0).', 'Broken JSON (a trailing comma) is caught even earlier with `type: json_invalid` and the character position. A missing body entirely gives `loc: ["body"]`, `type: missing`. In every case the handler and the database are protected.'],
      c: ['key', 'Body error locations start with "body" and then follow the JSON path, including list indexes.'],
      add: ['err'], o: { err: { s: 'bad', sub: '3 errors' }, fn: { s: 'dim', sub: 'not called' }, note: { t: '["body","customer_email"] value_error · ["body","shipping"] missing · ["body","lines",1,"quantity"] greater_than' } }, f: [['model', 'err', 'bad', '422']], m: ['0', 'no', '+exact path', 'full'] },
    { tag: 'SOLUTION', n: 'Body()', h: 'Single values, embedding and multiple bodies',
      p: ['A simple type is normally a query parameter; `Body()` forces it into the body: `priority: Annotated[int, Body(ge=1, le=5)]`. With **two** model parameters, `def update(item: Item, user: User)`, FastAPI expects a body keyed by parameter name: `{"item": {...}, "user": {...}}`.', 'With a single model, `Annotated[Item, Body(embed=True)]` asks for `{"item": {...}}` instead of the bare object, which some API styles prefer for future extension.'],
      c: ['tip', 'Prefer one model per body. If you need several, consider a wrapper model that names the parts explicitly.'],
      o: { note: { t: 'two models → {"item": {...}, "user": {...}} · Body(embed=True) → {"item": {...}} · Body() on int → in body' } } },
    { tag: 'SOLUTION', n: 'Examples', h: 'Document the body with examples',
      p: ['Add `model_config = {"json_schema_extra": {"examples": [{...}]}}` to the model, or `Field(examples=["DSK-0001"])` per field. The docs prefill “Try it out” with a valid body, which is the fastest way for a consumer to learn your API. Field `description=` text appears next to each property.', 'Examples are also living documentation for your own tests: copy one into a test as the baseline happy-path payload.'],
      c: ['tip', 'One realistic example per body saves hours of back-and-forth with client developers.'],
      o: { model: { sub: 'with examples' }, note: { t: 'Field(examples=["DSK-0001"], description="Stock keeping unit") · json_schema_extra examples' } } },
    { tag: 'CASE', n: 'Size & safety', h: 'Case: limits on what clients can send',
      p: ['Models bound *shape*; you should also bound *size*. Use `max_length` on strings and lists (`lines: list[OrderLine] = Field(min_length=1, max_length=100)`), and enforce a maximum request body size at the reverse proxy (e.g. nginx `client_max_body_size 1m`) because FastAPI reads the whole JSON body into memory before validating.', 'Use `extra="forbid"` on write models so fields like `id`, `owner_id` or `is_paid` cannot be smuggled in, a problem called mass assignment that the security module covers in depth.'],
      c: ['warn', 'Unbounded lists and strings let one request consume lots of memory and CPU. Bound them.'],
      o: { note: { t: 'lines: list[OrderLine] = Field(min_length=1, max_length=100) · nginx client_max_body_size 1m · extra="forbid"' } } },
    { tag: 'TRADE-OFF', n: 'JSON vs form', h: 'Trade-off: JSON, forms and files',
      p: ['JSON bodies are the default for APIs. HTML forms send `application/x-www-form-urlencoded` or `multipart/form-data`; for those use `Form()` parameters (or `Annotated[Model, Form()]`) and install `python-multipart`. File uploads use `UploadFile` with multipart. You cannot mix a JSON body and form fields in the same request, because a request has one content type.', 'For APIs consumed by apps, stick to JSON; use forms for browser form posts and the OAuth2 password login endpoint, which the spec requires to be form-encoded.'],
      c: ['key', 'One request, one content type: JSON body *or* form/multipart, not both.'],
      o: { note: { t: 'JSON → BaseModel param · form → Form() · files → UploadFile (multipart) · OAuth2 login → form' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: request bodies',
      table: [['Declaration', 'Meaning'], ['`order: OrderIn`', 'JSON body validated by the model'], ['Nested models / lists', 'Validated in one pass'], ['`loc ["body", ...]`', 'Exact JSON path of each error'], ['`Body()`', 'Force a simple value into the body'], ['Two models', 'Body keyed by parameter names'], ['`Body(embed=True)`', 'Wrap the single model in a key'], ['`max_length`, proxy limits', 'Bound body size'], ['`Form()` / `UploadFile`', 'Form and multipart bodies']],
      c: ['tip', 'Next: response models, which control what goes *out*.'],
      o: { fn: { s: 'good' }, err: { s: '' }, note: { t: 'Declare the body once: parsed, validated, documented.' } }, f: [['model', 'fn', 'good', 'OrderIn'], ['fn', 'db', 'good', 'valid order']], m: ['0', 'no', 'exact path', 'full'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]"   (includes email-validator and python-multipart)
from typing import Annotated

from fastapi import Body, FastAPI
from pydantic import BaseModel, EmailStr, Field

app = FastAPI()

class Address(BaseModel):
    line1: str = Field(min_length=1, max_length=200)
    city: str = Field(min_length=1, max_length=100)
    postcode: str = Field(min_length=3, max_length=10)

class OrderLine(BaseModel):
    sku: str = Field(pattern=r"^[A-Z]{3}-\\d{4}$", examples=["DSK-0001"])
    quantity: int = Field(gt=0, le=50)

class OrderIn(BaseModel):
    model_config = {
        "extra": "forbid",
        "json_schema_extra": {"examples": [{
            "customer_email": "ada@example.com",
            "shipping": {"line1": "1 Analytical St", "city": "London", "postcode": "N1 9GU"},
            "lines": [{"sku": "DSK-0001", "quantity": 1}],
        }]},
    }
    customer_email: EmailStr
    shipping: Address
    lines: list[OrderLine] = Field(min_length=1, max_length=100)
    note: str | None = Field(default=None, max_length=500)

@app.post("/stores/{store_id}/orders", status_code=201)
def create_order(store_id: int, order: OrderIn, notify: bool = False) -> dict:
    units = sum(line.quantity for line in order.lines)
    return {"store_id": store_id, "units": units, "notify": notify,
            "ship_to": order.shipping.city}

@app.post("/orders/{order_id}/priority")
def set_priority(order_id: int, priority: Annotated[int, Body(ge=1, le=5, embed=True)]) -> dict:
    return {"order_id": order_id, "priority": priority}      # body: {"priority": 3}

# curl -X POST localhost:8000/stores/7/orders?notify=true -H "content-type: application/json" \\
#   -d '{"customer_email":"x","lines":[{"sku":"DSK-0001","quantity":0}]}'   → 422, 3 errors` },
  quiz: [
    ['How does FastAPI know `order: OrderIn` comes from the body?', ['Its name', 'Its type is a Pydantic model', 'It is the last parameter'], 1, 'Model-typed parameters are read from the request body.'],
    ['What body does `def f(item: Item, user: User)` expect?', ['Just the item', '`{"item": {...}, "user": {...}}`', 'Two separate requests'], 1, 'Multiple body params are keyed by parameter name.'],
    ['Why bound list lengths and body size?', ['For prettier docs', 'To stop single requests from consuming excessive memory and CPU', 'JSON requires it'], 1, 'FastAPI reads the whole body into memory before validating.'],
  ],
},
};
