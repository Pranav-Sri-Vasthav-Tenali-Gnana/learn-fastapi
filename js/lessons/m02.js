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

'response-models': {
  min: 15,
  learn: ['Explain why output needs a schema as much as input', 'Use return annotations and response_model to shape responses', 'Split models into In, Out and DB shapes', 'Return ORM objects safely with from_attributes', 'Control output with response_model_exclude_unset and friends', 'Know the cost of response validation and when to bypass it'],
  met: ['Secret fields leaked', 'Response shape documented', 'Breaking changes caught', 'Serialisation time'],
  nodes: {
    client: { k: 'user', x: 100, y: 110, n: 3, l: 'Clients', sub: 'web, mobile, partners' },
    fn: { x: 400, y: 110, l: 'get_user(user_id)', i: 'code', sub: 'returns the DB row', w: 220 },
    row: { k: 'db', x: 720, y: 110, l: 'users row', i: 'db', sub: 'id, email, password_hash, is_admin', w: 260, h: 74 },
    filter: { x: 400, y: 270, l: 'response_model = UserOut', i: 'filter', sub: 'validate + filter', w: 250 },
    out: { k: 'doc', x: 720, y: 270, l: 'JSON response', i: 'doc', sub: '{"id", "email", "name"}', w: 240 },
    docs: { k: 'doc', x: 140, y: 300, l: 'OpenAPI', i: 'eye', sub: 'response schema', w: 180 },
    models: { k: 'chips', x: 420, y: 420, w: 420, l: 'MODELS', c: ['UserCreate (in)', 'UserUpdate (in)', 'UserOut (out)', 'User (ORM)'] },
    note: { k: 'text', x: 820, y: 430, w: 300, l: 'RESPONSE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Return the row', h: 'The easiest return is the most dangerous',
      p: ['Ravi’s `GET /users/{user_id}` loads the user from the database and returns it. It works, the frontend shows the profile, everyone moves on. Nobody looks at the full JSON, which contains `password_hash`, `is_admin`, `failed_login_count` and `stripe_customer_id`, because returning the whole object serialises every column.', 'A security researcher finds it a month later by opening the browser network tab. The hashes are bcrypt so nothing is cracked yet, but the incident report, the forced password reset and the customer email are very real.'],
      c: ['warn', 'Whatever your function returns is what the client gets. Without an output schema, a new database column can leak the day it is added.'],
      show: ['client', 'fn', 'row', 'note'], o: { row: { s: 'hot' }, fn: { s: 'bad', sub: 'return user  # every column' }, client: { s: 'bad' }, note: { t: '{"id": 7, "email": "ada@ex.com", "password_hash": "$2b$12$...", "is_admin": false, ...}' } }, f: [['row', 'fn', 'good', 'load'], ['fn', 'client', 'bad', 'all columns']], m: ['!4 fields', '!no', '!never', '–'] },
    { tag: 'CONCEPT', n: 'Output schema', h: 'Responses are a contract too',
      p: ['Input models protect your code from clients. **Output models protect clients (and you) from your code**: they define exactly which fields leave the server, with which types. Clients build against that shape, so it must not change by accident when someone renames a column or adds an internal flag.', 'FastAPI lets you declare the output shape and then *enforces* it: the return value is validated and filtered through the output model before serialisation. Anything not in the model is dropped.'],
      c: ['key', 'Declare what goes out, not just what comes in. The output model is an allow-list.'],
      add: ['filter'], o: { filter: { s: 'good' }, note: { t: 'class UserOut(BaseModel): id: int; email: EmailStr; name: str   ← the only fields that can leave' } } },
    { tag: 'SOLUTION', n: 'Return annotation', h: 'Annotate the return type',
      p: ['The modern way is the return annotation: `def get_user(user_id: int) -> UserOut:`. FastAPI uses it as the response model: it validates the returned value against `UserOut`, filters out every field not declared there, serialises the result, and documents the schema in OpenAPI. Your editor and type checker also know what the function returns.', 'When the function returns something of a different type than you want to document (for example an ORM object, or a dict), use the decorator argument instead: `@app.get("/users/{user_id}", response_model=UserOut)`. `response_model` takes priority over the annotation.'],
      c: ['tip', 'Prefer `-> UserOut`. Use `response_model=` when the actual return type differs from the documented one.'],
      add: ['out'], o: { fn: { s: 'good', sub: '-> UserOut' }, out: { s: 'good', sub: 'id, email, name only' }, client: { s: 'good' }, row: { s: '' }, note: { t: '{"id": 7, "email": "ada@ex.com", "name": "Ada"}   · password_hash, is_admin dropped' } }, f: [['row', 'fn', 'good', 'load'], ['fn', 'filter', 'good', 'return'], ['filter', 'out', 'good', 'filtered'], ['out', 'client', 'good', 'JSON']], d: ['+ Only declared fields are sent', '+ Response shape validated', '- Internal columns leaking'], m: ['+0', 'no', 'never', 'small'] },
    { tag: 'SOLUTION', n: 'ORM objects', h: 'from_attributes: return database objects directly',
      p: ['A SQLAlchemy object is not a dict, so Pydantic needs permission to read attributes: `model_config = ConfigDict(from_attributes=True)` on `UserOut` (this was `orm_mode = True` in Pydantic v1). With it, `return user_row` with `response_model=UserOut` reads `user_row.id`, `user_row.email` and so on, including nested relationships if the out model declares them.', 'Remember that reading a lazy relationship during serialisation triggers a query, and in async code it raises an error because lazy loading cannot `await`. Load relationships explicitly (selectinload) before returning, as the databases module shows.'],
      c: ['warn', 'Serialising a lazy relationship triggers hidden queries (sync) or `MissingGreenlet` errors (async). Load it explicitly first.'],
      o: { filter: { l: 'UserOut (from_attributes)', sub: 'reads ORM attributes' }, note: { t: 'class UserOut(BaseModel): model_config = ConfigDict(from_attributes=True) · @app.get(..., response_model=UserOut) return row' } } },
    { tag: 'CONCEPT', n: 'In / Out / DB', h: 'One resource, several models',
      p: ['A user resource usually needs at least four shapes. **UserCreate** (input): email, name, password. **UserUpdate** (input): all fields optional for PATCH. **UserOut** (output): id, email, name, created_at, no password. **User** (ORM table): everything, including `password_hash` and internal flags. Each changes for a different reason, so keeping them separate stops one concern from leaking into another.', 'Reduce repetition with inheritance: `class UserBase(BaseModel): email: EmailStr; name: str`, then `class UserCreate(UserBase): password: SecretStr` and `class UserOut(UserBase): id: int`. Never make the ORM model and the API model the same class: a migration should not change your public API by accident.'],
      c: ['key', 'Input models say what clients may set. Output models say what clients may see. They are rarely the same.'],
      add: ['models'], o: { models: { hl: [2] }, note: { t: 'UserBase → UserCreate(+password) · UserUpdate(all optional) · UserOut(+id, created_at) · User ORM (+password_hash, is_admin)' } } },
    { tag: 'PROBLEM', n: 'Mismatch', h: 'When your code breaks its own contract',
      p: ['A teammate changes the query and the row now comes back without `name` for users who signed up with SSO. Because the response is validated, FastAPI does not quietly send a broken object: it raises `ResponseValidationError` and the client gets a **500**, with the details in the server log.', 'That is the right behaviour. A 500 that shows up in tests and monitoring is far better than silently sending `null` where clients expect a string and crashing every mobile app that parses it. Make the field `name: str | None` if absence is legitimate, and document it.'],
      c: ['key', 'A response validation error is a bug in your server, not in the client, so it is a 500, not a 422.'],
      o: { filter: { s: 'bad', sub: 'ResponseValidationError' }, out: { s: 'bad', sub: '500 Internal Server Error' }, note: { t: 'ResponseValidationError: 1 validation error: {"type": "missing", "loc": ("response", "name")}' } }, f: [['fn', 'filter', 'bad', 'name missing']], m: ['0', 'no', '+in tests', 'small'] },
    { tag: 'SOLUTION', n: 'Exclude options', h: 'Trimming output: unset, defaults, None',
      p: ['Decorator options shape the JSON further: `response_model_exclude_unset=True` sends only fields that were explicitly set (useful for sparse objects), `response_model_exclude_none=True` drops null fields, `response_model_exclude={"internal_note"}` and `response_model_include` pick fields by name.', 'Use them sparingly. A stable shape where a field is present with `null` is often easier for clients than one where keys appear and disappear. If two endpoints need different shapes, define two out models (e.g. `UserSummary` and `UserDetail`) rather than many include/exclude sets.'],
      c: ['tip', 'Prefer separate, named out models over clever include/exclude flags.'],
      o: { filter: { s: 'good', sub: 'validate + filter' }, out: { s: 'good', sub: 'UserSummary or UserDetail' }, note: { t: 'GET /users → list[UserSummary] · GET /users/{id} → UserDetail' } }, f: [['fn', 'filter', 'good', 'return'], ['filter', 'out', 'good', 'filtered']] },
    { tag: 'CASE', n: 'Docs & clients', h: 'Case: the output schema in OpenAPI',
      p: ['Every response model appears in `/docs` and `/openapi.json`. Frontend teams generate TypeScript types from it, so `UserOut.created_at: datetime` becomes `created_at: string` with `format: date-time`. Add the `responses=` argument to document other outcomes: `responses={404: {"model": ErrorOut, "description": "User not found"}}`.', 'Then add an OpenAPI diff step in CI (for example with oasdiff): removing a field from an out model or changing its type is flagged as a breaking change before it is deployed.'],
      c: ['tip', 'Document error responses with `responses=` so clients can generate types for them too.'],
      add: ['docs'], o: { docs: { s: 'good', sub: '200: UserOut · 404: ErrorOut' }, note: { t: 'responses={404: {"model": ErrorOut}} · oasdiff breaking old.json new.json in CI' } }, f: [['filter', 'docs', 'good', 'schema']], m: ['0', '+yes', '+in CI', 'small'] },
    { tag: 'TRADE-OFF', n: 'Cost', h: 'Trade-off: validation cost and bypassing it',
      p: ['Validating and filtering the response costs CPU, roughly proportional to its size. For normal JSON responses this is negligible compared to database time. For large exports (100,000 rows) it can dominate: there, stream the data, paginate, or return a `Response` / `ORJSONResponse` directly, which skips response-model processing entirely.', 'If you bypass the model, you also bypass the safety: build the output dicts explicitly from an allow-list so the leak from step 1 cannot come back.'],
      c: ['warn', 'Returning a `Response` object skips response_model validation and filtering. Only do it on purpose.'],
      o: { note: { t: 'normal endpoints → response model · huge exports → stream / paginate / Response with explicit fields' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: response models',
      table: [['Tool', 'Use'], ['`-> UserOut`', 'Response model from the return annotation'], ['`response_model=`', 'Documented shape differs from return type'], ['`from_attributes=True`', 'Read ORM objects'], ['In / Update / Out / ORM', 'Separate shapes per concern'], ['ResponseValidationError', 'Your bug → 500'], ['`exclude_unset` / `exclude_none`', 'Trim output (sparingly)'], ['`responses={404: ...}`', 'Document other outcomes'], ['`Response` return', 'Skips validation; use deliberately']],
      c: ['tip', 'Next: status codes and splitting the app into routers.'],
      o: { note: { t: 'Validate what comes in; allow-list what goes out.' } }, m: ['0', 'yes', 'in CI', 'small'] },
  ],
  code: { title: 'PYTHON', src: `from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr

app = FastAPI()

class UserBase(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=80)

class UserCreate(UserBase):
    password: SecretStr = Field(min_length=12)

class UserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)

class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime

class ErrorOut(BaseModel):
    detail: str

class UserRow:                     # stands in for a SQLAlchemy model
    def __init__(self, id, email, name, password_hash):
        self.id, self.email, self.name = id, email, name
        self.password_hash, self.is_admin = password_hash, False
        self.created_at = datetime.now(timezone.utc)

DB: dict[int, UserRow] = {}

@app.post("/users", status_code=status.HTTP_201_CREATED, response_model=UserOut)
def create_user(body: UserCreate):
    row = UserRow(len(DB) + 1, body.email, body.name,
                  password_hash="hashed:" + body.password.get_secret_value()[:2])
    DB[row.id] = row
    return row                     # ORM-like object; filtered through UserOut

@app.get("/users/{user_id}", response_model=UserOut,
         responses={404: {"model": ErrorOut, "description": "User not found"}})
def get_user(user_id: int):
    row = DB.get(user_id)
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    return row                     # password_hash and is_admin never leave

@app.patch("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, body: UserUpdate):
    row = DB.get(user_id)
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    return row

# POST /users {"email":"ada@example.com","name":"Ada","password":"correct horse battery"}
# → 201 {"email":"ada@example.com","name":"Ada","id":1,"created_at":"..."}` },
  quiz: [
    ['What happens to a returned field that is not declared in the response model?', ['It is sent anyway', 'It is filtered out', 'FastAPI raises 422'], 1, 'The response model is an allow-list.'],
    ['Your endpoint returns an object missing a required out-model field. What does the client get?', ['422', '500, because it is a server bug', '200 with null'], 1, 'FastAPI raises ResponseValidationError, which becomes a 500.'],
    ['What lets a Pydantic v2 model read a SQLAlchemy object?', ['orm_mode = True', 'ConfigDict(from_attributes=True)', 'extra="allow"'], 1, 'orm_mode was the v1 name.'],
  ],
},

'status-codes-routers': {
  min: 15,
  learn: ['Pick the right status code for each outcome', 'Set default and dynamic status codes in FastAPI', 'Return 201 with a Location header and 204 with no body', 'Split an app into APIRouter modules', 'Use prefixes, tags and shared dependencies on routers', 'Structure a growing project without circular imports'],
  met: ['Wrong status codes', 'Lines in main.py', 'Merge conflicts / week', 'Client retries on 200 errors'],
  nodes: {
    client: { k: 'user', x: 100, y: 100, n: 3, l: 'Clients', sub: 'branch on status' },
    main: { x: 420, y: 100, l: 'app/main.py', i: 'code', sub: '40 endpoints, 1,900 lines', w: 240 },
    items: { x: 220, y: 270, l: 'routers/items.py', i: 'route', sub: 'prefix /items', w: 200 },
    orders: { x: 470, y: 270, l: 'routers/orders.py', i: 'route', sub: 'prefix /orders', w: 200 },
    admin: { x: 720, y: 270, l: 'routers/admin.py', i: 'shield', sub: 'prefix /admin + auth dep', w: 220 },
    codes: { k: 'chips', x: 800, y: 100, w: 260, l: 'STATUS CODES', c: ['200', '201', '204', '400', '404', '409', '422', '500'] },
    docs: { k: 'doc', x: 470, y: 420, l: '/docs', i: 'eye', sub: 'grouped by tag', w: 180 },
    note: { k: 'text', x: 820, y: 430, w: 300, l: 'HTTP', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Everything is 200', h: 'A status code that always says “fine”',
      p: ['Ravi’s warehouse API answers every request with **200 OK**, including failures: `{"ok": false, "error": "item not found"}`. The mobile team must parse every body to find out whether the call worked. Their HTTP library’s retry logic, which retries on 5xx, never fires. Their monitoring dashboard shows 100% success while users see errors.', 'Meanwhile all 40 endpoints live in one 1,900-line `main.py`. Three developers edit it every day and spend Friday afternoons resolving merge conflicts.'],
      c: ['key', 'The status code is the first thing every client, proxy, cache and monitor reads. It must tell the truth.'],
      show: ['client', 'main', 'codes', 'note'], o: { codes: { c: ['200', '200', '200', '200'], bad: [1, 2, 3] }, main: { s: 'hot' }, client: { s: 'bad', sub: 'must parse every body' }, note: { t: 'HTTP/1.1 200 OK  {"ok": false, "error": "item not found"}' } }, f: [['main', 'client', 'bad', '200 for errors']], m: ['!most', '!1,900', '!6', '!0'] },
    { tag: 'CONCEPT', n: 'The families', h: 'Five families, a dozen codes you really use',
      p: ['**2xx success**: 200 OK (read or update returns data), 201 Created (new resource), 202 Accepted (queued for later), 204 No Content (success, nothing to return). **3xx redirect**: rare in JSON APIs. **4xx the client must change something**: 400 malformed, 401 not authenticated, 403 authenticated but not allowed, 404 not found, 409 conflict with current state, 422 invalid values, 429 too many requests. **5xx the server failed**: 500 bug, 502/504 upstream failed, 503 temporarily unavailable.', 'The key split is 4xx vs 5xx: 4xx says “retrying the same request will not help”, 5xx says “it may work later”. Clients, SDKs and load balancers build retry and alerting behaviour on exactly that.'],
      c: ['key', '4xx = fix your request. 5xx = our fault, maybe retry. Never send a 200 for a failure.'],
      o: { codes: { c: ['200', '201', '202', '204', '400', '401', '403', '404', '409', '422', '429', '500', '503'], bad: [], hl: [0, 1, 2, 3] }, note: { t: '2xx ok · 4xx client must change the request · 5xx server problem, may retry' } } },
    { tag: 'SOLUTION', n: 'Default codes', h: 'Set the success code on the decorator',
      p: ['FastAPI uses 200 unless told otherwise. Set the default with `status_code=`: `@router.post("/items", status_code=status.HTTP_201_CREATED)` and `@router.delete("/items/{item_id}", status_code=204)`. The `fastapi.status` constants (`HTTP_404_NOT_FOUND`) read better than magic numbers and autocomplete in the editor.', 'A 204 must have no body, so the handler returns `None` and the return annotation is `-> None`. For errors, raise `HTTPException(status_code=404, detail="Item not found")`, which stops the handler and sends `{"detail": "Item not found"}` with that status.'],
      c: ['tip', 'Use `status.HTTP_201_CREATED` style constants: self-documenting and typo-proof.'],
      o: { codes: { c: ['200', '201', '204', '404', '409', '422'], hl: [1, 2], bad: [3, 4] }, client: { s: 'good', sub: 'branch on status' }, note: { t: '@router.post(..., status_code=201) · @router.delete(..., status_code=204) -> None · raise HTTPException(404, "Item not found")' } }, f: [['main', 'client', 'good', '201 / 204 / 404']], d: ['+ Success codes declared per operation', '+ Errors raise HTTPException with the right code'], m: ['+few', '!1,900', '!6', '+works'] },
    { tag: 'SOLUTION', n: 'Created + Location', h: '201 Created with a Location header',
      p: ['When a POST creates something, return **201** and a `Location` header pointing at the new resource so clients do not have to build URLs themselves: add a `response: Response` parameter and set `response.headers["Location"] = f"/items/{item.id}"`, or use `request.url_for("get_item", item_id=item.id)` to build it from the route name.', 'If the same endpoint sometimes creates and sometimes returns an existing object (an upsert or an idempotent retry), set the code dynamically: `response.status_code = 200` for “already existed” and keep 201 for “created”.'],
      c: ['tip', '`request.url_for(name, **params)` builds URLs from route names, so renaming a path never breaks Location headers.'],
      o: { note: { t: 'HTTP/1.1 201 Created · Location: /items/42 · {"id": 42, "name": "Pallet jack"}' } } },
    { tag: 'CASE', n: '409 vs 422 vs 400', h: 'Case: the codes people mix up',
      p: ['**422** is what FastAPI sends when values fail validation: a negative price, a bad email. **409 Conflict** is for valid requests that clash with the current state: the SKU already exists, the order is already shipped, stock is insufficient. **400** is for malformed requests that are not about a field value, or business errors you cannot express better. **404** when the target does not exist, and also to hide resources the caller may not know about.', '**401** means “who are you?” (missing or invalid credentials, send a `WWW-Authenticate` header); **403** means “I know who you are, and no”. Getting these right lets clients show the right message: log in again, fix the form, or refresh and retry.'],
      c: ['key', '422 = invalid values. 409 = valid but conflicts with state. 401 = not authenticated. 403 = not allowed.'],
      o: { codes: { c: ['422 bad value', '409 SKU exists', '404 no such item', '401 no token', '403 not yours'], hl: [], bad: [] }, note: { t: 'price=-1 → 422 · duplicate SKU → 409 · ship a shipped order → 409 · wrong user → 403 (or 404 to hide)' } } },
    { tag: 'PROBLEM', n: 'One huge file', h: 'The 1,900-line main.py',
      p: ['Back to structure. Every endpoint in one module means every change touches the same file, imports pile up at the top, helper functions for orders sit next to admin reports, and nobody can see the shape of the API. Tests import `main` and pull in everything.', 'This is not a FastAPI limitation. FastAPI provides **APIRouter** precisely so an application can be split into modules that are assembled at startup into one app with one OpenAPI schema.'],
      c: ['warn', 'A single giant module is a merge-conflict machine and hides the structure of the API.'],
      o: { main: { s: 'bad', sub: '40 endpoints, constant conflicts' }, note: { t: '@app.get × 40 · 60 imports · helpers for every area in one file' } }, m: ['few', '!1,900', '!6', 'works'] },
    { tag: 'SOLUTION', n: 'APIRouter', h: 'Split the app with APIRouter',
      p: ['Create `app/routers/items.py` with `router = APIRouter(prefix="/items", tags=["items"])` and decorate endpoints with `@router.get("/{item_id}")`. In `main.py`, `app.include_router(items.router)` mounts it. The prefix is prepended to every path, the tag groups the endpoints in `/docs`, and the result is still one app with one schema.', 'A router can carry shared settings: `dependencies=[Depends(require_admin)]` applies an auth check to every endpoint in `admin.py`, and `responses={404: {...}}` documents common errors once. You can also pass `prefix=` and `dependencies=` at `include_router` time, which is handy for mounting the same router under `/v1` and `/v2`.'],
      c: ['key', 'One router per area of the API: prefix + tags + shared dependencies, assembled in main.py.'],
      add: ['items', 'orders', 'admin', 'docs'], o: { main: { s: 'good', sub: 'creates app, includes routers', l: 'app/main.py' }, items: { s: 'good' }, orders: { s: 'good' }, admin: { s: 'good' }, docs: { s: 'good' }, note: { t: 'app.include_router(items.router) · app.include_router(orders.router) · app.include_router(admin.router)' } }, f: [['main', 'items', 'good', 'include'], ['main', 'orders', 'good', 'include'], ['main', 'admin', 'good', 'include'], ['orders', 'docs', 'good', 'tags']], d: ['+ One module per area', '+ Shared prefix, tags and auth per router', '+ Still one OpenAPI schema'], m: ['few', '+60', '+0-1', 'works'] },
    { tag: 'CASE', n: 'Layout', h: 'Case: a layout that avoids circular imports',
      p: ['A dependable layout: `app/main.py` (create app, include routers, lifespan), `app/routers/*.py` (HTTP layer only), `app/schemas/*.py` (Pydantic In/Out models), `app/models.py` (ORM), `app/services/*.py` (business logic, no FastAPI imports), `app/deps.py` (shared dependencies such as `get_db`, `get_current_user`), `app/config.py` (Settings).', 'Imports flow one way: routers → services → models. Routers never import `main`, and nothing imports routers except `main`. Keeping services free of FastAPI makes them reusable from CLI scripts, workers and tests.'],
      c: ['tip', 'Routers handle HTTP; services hold rules. A service that raises a domain error can be mapped to 404/409 by an exception handler.'],
      o: { note: { t: 'main → routers → services → models · deps.py shared · services never import fastapi' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: status codes and routers',
      table: [['Situation', 'Code / tool'], ['Created', '201 + Location'], ['Deleted, no body', '204, return None'], ['Accepted for later', '202 + job URL'], ['Invalid values', '422 (automatic)'], ['Conflicts with state', '409'], ['Not authenticated / not allowed', '401 / 403'], ['Split the app', '`APIRouter(prefix, tags, dependencies)`'], ['Assemble', '`app.include_router(router)`']],
      c: ['tip', 'Next module: dependency injection, the feature that ties routers, databases and auth together.'],
      o: { codes: { c: ['200', '201', '204', '404', '409', '422', '500'], hl: [0, 1, 2], bad: [] }, note: { t: 'Honest status codes, one router per area.' } }, m: ['0', '60', '0-1', 'works'] },
  ],
  code: { title: 'PYTHON', src: `# app/routers/items.py
from fastapi import APIRouter, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

router = APIRouter(prefix="/items", tags=["items"])

class ItemIn(BaseModel):
    sku: str = Field(pattern=r"^[A-Z]{3}-\\d{4}$")
    name: str = Field(min_length=1, max_length=100)

class ItemOut(ItemIn):
    id: int

ITEMS: dict[int, ItemOut] = {}

@router.post("", status_code=status.HTTP_201_CREATED)
def create_item(body: ItemIn, request: Request, response: Response) -> ItemOut:
    if any(i.sku == body.sku for i in ITEMS.values()):
        raise HTTPException(status.HTTP_409_CONFLICT, detail="SKU already exists")
    item = ItemOut(id=len(ITEMS) + 1, **body.model_dump())
    ITEMS[item.id] = item
    response.headers["Location"] = str(request.url_for("get_item", item_id=item.id))
    return item

@router.get("/{item_id}", name="get_item")
def get_item(item_id: int) -> ItemOut:
    if item_id not in ITEMS:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Item not found")
    return ITEMS[item_id]

@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(item_id: int) -> None:
    if ITEMS.pop(item_id, None) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Item not found")


# app/routers/admin.py
from fastapi import APIRouter, Depends, Header, HTTPException

def require_admin(x_admin_token: str = Header()) -> None:
    if x_admin_token != "change-me":            # real auth comes in the security module
        raise HTTPException(status_code=403, detail="Admins only")

admin_router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])

@admin_router.get("/stats")
def stats() -> dict:
    return {"items": len(ITEMS)}


# app/main.py
from fastapi import FastAPI

app = FastAPI(title="Warehouse API")
app.include_router(router)          # from app.routers.items import router
app.include_router(admin_router)    # from app.routers.admin import admin_router

# POST /items {"sku":"PLT-0001","name":"Pallet jack"} → 201, Location: http://.../items/1
# POST same SKU again → 409 · DELETE /items/1 → 204 · GET /admin/stats without header → 422, wrong token → 403` },
  quiz: [
    ['A client tries to create an item whose SKU already exists. Best status?', ['422', '409 Conflict', '200 with an error body'], 1, 'The request is valid but conflicts with current state.'],
    ['What must a 204 response not have?', ['Headers', 'A body', 'A status line'], 1, 'Return None from the handler.'],
    ['What does `APIRouter(prefix="/admin", dependencies=[Depends(require_admin)])` give you?', ['A separate app with its own docs', 'Every endpoint in the router gets the /admin prefix and the admin check', 'Nothing until you call router.run()'], 1, 'Router-level dependencies run for every operation in it.'],
  ],
},
};
