// Module 04 · Databases (detailed)
export default {
'sqlalchemy-setup': {
  min: 16,
  learn: ['Explain engine, connection pool, Session and ORM models', 'Declare typed models with Mapped and mapped_column', 'Create a session-per-request dependency', 'Write queries with the 2.0 select() style', 'Configure the pool for a web app', 'Keep ORM models separate from API schemas'],
  met: ['Raw SQL strings', 'Type errors caught', 'Connections open', 'Query style'],
  nodes: {
    ep: { x: 140, y: 100, l: 'Endpoint', i: 'code', sub: 'db: DB', w: 160 },
    sess: { x: 420, y: 100, l: 'Session', i: 'layers', sub: 'unit of work, identity map', w: 230 },
    engine: { x: 720, y: 100, l: 'Engine', i: 'gear', sub: 'create_engine(url)', w: 200 },
    pool: { k: 'db', x: 720, y: 260, l: 'Connection pool', i: 'db', sub: 'pool_size=10', w: 210, v: 20 },
    pg: { k: 'db', x: 720, y: 410, l: 'PostgreSQL', i: 'db', sub: 'tables', w: 180 },
    model: { x: 420, y: 260, l: 'class Product(Base)', i: 'grid', sub: 'Mapped[...] columns', w: 230 },
    schema: { x: 140, y: 260, l: 'ProductOut', i: 'filter', sub: 'Pydantic', w: 170 },
    note: { k: 'text', x: 330, y: 420, w: 460, l: 'SQL', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Strings of SQL', h: 'Hand-written SQL in every endpoint',
      p: ['Mei’s catalogue API runs SQL strings through a raw driver: `cur.execute("SELECT id, name, price FROM products WHERE id = %s", (pid,))` and maps tuples to dicts by position. When a column is added, three endpoints silently shift fields. A colleague once built a query with an f-string and created an SQL injection hole.', 'There is nothing wrong with SQL. What is missing is a typed description of the tables in Python, a safe query builder, and a consistent way to manage connections and transactions.'],
      c: ['key', 'An ORM is not about avoiding SQL; it is about typed models, safe parameterised queries and managed transactions.'],
      show: ['ep', 'pg', 'note'], o: { ep: { s: 'hot', sub: 'SQL strings + tuples' }, note: { t: 'cur.execute(f"SELECT * FROM products WHERE name = ’{q}’")  # ✗ injection · row[2] is price… or is it?' } }, f: [['ep', 'pg', 'bad', 'raw SQL']], m: ['!31', '!0', '!unmanaged', '!strings'] },
    { tag: 'CONCEPT', n: 'Engine & pool', h: 'The engine owns a pool of connections',
      p: ['`engine = create_engine("postgresql+psycopg://app:pw@db/shop", pool_size=10, max_overflow=20, pool_pre_ping=True)` is created **once** per process. It knows the dialect (how to speak Postgres) and holds a **connection pool**: opening a Postgres connection costs a few milliseconds and memory on the server, so connections are reused across requests.', '`pool_pre_ping=True` checks a connection before handing it out, which avoids errors after the database restarts or a firewall drops idle connections. Size the pool so that `workers × (pool_size + max_overflow)` stays below Postgres `max_connections`.'],
      c: ['warn', '4 Uvicorn workers × (10 + 20) = 120 possible connections. Check that against max_connections (often 100).'],
      add: ['engine', 'pool'], o: { engine: { s: 'good' }, pool: { s: 'good' }, note: { t: 'engine = create_engine(DATABASE_URL, pool_size=10, max_overflow=20, pool_pre_ping=True)  # once per process' } }, f: [['engine', 'pool', 'good', 'owns'], ['pool', 'pg', 'good', 'reused connections']] },
    { tag: 'CONCEPT', n: 'Typed models', h: 'Declarative models with Mapped[...]',
      p: ['SQLAlchemy 2.0 models are typed classes: `class Product(Base): __tablename__ = "products"; id: Mapped[int] = mapped_column(primary_key=True); name: Mapped[str] = mapped_column(String(200), index=True); price: Mapped[Decimal] = mapped_column(Numeric(10, 2)); description: Mapped[str | None]`. `Mapped[str | None]` makes the column nullable; `Mapped[str]` makes it NOT NULL.', 'Because columns are typed, `product.price` is known to be a `Decimal` by your editor and mypy. `Base` is `class Base(DeclarativeBase): pass`, and `Base.metadata` describes all tables (used by Alembic for migrations).'],
      c: ['tip', 'In 2.0 style, nullability comes from the `Mapped[...]` annotation: `Mapped[str | None]` → NULL allowed.'],
      add: ['model'], o: { model: { s: 'good' }, note: { t: 'id: Mapped[int] = mapped_column(primary_key=True) · name: Mapped[str] = mapped_column(String(200)) · description: Mapped[str | None]' } }, f: [['model', 'pg', 'good', 'maps to table']], m: ['31', '+typed', 'unmanaged', 'strings'] },
    { tag: 'CONCEPT', n: 'Session', h: 'The Session: your unit of work',
      p: ['A **Session** is a workspace for one unit of work. It borrows a connection from the pool when it first needs one, starts a transaction, tracks objects you load or add (the *identity map*: the same row is the same Python object within a session), and on `commit()` flushes pending changes as INSERT/UPDATE/DELETE and commits. `close()` releases the connection.', '`SessionLocal = sessionmaker(engine, expire_on_commit=False)` is a factory. `expire_on_commit=False` keeps loaded attributes readable after commit, which matters in APIs where you commit and then serialise the object in the response.'],
      c: ['key', 'Engine: one per process. Session: one per request (unit of work). Never share a session across concurrent requests.'],
      add: ['sess'], o: { sess: { s: 'good' }, note: { t: 'SessionLocal = sessionmaker(engine, expire_on_commit=False) · with SessionLocal() as db: ... db.commit()' } }, f: [['sess', 'engine', 'good', 'borrow connection'], ['engine', 'pool', 'good', '']] },
    { tag: 'SOLUTION', n: 'get_db', h: 'A session per request via Depends',
      p: ['Combine with the previous module: `def get_db(): with SessionLocal() as db: yield db` and `DB = Annotated[Session, Depends(get_db)]`. Each request gets a fresh session, and its connection returns to the pool when the request ends. Endpoints use `db.get(Product, product_id)` for primary-key lookups, `db.add(obj)` + `db.commit()` for writes.', 'Plain `def` endpoints are the right choice with a synchronous engine: FastAPI runs them in the threadpool so blocking database calls do not freeze the event loop. Async engines are a later lesson.'],
      c: ['tip', 'Sync SQLAlchemy → `def` endpoints. Async SQLAlchemy (AsyncSession) → `async def` endpoints.'],
      o: { ep: { s: 'good', sub: 'def get_product(db: DB)' }, note: { t: 'def get_db(): with SessionLocal() as db: yield db · DB = Annotated[Session, Depends(get_db)]' } }, f: [['ep', 'sess', 'good', 'db: DB'], ['sess', 'engine', 'good', ''], ['engine', 'pool', 'good', ''], ['pool', 'pg', 'good', 'SQL']], d: ['+ Session per request, always closed', '+ Connections pooled and reused'], m: ['31', 'typed', '+pooled', 'strings'] },
    { tag: 'SOLUTION', n: 'select()', h: '2.0-style queries with select()',
      p: ['Queries are built with `select()` and executed by the session: `db.scalars(select(Product).where(Product.price < 50).order_by(Product.name).limit(20)).all()` returns `list[Product]`. `db.scalar(select(func.count()).select_from(Product))` returns one value. `db.execute(select(Product.id, Product.name))` returns rows of tuples.', 'Every value is sent as a bound parameter, never interpolated into the SQL string, so `where(Product.name == user_input)` is safe from injection. Turn on `echo=True` on the engine while learning to see the exact SQL.'],
      c: ['key', 'Use `db.scalars(select(Model)...)` for objects, `db.scalar(...)` for one value, `db.get(Model, pk)` for primary-key lookups.'],
      o: { note: { t: 'SELECT products.id, products.name, products.price FROM products WHERE products.price < %(price_1)s ORDER BY products.name LIMIT %(param_1)s' } }, m: ['+0', 'typed', 'pooled', '+select()'] },
    { tag: 'SOLUTION', n: 'Schemas apart', h: 'ORM models in, Pydantic schemas out',
      p: ['Endpoints return ORM objects through a response model: `-> ProductOut` with `model_config = ConfigDict(from_attributes=True)`. Inputs come in as `ProductCreate` and become ORM objects with `Product(**body.model_dump())`. The ORM model describes storage; the schemas describe the API contract. A new internal column (`cost_price`) never appears in responses unless you add it to `ProductOut`.', 'SQLModel (by FastAPI’s author) merges the two into one class hierarchy. It is convenient for small apps; many teams still prefer separate models once the API and the schema evolve independently.'],
      c: ['tip', 'SQLModel is a fine choice for small services; separate ORM and Pydantic models scale better as the API grows.'],
      add: ['schema'], o: { schema: { s: 'good', sub: 'from_attributes' }, note: { t: 'def get_product(product_id: int, db: DB) -> ProductOut: return db.get(Product, product_id)' } }, f: [['model', 'schema', 'good', 'from_attributes'], ['schema', 'ep', 'good', 'response']] },
    { tag: 'TRADE-OFF', n: 'ORM limits', h: 'Trade-off: ORM convenience vs control',
      p: ['The ORM makes common work fast and safe, but it can hide expensive behaviour: lazy loading in loops (N+1 queries), loading whole objects when you need two columns, or flushing at surprising moments (autoflush before queries). Read the SQL it emits for hot endpoints.', 'For reporting queries, bulk operations or database-specific features, use SQLAlchemy Core (`select` over columns, `insert().values([...])`) or `text()` with bound parameters. Both run through the same engine, pool and transaction.'],
      c: ['warn', 'Turn on SQL logging in development and look at what each endpoint really sends to the database.'],
      o: { note: { t: 'ORM for entities · Core / text("... :p") with params for reports and bulk · never f-strings' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: SQLAlchemy 2.0 with FastAPI',
      table: [['Piece', 'Rule'], ['Engine', 'One per process; owns the pool'], ['Pool', '`workers × (size + overflow)` < max_connections'], ['Model', '`Mapped[...]` + `mapped_column`'], ['Session', 'One per request, via yield dependency'], ['`expire_on_commit=False`', 'Objects readable after commit'], ['Queries', '`select()`, `scalars`, `scalar`, `get`'], ['Schemas', 'Pydantic `from_attributes` for output'], ['Sync engine', 'Use `def` endpoints']],
      c: ['tip', 'Next: complete CRUD endpoints on top of this setup.'],
      o: { note: { t: 'Typed models, pooled connections, one session per request.' } }, m: ['0', 'typed', 'pooled', 'select()'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" sqlalchemy psycopg[binary]
from collections.abc import Iterator
from decimal import Decimal
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Numeric, String, create_engine, func, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

DATABASE_URL = "sqlite:///./catalog.db"   # e.g. postgresql+psycopg://app:pw@localhost/shop
engine = create_engine(DATABASE_URL, pool_pre_ping=True, echo=False)
SessionLocal = sessionmaker(engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200), index=True)
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    description: Mapped[str | None]
    cost_price: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))   # internal only

Base.metadata.create_all(engine)          # use Alembic for real projects (later lesson)

def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db

DB = Annotated[Session, Depends(get_db)]

class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    description: str | None = None

class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    price: Decimal
    description: str | None

app = FastAPI()

@app.post("/products", status_code=201)
def create_product(body: ProductCreate, db: DB) -> ProductOut:
    product = Product(**body.model_dump())
    db.add(product)
    db.commit()
    return product

@app.get("/products/{product_id}")
def get_product(product_id: int, db: DB) -> ProductOut:
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(404, "Product not found")
    return product                         # cost_price is not exposed

@app.get("/products")
def cheap_products(db: DB, max_price: Decimal = Decimal("50")) -> dict:
    rows = db.scalars(select(Product).where(Product.price < max_price).order_by(Product.name).limit(20)).all()
    total = db.scalar(select(func.count()).select_from(Product))
    return {"total": total, "items": [ProductOut.model_validate(p) for p in rows]}` },
  quiz: [
    ['How many engines should a FastAPI process create?', ['One per request', 'One, shared; sessions are per request', 'One per endpoint'], 1, 'The engine owns the pool; creating many defeats pooling.'],
    ['What does `Mapped[str | None]` mean for the column?', ['It is optional in Python only', 'It is nullable in the database', 'It is a primary key'], 1, 'Nullability follows the annotation in 2.0 style.'],
    ['Why set `expire_on_commit=False` in an API?', ['Faster commits', 'So attributes stay loaded after commit for serialisation', 'To disable transactions'], 1, 'Otherwise accessing attributes after commit triggers reloads (and errors in async).'],
  ],
},

'crud-endpoints': {
  min: 16,
  learn: ['Implement create, read, list, update and delete endpoints', 'Return 404 consistently with a reusable helper', 'Do partial updates correctly with exclude_unset', 'Handle unique-constraint violations as 409', 'Filter, sort and paginate list endpoints safely', 'Decide between hard and soft deletes'],
  met: ['Endpoints', 'Wrong status codes', 'Data overwritten by PATCH', 'Unbounded queries'],
  nodes: {
    client: { k: 'user', x: 100, y: 120, n: 2, l: 'Client', sub: 'admin app' },
    c: { x: 380, y: 60, l: 'POST /products', i: 'code', sub: '201 + Location', w: 200 },
    r: { x: 380, y: 160, l: 'GET /products/{id}', i: 'code', sub: '200 or 404', w: 210 },
    l: { x: 380, y: 260, l: 'GET /products', i: 'code', sub: 'filter + page', w: 200 },
    u: { x: 380, y: 360, l: 'PATCH /products/{id}', i: 'code', sub: 'partial update', w: 220 },
    d: { x: 380, y: 460, l: 'DELETE /products/{id}', i: 'code', sub: '204', w: 220 },
    db: { k: 'db', x: 760, y: 200, l: 'products', i: 'db', sub: 'UNIQUE(sku)', w: 180 },
    note: { k: 'text', x: 780, y: 410, w: 330, l: 'HTTP', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Five operations', h: 'The five endpoints every resource needs',
      p: ['Mei’s admin team needs to manage products: create one, view one, list with filters, change some fields, and remove one. That is **CRUD** (create, read, update, delete) mapped onto HTTP: `POST /products`, `GET /products/{id}`, `GET /products`, `PATCH /products/{id}`, `DELETE /products/{id}`.', 'They look simple, and that is why bugs slip in: wrong status codes, PATCH that wipes fields, lists without limits, duplicate SKUs that crash with a 500. This lesson writes each one carefully.'],
      c: ['key', 'CRUD endpoints are the backbone of most APIs. Getting the details right once gives you a template for every resource.'],
      show: ['client', 'c', 'r', 'l', 'u', 'd', 'db', 'note'], o: { note: { t: 'POST 201 · GET 200/404 · GET list 200 · PATCH 200/404/409 · DELETE 204/404' } }, f: [['client', 'c', 'acc2', ''], ['client', 'r', 'acc2', ''], ['client', 'l', 'acc2', ''], ['client', 'u', 'acc2', ''], ['client', 'd', 'acc2', '']], m: ['5', '?', '?', '?'] },
    { tag: 'SOLUTION', n: 'Create', h: 'Create: validate, insert, 201',
      p: ['`POST /products` takes `ProductCreate`, builds `Product(**body.model_dump())`, `db.add`, `db.commit()`, and returns `ProductOut` with **201 Created** and a `Location` header. The client never sends `id` or `created_at`: those come from the database, which is why `ProductCreate` has no such fields and uses `extra="forbid"`.', '`db.commit()` flushes the INSERT; with `expire_on_commit=False`, the generated `id` is already on the object for the response.'],
      c: ['tip', 'Never accept server-owned fields (id, timestamps, owner) in create bodies.'],
      o: { c: { s: 'good' }, note: { t: 'POST /products {"sku":"DSK-0001","name":"Desk","price":"199.00"} → 201 Location: /products/17' } }, f: [['c', 'db', 'good', 'INSERT']], m: ['5', '0', '?', '?'] },
    { tag: 'PROBLEM', n: 'Duplicate', h: 'The duplicate SKU becomes a 500',
      p: ['SKU must be unique, enforced by `UNIQUE(sku)` in the database. When a client creates a product with an existing SKU, the INSERT raises `IntegrityError` and, uncaught, FastAPI returns **500 Internal Server Error**. Monitoring pages someone at night for what is really a client mistake.', 'Checking first (`SELECT ... WHERE sku = :sku`) is not enough on its own: two concurrent requests can both see “not taken” and both insert. The database constraint is the real guard; the code must translate its error.'],
      c: ['warn', 'Check-then-insert is a race. Let the unique constraint decide, and map its error to 409.'],
      o: { c: { s: 'bad', sub: 'IntegrityError → 500' }, db: { s: 'bad', sub: 'duplicate key' }, note: { t: 'sqlalchemy.exc.IntegrityError: duplicate key value violates unique constraint "products_sku_key"' } }, f: [['c', 'db', 'bad', 'INSERT dup']], m: ['5', '!1', '?', '?'] },
    { tag: 'SOLUTION', n: '409', h: 'Map IntegrityError to 409 Conflict',
      p: ['Wrap the commit: `try: db.commit() except IntegrityError: db.rollback(); raise HTTPException(409, "SKU already exists")`. The rollback is required: after a failed flush the session is in a failed state until rolled back. For larger apps, register an exception handler for `IntegrityError` that inspects the constraint name and returns a consistent 409 body.', 'This works under concurrency: whichever request commits second gets the 409, no race window.'],
      c: ['tip', 'Name your constraints (`UniqueConstraint("sku", name="uq_products_sku")`) so handlers can tell which rule was violated.'],
      o: { c: { s: 'good', sub: '201 or 409' }, db: { s: 'good', sub: 'UNIQUE(sku)' }, note: { t: 'except IntegrityError: db.rollback(); raise HTTPException(409, "SKU already exists")' } }, f: [['c', 'db', 'good', 'INSERT']], d: ['+ Duplicate → 409, not 500', '+ Correct under concurrent requests'], m: ['5', '+0', '?', '?'] },
    { tag: 'SOLUTION', n: 'Read + 404', h: 'Read one: a reusable get-or-404',
      p: ['`db.get(Product, product_id)` returns the object or `None`. Every endpoint that touches one product needs the same “or 404” logic, so put it in a helper or, better, a dependency: `def product_or_404(product_id: int, db: DB) -> Product`. Endpoints then declare `product: Annotated[Product, Depends(product_or_404)]` and never repeat the check.', 'The dependency receives `product_id` from the path because the name matches the path template, exactly as an endpoint would.'],
      c: ['key', 'A “load or 404” dependency removes the most repeated lines in CRUD code.'],
      o: { r: { s: 'good', sub: 'Depends(product_or_404)' }, note: { t: 'GET /products/999 → 404 {"detail": "Product not found"}' } }, f: [['r', 'db', 'good', 'SELECT by pk']] },
    { tag: 'SOLUTION', n: 'List', h: 'List: filter, sort, bounded page',
      p: ['Build the statement step by step: start with `select(Product)`, add `.where(Product.name.ilike(f"%{q}%"))` only if `q` is given (the value is still a bound parameter), add `.where(Product.price <= max_price)` if given, then a whitelisted sort (`Literal["name", "-price", ...]` mapped to columns) and `.limit(limit).offset(offset)` with `limit` capped at 100.', 'Return an envelope: `{"items": [...], "limit": 20, "offset": 40, "total": 312}` so clients can paginate. Counting on every request can be expensive on huge tables; the performance module covers keyset pagination.'],
      c: ['warn', 'Never sort by a raw client string. Map allowed sort keys to columns explicitly.'],
      o: { l: { s: 'good', sub: 'q, max_price, sort, limit ≤ 100' }, note: { t: 'GET /products?q=desk&sort=-price&limit=20&offset=40 → {"items": [...], "total": 312}' } }, f: [['l', 'db', 'good', 'SELECT … LIMIT 20']], m: ['5', '0', '?', '+0'] },
    { tag: 'PROBLEM', n: 'PATCH wipes', h: 'The PATCH that erased descriptions',
      p: ['The first PATCH implementation did `for k, v in body.model_dump().items(): setattr(product, k, v)` with a `ProductUpdate` model where every field defaults to `None`. A client sends `{"price": "149.00"}` and the product’s name and description become `NULL`: every field the client did not mention was dumped as `None` and written.', 'Partial update must distinguish “not sent” from “sent as null”.'],
      c: ['warn', '`model_dump()` includes defaults. For PATCH you almost always want `model_dump(exclude_unset=True)`.'],
      o: { u: { s: 'bad', sub: 'name, description → NULL' }, note: { t: 'PATCH {"price": "149.00"} → name=None, description=None  ✗' } }, f: [['u', 'db', 'bad', 'UPDATE all columns']], m: ['5', '0', '!yes', '0'] },
    { tag: 'SOLUTION', n: 'exclude_unset', h: 'Partial updates with exclude_unset',
      p: ['`changes = body.model_dump(exclude_unset=True)` contains only keys the client actually sent: `{"price": Decimal("149.00")}`. Apply them with `setattr`, commit, return the product. A client that explicitly sends `{"description": null}` gets the description cleared, which is the intended meaning. Guard non-nullable columns in `ProductUpdate` so `{"name": null}` is a 422, not a database error.', 'PUT, by contrast, replaces the whole resource and should use a model with all fields required.'],
      c: ['key', 'PATCH = apply only the fields sent (`exclude_unset=True`). PUT = full replacement with a complete body.'],
      o: { u: { s: 'good', sub: 'only sent fields' }, note: { t: 'PATCH {"price": "149.00"} → UPDATE products SET price=149.00 WHERE id=17' } }, f: [['u', 'db', 'good', 'UPDATE price']], d: ['+ Untouched fields stay as they were', '+ Explicit null clears nullable fields'], m: ['5', '0', '+no', '0'] },
    { tag: 'TRADE-OFF', n: 'Delete', h: 'Trade-off: hard delete or soft delete?',
      p: ['`DELETE` with `db.delete(product); db.commit()` and **204** is simple and right for data you truly want gone (and for privacy erasure requests). But products referenced by old orders cannot be removed without breaking history, and admins sometimes delete by mistake.', 'A **soft delete** sets `deleted_at = now()` and every query filters `deleted_at IS NULL`. It keeps history and allows undo, at the cost of remembering that filter everywhere (or using a default query criteria) and of unique constraints that must ignore deleted rows (a partial unique index).'],
      c: ['tip', 'Decide per resource. Orders and products: usually soft delete. Personal data on request: hard delete.'],
      o: { d: { s: 'good', sub: '204 (hard or soft)' }, note: { t: 'hard: DELETE → gone · soft: UPDATE SET deleted_at=now() + WHERE deleted_at IS NULL everywhere' } }, f: [['d', 'db', 'good', 'DELETE / UPDATE']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: CRUD endpoints',
      table: [['Operation', 'Details'], ['POST', '201 + Location; no server-owned fields'], ['Unique violation', 'rollback + 409'], ['GET one', 'get-or-404 dependency'], ['GET list', 'Optional filters, whitelisted sort, bounded limit'], ['PATCH', '`model_dump(exclude_unset=True)`'], ['PUT', 'Full replacement'], ['DELETE', '204; hard or soft by resource']],
      c: ['tip', 'Next: relationships between tables, and the N+1 query trap.'],
      o: { note: { t: 'Five endpoints, each with the right code and no silent data loss.' } }, m: ['5', '0', 'no', '0'] },
  ],
  code: { title: 'PYTHON', src: `from collections.abc import Iterator
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Numeric, String, create_engine, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

engine = create_engine("sqlite:///./crud.db")
SessionLocal = sessionmaker(engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    sku: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    description: Mapped[str | None]

Base.metadata.create_all(engine)

def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db

DB = Annotated[Session, Depends(get_db)]

class ProductCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    sku: str = Field(pattern=r"^[A-Z]{3}-\\d{4}$")
    name: str = Field(min_length=1, max_length=200)
    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    description: str | None = None

class ProductUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(default=None, min_length=1, max_length=200)   # not nullable: null → 422
    price: Decimal = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    description: str | None = None

class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    sku: str
    name: str
    price: Decimal
    description: str | None

def product_or_404(product_id: int, db: DB) -> Product:
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    return product

ProductDep = Annotated[Product, Depends(product_or_404)]
SORTS = {"name": Product.name.asc(), "-name": Product.name.desc(),
         "price": Product.price.asc(), "-price": Product.price.desc()}

app = FastAPI()

def commit_or_409(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "SKU already exists")

@app.post("/products", status_code=201)
def create(body: ProductCreate, db: DB, request: Request, response: Response) -> ProductOut:
    product = Product(**body.model_dump())
    db.add(product)
    commit_or_409(db)
    response.headers["Location"] = str(request.url_for("read", product_id=product.id))
    return product

@app.get("/products/{product_id}", name="read")
def read(product: ProductDep) -> ProductOut:
    return product

@app.get("/products")
def list_products(db: DB, q: str | None = None, max_price: Decimal | None = None,
                  sort: Literal["name", "-name", "price", "-price"] = "name",
                  limit: Annotated[int, Query(ge=1, le=100)] = 20,
                  offset: Annotated[int, Query(ge=0)] = 0) -> dict:
    stmt = select(Product)
    if q:
        stmt = stmt.where(Product.name.ilike(f"%{q}%"))     # still a bound parameter
    if max_price is not None:
        stmt = stmt.where(Product.price <= max_price)
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = db.scalars(stmt.order_by(SORTS[sort]).limit(limit).offset(offset)).all()
    return {"items": [ProductOut.model_validate(p) for p in rows],
            "total": total, "limit": limit, "offset": offset}

@app.patch("/products/{product_id}")
def update(product: ProductDep, body: ProductUpdate, db: DB) -> ProductOut:
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(product, field, value)
    commit_or_409(db)
    return product

@app.delete("/products/{product_id}", status_code=204)
def delete(product: ProductDep, db: DB) -> None:
    db.delete(product)
    db.commit()` },
  quiz: [
    ['A unique constraint rejects a duplicate SKU. What should the API return?', ['500', '409 after rolling back the session', '422'], 1, 'The request is valid but conflicts with existing data.'],
    ['Why use `model_dump(exclude_unset=True)` in PATCH?', ['It is faster', 'To apply only fields the client sent and not overwrite others with defaults', 'To drop None values'], 1, 'exclude_unset is about what was sent, not about None.'],
    ['Why is “SELECT to check, then INSERT” not enough to prevent duplicates?', ['It is too slow', 'Two concurrent requests can both pass the check', 'SELECT cannot see uncommitted rows of your own session'], 1, 'Only the database constraint is race-free.'],
  ],
},

'relationships': {
  min: 16,
  learn: ['Model one-to-many and many-to-many relationships', 'Use relationship() with back_populates and typed Mapped collections', 'Recognise the N+1 query problem in an endpoint', 'Fix it with selectinload and joinedload', 'Return nested data through response models', 'Use lazy="raise" to catch accidental lazy loads'],
  met: ['Queries per request', 'Response time', 'DB load', 'Hidden lazy loads'],
  nodes: {
    ep: { x: 140, y: 110, l: 'GET /orders', i: 'code', sub: '50 orders + lines', w: 180 },
    orders: { k: 'db', x: 460, y: 110, l: 'orders', i: 'db', sub: '1 query', w: 180 },
    lines: { k: 'db', x: 760, y: 110, l: 'order_lines', i: 'db', sub: '50 queries', w: 190 },
    customers: { k: 'db', x: 760, y: 280, l: 'customers', i: 'db', sub: '50 queries', w: 190 },
    tags: { k: 'db', x: 460, y: 280, l: 'product_tags', i: 'db', sub: 'many-to-many', w: 190 },
    log: { k: 'chips', x: 180, y: 300, w: 260, l: 'SQL LOG', c: ['SELECT orders', 'SELECT lines ×50', 'SELECT customer ×50'] },
    note: { k: 'text', x: 500, y: 430, w: 600, l: 'MODEL', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Related tables', h: 'Orders have lines and a customer',
      p: ['Mei’s order API stores `customers`, `orders` (each with a `customer_id` foreign key) and `order_lines` (each with an `order_id`). Products have many tags, and tags have many products, through a `product_tags` association table. `GET /orders` must return each order with its customer name and lines.', 'In SQLAlchemy, foreign keys describe the database; `relationship()` describes how to navigate between objects in Python: `order.customer`, `order.lines`, `product.tags`.'],
      c: ['key', 'ForeignKey = database link. relationship() = Python attribute that follows it.'],
      show: ['ep', 'orders', 'lines', 'customers', 'note'], o: { note: { t: 'customers 1 ── * orders 1 ── * order_lines · products * ── * tags (product_tags)' } }, f: [['orders', 'lines', 'dim', 'order_id FK'], ['orders', 'customers', 'dim', 'customer_id FK']], m: ['?', '?', '?', '?'] },
    { tag: 'CONCEPT', n: 'relationship()', h: 'Typed relationships in 2.0 style',
      p: ['On `Order`: `customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"))`, `customer: Mapped["Customer"] = relationship(back_populates="orders")`, `lines: Mapped[list["OrderLine"]] = relationship(back_populates="order", cascade="all, delete-orphan")`. On `Customer`: `orders: Mapped[list["Order"]] = relationship(back_populates="customer")`. `back_populates` keeps both sides in sync in memory.', 'For many-to-many, define an association `Table("product_tags", Base.metadata, Column("product_id", ForeignKey(...), primary_key=True), Column("tag_id", ...))` and `tags: Mapped[list["Tag"]] = relationship(secondary=product_tags, back_populates="products")`.'],
      c: ['tip', '`cascade="all, delete-orphan"` on order lines: removing a line from `order.lines` deletes it; deleting the order deletes its lines.'],
      add: ['tags'], o: { note: { t: 'lines: Mapped[list["OrderLine"]] = relationship(back_populates="order", cascade="all, delete-orphan")' } }, f: [['orders', 'lines', 'good', 'order.lines'], ['orders', 'customers', 'good', 'order.customer'], ['tags', 'orders', 'dim', '']] },
    { tag: 'PROBLEM', n: 'N+1', h: 'The N+1 query problem',
      p: ['The endpoint loads 50 orders with one query and returns them through `OrderOut`, which includes `customer_name` and `lines`. During serialisation, each `order.lines` and `order.customer` access triggers a **lazy load**: a separate SELECT per order. 1 + 50 + 50 = **101 queries** for one page. Locally with 5 orders nobody noticed; in production the endpoint takes 900 ms and the database CPU climbs.', 'This is the most common ORM performance bug, and it hides inside innocent-looking attribute access.'],
      c: ['warn', 'Lazy loading in a loop = one query per row. Watch the SQL log, not just the code.'],
      add: ['log'], o: { lines: { s: 'bad', sub: '50 queries' }, customers: { s: 'bad', sub: '50 queries' }, log: { bad: [1, 2] }, ep: { s: 'bad', sub: '101 queries, 900 ms' }, note: { t: 'for order in orders: order.lines  # SELECT ... WHERE order_lines.order_id = ?  ×50' } }, f: [['ep', 'orders', 'good', '1'], ['ep', 'lines', 'bad', '×50'], ['ep', 'customers', 'bad', '×50']], m: ['!101', '!900 ms', '!high', '!yes'] },
    { tag: 'SOLUTION', n: 'selectinload', h: 'selectinload: one extra query per relationship',
      p: ['Tell the query what you will need: `select(Order).options(selectinload(Order.lines), selectinload(Order.customer)).limit(50)`. SQLAlchemy loads the 50 orders, then runs `SELECT ... FROM order_lines WHERE order_id IN (...50 ids...)` and the same for customers. **3 queries** total, whatever the page size.', '`selectinload` is the best default for collections (one-to-many, many-to-many): no row duplication, predictable query count. Chain for deeper trees: `selectinload(Order.lines).selectinload(OrderLine.product)`.'],
      c: ['key', 'Collections → `selectinload`. It turns N+1 into 1 + one query per relationship.'],
      o: { lines: { s: 'good', sub: '1 query (IN ...)' }, customers: { s: 'good', sub: '1 query (IN ...)' }, log: { c: ['SELECT orders', 'SELECT lines WHERE order_id IN (…)', 'SELECT customers WHERE id IN (…)'], bad: [], hl: [1, 2] }, ep: { s: 'good', sub: '3 queries, 35 ms' }, note: { t: 'select(Order).options(selectinload(Order.lines), selectinload(Order.customer))' } }, f: [['ep', 'orders', 'good', '1'], ['ep', 'lines', 'good', '1'], ['ep', 'customers', 'good', '1']], d: ['+ 101 queries → 3', '+ Query count independent of page size'], m: ['+3', '+35 ms', '+low', '!yes'] },
    { tag: 'SOLUTION', n: 'joinedload', h: 'joinedload: one query with a JOIN',
      p: ['For a single related object (many-to-one, like `order.customer`), `joinedload(Order.customer)` adds a LEFT OUTER JOIN to the main query, so orders and customers arrive in **one** query. It is efficient for to-one relationships.', 'For collections, joins multiply rows (an order with 20 lines comes back 20 times) and break `LIMIT` semantics, which is why collections usually use `selectinload`. If you do joinedload a collection, call `.unique()` on the result.'],
      c: ['tip', 'To-one → `joinedload`. To-many → `selectinload`. Measure if unsure.'],
      o: { log: { c: ['SELECT orders LEFT JOIN customers', 'SELECT lines WHERE order_id IN (…)'], hl: [0, 1] }, ep: { sub: '2 queries, 30 ms' }, note: { t: '.options(joinedload(Order.customer), selectinload(Order.lines))  → 2 queries' } }, m: ['+2', '+30 ms', '+low', '!yes'] },
    { tag: 'SOLUTION', n: 'lazy="raise"', h: 'Make accidental lazy loads fail loudly',
      p: ['Prevent regressions by declaring `relationship(..., lazy="raise")` (or `raiseload("*")` as a query option). Now any access to a relationship that was not explicitly loaded raises an error in tests instead of silently issuing queries in production. Each endpoint must say what it loads.', 'In async SQLAlchemy, implicit lazy loading already fails (with `MissingGreenlet`), so explicit loading is required anyway; `lazy="raise"` gives a clearer message.'],
      c: ['key', '`lazy="raise"` turns hidden N+1 bugs into test failures.'],
      o: { ep: { s: 'good' }, note: { t: 'lines: Mapped[list[OrderLine]] = relationship(back_populates="order", lazy="raise")' } }, m: ['2', '30 ms', 'low', '+no'] },
    { tag: 'SOLUTION', n: 'Nested output', h: 'Nested response models',
      p: ['`class OrderLineOut(BaseModel): sku: str; quantity: int` and `class OrderOut(BaseModel): model_config = ConfigDict(from_attributes=True); id: int; customer: CustomerOut; lines: list[OrderLineOut]`. Pydantic walks the relationships the query already loaded. A flattened field such as `customer_name` can come from a `@computed_field` or from selecting the column directly.', 'Keep nesting shallow: returning order → lines → product → category → … turns one endpoint into a giant graph fetch. Offer separate endpoints or an `include=` parameter for heavy parts.'],
      c: ['tip', 'Only nest what the client needs on that screen; deep graphs are slow and fragile.'],
      o: { note: { t: 'OrderOut{id, customer: CustomerOut{id, name}, lines: [OrderLineOut{sku, quantity}]}' } } },
    { tag: 'CASE', n: 'Many-to-many', h: 'Case: tagging products',
      p: ['Adding a tag: `product.tags.append(tag); db.commit()` inserts a row into `product_tags`. Filtering products by tag: `select(Product).join(Product.tags).where(Tag.name == "office")`. Listing products with their tags: `.options(selectinload(Product.tags))`.', 'If the link needs its own data (who tagged it and when, a quantity, a position), use an **association object** (a mapped class for the link table) instead of a plain `secondary` table.'],
      c: ['tip', 'Link with extra columns → association object model, not a bare secondary table.'],
      o: { tags: { s: 'good', sub: 'product_tags' }, note: { t: 'select(Product).join(Product.tags).where(Tag.name == "office").options(selectinload(Product.tags))' } }, f: [['tags', 'orders', 'dim', '']] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: relationships and loading',
      table: [['Tool', 'Use'], ['`relationship(back_populates=)`', 'Navigate both directions'], ['`Mapped[list[X]]`', 'Collection side'], ['`secondary=`', 'Many-to-many link table'], ['`cascade="all, delete-orphan"`', 'Children live with parent'], ['`selectinload`', 'Collections: 1 query each'], ['`joinedload`', 'To-one: JOIN'], ['`lazy="raise"`', 'Catch hidden lazy loads'], ['N+1', 'Watch the SQL log']],
      c: ['tip', 'Next: Alembic migrations, so schema changes are versioned like code.'],
      o: { note: { t: 'Load what you need, explicitly, in a fixed number of queries.' } }, m: ['2', '30 ms', 'low', 'no'] },
  ],
  code: { title: 'PYTHON', src: `from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, FastAPI
from pydantic import BaseModel, ConfigDict
from sqlalchemy import Column, ForeignKey, String, Table, create_engine, select
from sqlalchemy.orm import (DeclarativeBase, Mapped, Session, joinedload, mapped_column,
                            relationship, selectinload, sessionmaker)

engine = create_engine("sqlite:///./rel.db", echo=True)      # watch the SQL
SessionLocal = sessionmaker(engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

product_tags = Table(
    "product_tags", Base.metadata,
    Column("product_id", ForeignKey("products.id"), primary_key=True),
    Column("tag_id", ForeignKey("tags.id"), primary_key=True),
)

class Customer(Base):
    __tablename__ = "customers"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    orders: Mapped[list["Order"]] = relationship(back_populates="customer", lazy="raise")

class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), index=True)
    customer: Mapped[Customer] = relationship(back_populates="orders", lazy="raise")
    lines: Mapped[list["OrderLine"]] = relationship(
        back_populates="order", cascade="all, delete-orphan", lazy="raise")

class OrderLine(Base):
    __tablename__ = "order_lines"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True)
    sku: Mapped[str] = mapped_column(String(20))
    quantity: Mapped[int]
    order: Mapped[Order] = relationship(back_populates="lines")

class Tag(Base):
    __tablename__ = "tags"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True)
    products: Mapped[list["Product"]] = relationship(secondary=product_tags, back_populates="tags")

class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    tags: Mapped[list[Tag]] = relationship(secondary=product_tags, back_populates="products")

Base.metadata.create_all(engine)

class CustomerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str

class OrderLineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    sku: str
    quantity: int

class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    customer: CustomerOut
    lines: list[OrderLineOut]

def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db

DB = Annotated[Session, Depends(get_db)]
app = FastAPI()

@app.get("/orders")
def list_orders(db: DB, limit: int = 50) -> list[OrderOut]:
    stmt = (select(Order)
            .options(joinedload(Order.customer), selectinload(Order.lines))   # 2 queries total
            .order_by(Order.id.desc()).limit(limit))
    return db.scalars(stmt).all()

@app.get("/products")
def products_by_tag(db: DB, tag: str) -> list[dict]:
    stmt = (select(Product).join(Product.tags).where(Tag.name == tag)
            .options(selectinload(Product.tags)))
    return [{"name": p.name, "tags": [t.name for t in p.tags]} for p in db.scalars(stmt).unique()]` },
  quiz: [
    ['An endpoint loads 50 orders, then accesses `order.lines` for each. How many queries with default lazy loading?', ['1', '2', '51'], 2, '1 for orders plus 1 per order: N+1.'],
    ['Which loader is the usual choice for a one-to-many collection?', ['joinedload', 'selectinload', 'lazy="select"'], 1, 'selectinload avoids row multiplication and keeps query count constant.'],
    ['What does `lazy="raise"` do?', ['Speeds up loading', 'Raises an error when a relationship is accessed without being loaded explicitly', 'Raises if the row is missing'], 1, 'It turns hidden N+1 queries into visible failures.'],
  ],
},

'alembic-migrations': {
  min: 15,
  learn: ['Explain why create_all is not enough after the first deploy', 'Set up Alembic with your models’ metadata', 'Autogenerate, review and apply a migration', 'Make schema changes that are safe on a live database', 'Run migrations in deployment and CI', 'Recover from mistakes with downgrade and new revisions'],
  met: ['Schema drift between envs', 'Manual SQL in prod', 'Downtime per change', 'Reviewable history'],
  nodes: {
    models: { x: 160, y: 100, l: 'models.py', i: 'code', sub: 'Product + stock column', w: 200 },
    alembic: { x: 460, y: 100, l: 'alembic revision', i: 'gear', sub: '--autogenerate', w: 210 },
    rev: { k: 'doc', x: 760, y: 100, l: '2026_07_add_stock.py', i: 'doc', sub: 'upgrade / downgrade', w: 240 },
    dev: { k: 'db', x: 300, y: 300, l: 'dev DB', i: 'db', sub: 'head', w: 150 },
    staging: { k: 'db', x: 520, y: 300, l: 'staging DB', i: 'db', sub: 'head', w: 160 },
    prod: { k: 'db', x: 740, y: 300, l: 'prod DB', i: 'db', sub: '3 revisions behind', w: 190 },
    ver: { k: 'chips', x: 180, y: 430, w: 300, l: 'alembic_version', c: ['a1b2 init', 'c3d4 add_orders', 'e5f6 add_stock'] },
    note: { k: 'text', x: 700, y: 440, w: 420, l: 'SHELL', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'create_all', h: 'create_all works exactly once',
      p: ['Mei’s app calls `Base.metadata.create_all(engine)` at startup. It creates missing tables, which was perfect on day one. Then she adds `stock: Mapped[int]` to `Product`. `create_all` does nothing: the table already exists, and it never alters existing tables. Production crashes with `column products.stock does not exist`.', 'Her colleague fixes production by hand with `ALTER TABLE` in a psql session. Staging gets a slightly different statement. Three weeks later nobody knows which environment has which schema.'],
      c: ['warn', '`create_all` only creates missing tables. It never adds columns, changes types or drops anything.'],
      show: ['models', 'dev', 'staging', 'prod', 'note'], o: { prod: { s: 'bad', sub: 'no stock column' }, staging: { s: 'hot', sub: 'stock INT NULL (by hand)' }, note: { t: 'psycopg.errors.UndefinedColumn: column products.stock does not exist' } }, m: ['!3 schemas', '!yes', '!outage', '!none'] },
    { tag: 'CONCEPT', n: 'Migrations', h: 'Migrations: schema changes as versioned code',
      p: ['A **migration** is a small Python file with `upgrade()` (apply the change) and `downgrade()` (undo it), plus a revision id and a pointer to its parent revision. Together they form an ordered history of the schema, committed to Git next to the code that needs it.', 'Alembic, SQLAlchemy’s migration tool, records the current revision of each database in a one-row table `alembic_version`. `alembic upgrade head` applies every revision the database does not have yet, in order, so every environment converges to the same schema.'],
      c: ['key', 'Each database knows its revision; `upgrade head` replays exactly the missing steps.'],
      add: ['ver'], o: { ver: { hl: [0, 1] }, note: { t: 'alembic_version: c3d4 → upgrade head applies e5f6 → e5f6' } } },
    { tag: 'SOLUTION', n: 'Setup', h: 'Set up Alembic with your metadata',
      p: ['`alembic init migrations` creates `alembic.ini` and `migrations/env.py`. In `env.py`, import your models and set `target_metadata = Base.metadata`, and read the database URL from your Settings instead of hard-coding it in `alembic.ini`. Remove `create_all` from app startup: from now on, Alembic owns the schema.', 'For an existing database, create a baseline revision that matches it and run `alembic stamp head` to mark it as up to date without executing anything.'],
      c: ['tip', 'Configure a naming convention on `MetaData` so constraint names are deterministic; autogenerate and downgrades then work reliably.'],
      add: ['alembic'], o: { alembic: { s: 'good', sub: 'target_metadata = Base.metadata' }, note: { t: '$ alembic init migrations · env.py: target_metadata = Base.metadata · url from Settings' } } },
    { tag: 'SOLUTION', n: 'Autogenerate', h: 'Autogenerate, then review',
      p: ['`alembic revision --autogenerate -m "add product stock"` compares `Base.metadata` with the live database and writes `op.add_column("products", sa.Column("stock", sa.Integer(), nullable=False))`. Treat it as a **draft**: autogenerate cannot detect column renames (it sees drop + add, which loses data), and it may miss some type or server-default changes.', 'Read every generated migration like code in review. Rename with `op.alter_column(..., new_column_name=...)`, add data migrations where needed, and test both upgrade and downgrade locally.'],
      c: ['warn', 'Autogenerate turns a rename into drop + add. Always review before committing.'],
      add: ['rev'], o: { rev: { s: 'good' }, note: { t: '$ alembic revision --autogenerate -m "add product stock"  → op.add_column("products", Column("stock", Integer, nullable=False))' } }, f: [['models', 'alembic', 'good', 'metadata'], ['alembic', 'rev', 'good', 'draft']], d: ['+ Schema change written as code', '+ Reviewed in the pull request'], m: ['3 schemas', 'yes', 'outage', '+in Git'] },
    { tag: 'PROBLEM', n: 'Locking change', h: 'The migration that locked the table',
      p: ['The draft adds `stock INTEGER NOT NULL` to a 20-million-row table. Without a default, Postgres refuses (existing rows would violate NOT NULL); with a volatile default, older versions rewrite the whole table under an exclusive lock. Either way, a naive migration can fail or block all reads and writes to `products` for minutes during deploy.', 'Schema changes run against a live system with old code still serving traffic. They must be compatible with both the old and the new version of the app during the rollout.'],
      c: ['warn', 'During a rolling deploy, old and new code run at the same time. Every migration must work with both.'],
      o: { prod: { s: 'bad', sub: 'ACCESS EXCLUSIVE lock' }, rev: { s: 'bad', sub: 'NOT NULL, no default' }, note: { t: 'ERROR: column "stock" of relation "products" contains null values' } }, m: ['3 schemas', 'yes', '!minutes', 'in Git'] },
    { tag: 'SOLUTION', n: 'Expand / contract', h: 'Expand and contract: safe changes in steps',
      p: ['Split risky changes. **Expand**: add the column as nullable, or with a constant server default (`server_default="0"`), which modern Postgres applies without rewriting the table. Deploy code that writes the new column. **Backfill** existing rows in batches. **Contract**: once all code uses it, add `NOT NULL` (or drop the old column) in a later migration.', 'Renames follow the same pattern: add new column, write both, backfill, switch reads, stop writing old, drop old. Create indexes on big tables with `postgresql_concurrently=True` inside an autocommit block to avoid blocking writes.'],
      c: ['key', 'Expand → migrate data → contract. Never rename or drop in the same deploy that stops using a column.'],
      o: { rev: { s: 'good', sub: 'add nullable + default' }, prod: { s: 'good', sub: 'no long lock' }, note: { t: 'op.add_column("products", Column("stock", Integer, server_default="0", nullable=False))  # no rewrite' } }, m: ['3 schemas', 'yes', '+none', 'in Git'] },
    { tag: 'SOLUTION', n: 'Run in deploy', h: 'Run migrations as a deploy step',
      p: ['Run `alembic upgrade head` once per deploy, **before** starting the new app version: as a release job, an init container, or a CI/CD step. Do not run it from every app worker at startup: four workers racing to migrate is a classic way to corrupt the version table or deadlock.', 'In CI, spin up a real Postgres, run `alembic upgrade head`, then `alembic check` (fails if models and migrations differ) and your tests. That catches forgotten migrations before merge.'],
      c: ['tip', '`alembic check` in CI fails the build when someone changed a model without a migration.'],
      o: { prod: { s: 'good', sub: 'head' }, staging: { s: 'good', sub: 'head' }, dev: { s: 'good' }, ver: { c: ['a1b2 init', 'c3d4 add_orders', 'e5f6 add_stock'], hl: [0, 1, 2] }, note: { t: 'deploy: alembic upgrade head (once) → start new app version · CI: upgrade head + alembic check + pytest' } }, f: [['rev', 'dev', 'good', ''], ['rev', 'staging', 'good', ''], ['rev', 'prod', 'good', 'upgrade head']], m: ['+1 schema', '+no', 'none', 'in Git'] },
    { tag: 'CASE', n: 'Mistakes', h: 'Case: when a migration goes wrong',
      p: ['`alembic downgrade -1` undoes the last revision, if its `downgrade()` is correct, so write and test downgrades. But downgrading a migration that dropped data cannot bring the data back. In production it is often safer to **roll forward**: write a new revision that fixes the problem.', 'Branches happen when two developers create revisions from the same parent; `alembic heads` shows two heads, and `alembic merge heads` creates a merge revision. Never edit a migration that has already run in a shared environment; add a new one.'],
      c: ['warn', 'Never edit an applied migration. Fix forward with a new revision.'],
      o: { note: { t: '$ alembic heads → 2 heads · $ alembic merge -m "merge" heads · $ alembic downgrade -1 (only if safe)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: Alembic migrations',
      table: [['Command / idea', 'Purpose'], ['`alembic init`', 'Create migration environment'], ['`target_metadata`', 'Let autogenerate see your models'], ['`revision --autogenerate`', 'Draft a migration (review it!)'], ['`upgrade head`', 'Apply missing revisions'], ['`stamp head`', 'Mark an existing DB as current'], ['`alembic check`', 'CI guard for missing migrations'], ['Expand / contract', 'Zero-downtime schema changes'], ['Roll forward', 'Fix with a new revision']],
      c: ['tip', 'Next: async database access with AsyncSession.'],
      o: { note: { t: 'Schema history in Git, applied the same way everywhere.' } }, m: ['1 schema', 'no', 'none', 'in Git'] },
  ],
  code: { title: 'BASH + PYTHON', src: `# pip install alembic
alembic init migrations

# migrations/env.py (key lines)
from app.config import get_settings
from app.models import Base            # imports every model module
config.set_main_option("sqlalchemy.url", get_settings().database_url)
target_metadata = Base.metadata

# app/models.py: deterministic constraint names
from sqlalchemy import MetaData
from sqlalchemy.orm import DeclarativeBase
class Base(DeclarativeBase):
    metadata = MetaData(naming_convention={
        "ix": "ix_%(column_0_label)s",
        "uq": "uq_%(table_name)s_%(column_0_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
        "pk": "pk_%(table_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
    })

# draft a migration, then READ it
alembic revision --autogenerate -m "add product stock"

# migrations/versions/e5f6_add_product_stock.py (reviewed)
from alembic import op
import sqlalchemy as sa

revision = "e5f6"
down_revision = "c3d4"

def upgrade() -> None:
    # expand: constant server default → no table rewrite on modern Postgres
    op.add_column("products", sa.Column("stock", sa.Integer(), server_default="0", nullable=False))
    with op.get_context().autocommit_block():
        op.create_index("ix_products_stock", "products", ["stock"], postgresql_concurrently=True)

def downgrade() -> None:
    with op.get_context().autocommit_block():
        op.drop_index("ix_products_stock", table_name="products", postgresql_concurrently=True)
    op.drop_column("products", "stock")

# apply / inspect
alembic upgrade head
alembic current
alembic history --verbose
alembic check            # in CI: fails if models changed without a migration` },
  quiz: [
    ['You add a column to a model in a project that uses `create_all`. What happens on the existing database?', ['The column is added', 'Nothing: create_all never alters existing tables', 'The table is recreated'], 1, 'That is why migrations exist.'],
    ['Autogenerate sees a renamed column as…', ['a rename', 'a drop plus an add, losing data unless you fix it', 'nothing'], 1, 'Always review autogenerated migrations.'],
    ['Where should `alembic upgrade head` run in production?', ['In every worker at startup', 'Once per deploy, before starting the new version', 'Manually when someone remembers'], 1, 'Parallel workers migrating at once can conflict.'],
  ],
},

'async-db': {
  min: 15,
  learn: ['Set up an async engine and AsyncSession', 'Write an async session dependency', 'Query with await and avoid implicit lazy loads', 'Understand expire_on_commit and MissingGreenlet errors', 'Know when async database access helps and when it does not', 'Avoid sharing an AsyncSession across concurrent tasks'],
  met: ['Event loop blocked', 'Concurrent requests / worker', 'Async errors', 'Threads used'],
  nodes: {
    reqs: { k: 'user', x: 100, y: 110, n: 4, l: 'Requests', sub: '500 concurrent' },
    loop: { x: 400, y: 110, l: 'Event loop', i: 'route', sub: 'async def endpoints', w: 210 },
    sess: { x: 400, y: 270, l: 'AsyncSession', i: 'layers', sub: 'per request', w: 200 },
    eng: { x: 700, y: 270, l: 'AsyncEngine', i: 'gear', sub: 'asyncpg driver', w: 200 },
    pg: { k: 'db', x: 700, y: 110, l: 'PostgreSQL', i: 'db', sub: 'pool 20', w: 180 },
    errs: { k: 'chips', x: 160, y: 330, w: 220, l: 'ERRORS', c: ['MissingGreenlet', 'session shared by tasks'] },
    note: { k: 'text', x: 520, y: 430, w: 600, l: 'CODE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Sync in async', h: 'An async app with a sync database',
      p: ['Ravi’s endpoints are `async def` because they call other services with httpx. But the database code uses a synchronous Session. Every query inside `async def` blocks the event loop for its duration: 5 ms here, 80 ms for a report, during which every other request on the worker waits.', 'He has three honest options: make database endpoints plain `def` (threadpool), wrap DB work in `run_in_threadpool`, or use SQLAlchemy’s **async** API with an async driver so queries are awaited.'],
      c: ['warn', 'A sync DB call inside `async def` blocks the whole worker for the length of the query.'],
      show: ['reqs', 'loop', 'pg', 'note'], o: { loop: { s: 'bad', sub: 'blocked by sync queries' }, note: { t: 'async def get_order(...): db.execute(select(...))  # ✗ blocks the loop' } }, f: [['reqs', 'loop', 'acc2', ''], ['loop', 'pg', 'bad', 'blocking']], m: ['!yes', '!~40', '0', '1'] },
    { tag: 'CONCEPT', n: 'Async engine', h: 'create_async_engine and async drivers',
      p: ['`engine = create_async_engine("postgresql+asyncpg://app:pw@db/shop", pool_size=20, pool_pre_ping=True)` uses **asyncpg**, a native async Postgres driver (psycopg 3 also supports async via `postgresql+psycopg`). For SQLite in tests: `sqlite+aiosqlite:///./test.db`. `SessionLocal = async_sessionmaker(engine, expire_on_commit=False)`.', 'Under the hood, SQLAlchemy’s ORM is still mostly sync code; the async extension uses greenlets to run it while awaiting the driver’s network I/O. You get the same models, the same `select()`, and awaited execution.'],
      c: ['key', 'Same models and queries; different engine (`create_async_engine`), session (`AsyncSession`) and driver (asyncpg).'],
      add: ['sess', 'eng'], o: { sess: { s: 'good' }, eng: { s: 'good' }, note: { t: 'engine = create_async_engine("postgresql+asyncpg://...") · SessionLocal = async_sessionmaker(engine, expire_on_commit=False)' } }, f: [['sess', 'eng', 'good', ''], ['eng', 'pg', 'good', 'asyncpg']] },
    { tag: 'SOLUTION', n: 'Dependency', h: 'An async session dependency',
      p: ['`async def get_db(): async with SessionLocal() as db: yield db` and `DB = Annotated[AsyncSession, Depends(get_db)]`. Endpoints become `async def` and await database calls: `await db.get(Order, id)`, `(await db.scalars(select(Order).limit(20))).all()`, `await db.commit()`, `await db.refresh(order)`.', 'Note what does **not** need await: `db.add(obj)` only registers the object in memory; it touches the database later on flush/commit.'],
      c: ['tip', '`db.add()` is sync; `get`, `execute`, `scalars`, `scalar`, `flush`, `commit`, `refresh`, `delete` are awaited.'],
      o: { loop: { s: 'good', sub: 'awaits queries' }, note: { t: 'order = await db.get(Order, order_id) · rows = (await db.scalars(stmt)).all() · await db.commit()' } }, f: [['reqs', 'loop', 'acc2', ''], ['loop', 'sess', 'good', 'await'], ['sess', 'eng', 'good', ''], ['eng', 'pg', 'good', 'asyncpg']], d: ['+ Queries no longer block the loop', '+ One worker handles hundreds of waiting requests'], m: ['+no', '+~500', '0', '+1'] },
    { tag: 'PROBLEM', n: 'MissingGreenlet', h: 'The error every async beginner hits',
      p: ['Ravi returns `order` and the response model reads `order.lines`. Instead of a hidden extra query (sync), he gets `sqlalchemy.exc.MissingGreenlet: greenlet_spawn has not been called; can’t call await_only() here`. Implicit lazy loading would need to perform I/O during attribute access, which cannot be awaited, so SQLAlchemy refuses.', 'The same error appears when touching attributes after `commit()` with the default `expire_on_commit=True`, because commit expires them and the next access tries to reload.'],
      c: ['warn', '`MissingGreenlet` almost always means “you accessed something that was not loaded”. Load it explicitly.'],
      add: ['errs'], o: { errs: { bad: [0] }, loop: { s: 'bad', sub: 'MissingGreenlet' }, note: { t: 'MissingGreenlet: greenlet_spawn has not been called; can’t call await_only() here' } }, m: ['no', '~500', '!1', '1'] },
    { tag: 'SOLUTION', n: 'Load explicitly', h: 'Eager loading and expire_on_commit=False',
      p: ['Load relationships in the query: `select(Order).options(selectinload(Order.lines))`. After a write, `await db.refresh(order, attribute_names=["lines"])` reloads specific attributes. Keep `expire_on_commit=False` on the session factory so serialising after commit works without reloads.', 'For relationships you sometimes load lazily, SQLAlchemy 2.0 offers `AsyncAttrs`: `await order.awaitable_attrs.lines` performs an explicit awaited lazy load.'],
      c: ['tip', 'In async code every relationship you serialise must be loaded in the query (`selectinload`) or awaited explicitly.'],
      o: { errs: { bad: [], hl: [0] }, loop: { s: 'good', sub: 'explicit loads' }, note: { t: 'select(Order).options(selectinload(Order.lines)) · await order.awaitable_attrs.lines' } }, m: ['no', '~500', '+0', '1'] },
    { tag: 'PROBLEM', n: 'Shared session', h: 'One AsyncSession, many tasks',
      p: ['To speed up a dashboard, Ravi runs three queries with `asyncio.gather(db.scalar(q1), db.scalar(q2), db.scalar(q3))` on the same session. It fails intermittently with errors about concurrent operations: an AsyncSession (like a Session) wraps one connection and one transaction, and is **not safe for concurrent use** by multiple tasks.', 'If you need parallel queries, give each task its own session (and connection), and accept that they are separate transactions.'],
      c: ['warn', 'Never use one AsyncSession from multiple concurrent tasks. One task, one session.'],
      o: { errs: { bad: [1], hl: [] }, sess: { s: 'bad', sub: 'used by 3 tasks' }, note: { t: 'asyncio.gather(db.scalar(q1), db.scalar(q2))  # ✗ same session · use one session per task' } } },
    { tag: 'TRADE-OFF', n: 'Async or not?', h: 'Trade-off: does async DB access pay off?',
      p: ['Async DB access helps when a worker has many concurrent requests spending most of their time waiting on the database and other services. It does not make individual queries faster, and the database itself is often the bottleneck: 500 concurrent requests still share a pool of 20 connections, so most of them wait for a connection anyway.', 'Sync SQLAlchemy with `def` endpoints in the threadpool is simpler and fast enough for many APIs. Choose async when the whole request path is async (httpx, Redis, DB) and concurrency is high; keep one style per service to avoid mixing pitfalls.'],
      c: ['key', 'Async improves concurrency per worker, not query speed. The connection pool still limits throughput.'],
      o: { sess: { s: 'good' }, errs: { bad: [] }, note: { t: 'pool_size bounds concurrent queries · async avoids idle threads · both are valid designs' } }, m: ['no', '~500', '0', '1'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: async databases',
      table: [['Piece', 'Async form'], ['Engine', '`create_async_engine("postgresql+asyncpg://...")`'], ['Session factory', '`async_sessionmaker(engine, expire_on_commit=False)`'], ['Dependency', '`async with SessionLocal() as db: yield db`'], ['Queries', '`await db.scalars(select(...))`'], ['Relationships', '`selectinload` or `awaitable_attrs`'], ['MissingGreenlet', 'Something was not loaded'], ['Concurrency', 'One session per task']],
      c: ['tip', 'Next: transactions and concurrency control.'],
      o: { note: { t: 'Await I/O, load explicitly, never share a session between tasks.' } }, m: ['no', '~500', '0', '1'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" "sqlalchemy[asyncio]" asyncpg aiosqlite
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import ForeignKey, String, func, select
from sqlalchemy.ext.asyncio import AsyncAttrs, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, selectinload

DATABASE_URL = "sqlite+aiosqlite:///./async.db"     # postgresql+asyncpg://app:pw@localhost/shop
engine = create_async_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)

class Base(AsyncAttrs, DeclarativeBase):
    pass

class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    customer: Mapped[str] = mapped_column(String(100))
    lines: Mapped[list["OrderLine"]] = relationship(back_populates="order", cascade="all, delete-orphan")

class OrderLine(Base):
    __tablename__ = "order_lines"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    sku: Mapped[str] = mapped_column(String(20))
    order: Mapped[Order] = relationship(back_populates="lines")

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:               # demo only; use Alembic in real apps
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()

async def get_db() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as db:
        yield db

DB = Annotated[AsyncSession, Depends(get_db)]
app = FastAPI(lifespan=lifespan)

class LineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    sku: str

class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    customer: str
    lines: list[LineOut]

@app.post("/orders", status_code=201)
async def create_order(customer: str, skus: list[str], db: DB) -> OrderOut:
    order = Order(customer=customer, lines=[OrderLine(sku=s) for s in skus])
    db.add(order)                                    # no await: in-memory only
    await db.commit()
    return order                                     # lines already in memory, attrs not expired

@app.get("/orders/{order_id}")
async def get_order(order_id: int, db: DB) -> OrderOut:
    stmt = select(Order).where(Order.id == order_id).options(selectinload(Order.lines))
    order = await db.scalar(stmt)
    if order is None:
        raise HTTPException(404, "Order not found")
    return order                                     # no lazy load → no MissingGreenlet

@app.get("/stats")
async def stats(db: DB) -> dict:
    count = await db.scalar(select(func.count()).select_from(Order))
    return {"orders": count}` },
  quiz: [
    ['What usually causes `MissingGreenlet` in async SQLAlchemy?', ['A slow database', 'Accessing an attribute or relationship that was not loaded', 'Using asyncpg'], 1, 'Implicit lazy loads cannot be awaited; load explicitly.'],
    ['Which call does NOT need await on an AsyncSession?', ['db.commit()', 'db.add(obj)', 'db.scalars(stmt)'], 1, 'add only registers the object in memory.'],
    ['Can several tasks in asyncio.gather share one AsyncSession?', ['Yes, it is async-safe', 'No, use one session per concurrent task', 'Only for reads'], 1, 'A session wraps one connection and transaction.'],
  ],
},

'transactions': {
  min: 16,
  learn: ['Explain atomicity and why multi-step writes need a transaction', 'Spot lost updates and race conditions in an endpoint', 'Use SELECT ... FOR UPDATE row locks', 'Use atomic UPDATE ... WHERE conditions instead of read-modify-write', 'Implement optimistic locking with a version column', 'Lean on database constraints as the last line of defence'],
  met: ['Oversold units', 'Lost updates', 'Lock wait p99', 'Consistency'],
  nodes: {
    a: { k: 'user', x: 100, y: 90, n: 1, l: 'Buyer A', sub: 'buy 1 lamp' },
    b: { k: 'user', x: 100, y: 260, n: 1, l: 'Buyer B', sub: 'buy 1 lamp' },
    ep: { x: 400, y: 175, l: 'POST /checkout', i: 'code', sub: 'read stock → write', w: 200 },
    row: { k: 'db', x: 720, y: 175, l: 'products.stock', i: 'db', sub: 'lamp: 1 left', w: 210 },
    orders: { k: 'db', x: 720, y: 360, l: 'orders', i: 'db', sub: '2 orders, 1 lamp!', w: 180 },
    tl: { k: 'chips', x: 330, y: 370, w: 300, l: 'TIMELINE', c: ['A reads 1', 'B reads 1', 'A writes 0', 'B writes 0'] },
    note: { k: 'text', x: 500, y: 470, w: 640, l: 'SQL', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Checkout', h: 'Read stock, check, write',
      p: ['Mei’s checkout does what anyone would write first: load the product, `if product.stock < qty: raise 409`, then `product.stock -= qty`, insert an order, commit. One lamp is left. It works in every test, because tests send one request at a time.', 'During a flash sale, two buyers press “Buy” within the same millisecond.'],
      c: ['key', 'Code that is correct one request at a time can be wrong when requests overlap.'],
      show: ['a', 'b', 'ep', 'row', 'note'], o: { note: { t: 'product = db.get(Product, id); if product.stock < qty: 409; product.stock -= qty; db.add(Order(...)); db.commit()' } }, f: [['a', 'ep', 'acc2', 'checkout'], ['b', 'ep', 'acc2', 'checkout'], ['ep', 'row', 'good', 'read stock']], m: ['0', '0', '–', '?'] },
    { tag: 'PROBLEM', n: 'Race', h: 'Lost update: two orders, one lamp',
      p: ['Request A reads `stock = 1`. Before A commits, request B also reads `stock = 1`. Both pass the check. A writes `stock = 0` and creates an order; B writes `stock = 0` and creates an order. The database ends with stock 0 and **two** orders for one lamp. B’s write did not see A’s: a classic **lost update** under the default READ COMMITTED isolation level.', 'Wrapping the steps in a transaction is necessary (so a failure in the middle rolls everything back) but not sufficient: two transactions can still both read the same old value.'],
      c: ['warn', 'Atomic (all-or-nothing) is not the same as isolated (no interference). Read-modify-write needs extra protection.'],
      add: ['orders', 'tl'], o: { row: { s: 'bad', sub: 'stock 0' }, orders: { s: 'bad' }, tl: { bad: [1, 3] }, note: { t: 'A: SELECT stock → 1 · B: SELECT stock → 1 · A: UPDATE stock=0 · B: UPDATE stock=0 · 2 orders' } }, f: [['ep', 'row', 'bad', 'both write 0'], ['ep', 'orders', 'bad', '2 orders']], m: ['!1', '!1', '–', '!broken'] },
    { tag: 'CONCEPT', n: 'Transactions', h: 'What a transaction does give you',
      p: ['A transaction groups statements so they **commit together or not at all** (atomicity). If inserting the order fails after decrementing stock, `rollback()` undoes the decrement. Other transactions do not see uncommitted changes. In SQLAlchemy, the session begins a transaction on first use; `commit()` ends it; `with db.begin():` makes the boundary explicit.', 'To stop concurrent transactions from acting on stale reads, you have four tools: row locks, atomic conditional updates, optimistic version checks, and constraints.'],
      c: ['key', 'Transactions give atomicity. Locks, conditional updates, versions and constraints give correctness under concurrency.'],
      o: { tl: { c: ['BEGIN', 'UPDATE stock', 'INSERT order', 'COMMIT or ROLLBACK'], bad: [], hl: [0, 3] }, note: { t: 'with db.begin(): ...  # commit on success, rollback on exception' } } },
    { tag: 'SOLUTION', n: 'FOR UPDATE', h: 'Pessimistic locking: SELECT ... FOR UPDATE',
      p: ['`product = db.scalar(select(Product).where(Product.id == pid).with_for_update())` locks the row until the transaction ends. B’s identical SELECT **waits** until A commits, then reads the new value `stock = 0` and fails the check with a 409. Correct, simple, and easy to reason about.', 'The cost: B waits. Keep locked sections short (no HTTP calls to payment providers while holding a lock), lock rows in a consistent order to avoid deadlocks, and set a `lock_timeout` so waits fail fast instead of piling up.'],
      c: ['warn', 'Never call external services while holding a row lock. Lock, change, commit, then call out.'],
      o: { row: { s: 'good', sub: 'locked by A' }, orders: { s: 'good', sub: '1 order' }, tl: { c: ['A locks + reads 1', 'B waits…', 'A writes 0, commits', 'B reads 0 → 409'], hl: [3], bad: [] }, note: { t: 'SELECT ... FROM products WHERE id = 7 FOR UPDATE' } }, f: [['ep', 'row', 'good', 'FOR UPDATE']], d: ['+ No oversell', '- Concurrent buyers wait for the lock'], m: ['+0', '+0', '!40 ms', '+correct'] },
    { tag: 'SOLUTION', n: 'Atomic UPDATE', h: 'Better: one conditional UPDATE',
      p: ['Let the database do read-check-write in one statement: `UPDATE products SET stock = stock - :qty WHERE id = :id AND stock >= :qty`. In SQLAlchemy: `result = db.execute(update(Product).where(Product.id == pid, Product.stock >= qty).values(stock=Product.stock - qty))`. If `result.rowcount == 0`, there was not enough stock: 409.', 'Each UPDATE locks the row only for the statement’s duration, so there is no read-then-wait window in your code. This is the fastest correct pattern for counters, balances and inventory.'],
      c: ['key', 'Prefer `UPDATE ... SET x = x - n WHERE x >= n` over read-modify-write in Python.'],
      o: { row: { s: 'good', sub: 'stock >= qty in WHERE' }, tl: { c: ['A: UPDATE … rowcount 1', 'B: UPDATE … rowcount 0', 'B → 409'], hl: [0], bad: [] }, note: { t: 'UPDATE products SET stock=stock-1 WHERE id=7 AND stock>=1  → rowcount 0 means sold out' } }, m: ['0', '0', '+2 ms', 'correct'] },
    { tag: 'SOLUTION', n: 'Optimistic', h: 'Optimistic locking with a version column',
      p: ['For edits made over time (an admin opens a product form, changes the description and saves two minutes later), locking is impossible. Add `version_id: Mapped[int]` and `__mapper_args__ = {"version_id_col": version_id}`. SQLAlchemy then issues `UPDATE ... WHERE id = :id AND version_id = :old` and increments the version. If someone else saved first, zero rows match and SQLAlchemy raises `StaleDataError`.', 'Expose the version as an ETag; clients send `If-Match`. A mismatch becomes **412 Precondition Failed** (or 409), and the client reloads before editing again.'],
      c: ['tip', 'Optimistic locking = no waiting, detect conflicts at write time. Ideal for human edits and low contention.'],
      o: { note: { t: 'UPDATE products SET description=..., version_id=4 WHERE id=7 AND version_id=3  → 0 rows → StaleDataError → 412' } } },
    { tag: 'SOLUTION', n: 'Constraints', h: 'Constraints: the last line of defence',
      p: ['Whatever your code does, the database can enforce invariants: `CheckConstraint("stock >= 0")` makes negative stock impossible, a unique constraint prevents a duplicate order for the same idempotency key, a foreign key prevents orphan lines. A bug that slips past the code becomes an `IntegrityError` (map it to 409), not corrupt data.', 'Constraints are cheap, fast, and checked under the database’s own concurrency control, which is stronger than anything you can do in Python.'],
      c: ['key', 'If an invariant must always hold, make the database enforce it.'],
      o: { row: { s: 'good', sub: 'CHECK (stock >= 0)' }, orders: { s: 'good', sub: 'UNIQUE(idempotency_key)' }, note: { t: 'CheckConstraint("stock >= 0") · UniqueConstraint("idempotency_key")' } } },
    { tag: 'CASE', n: 'Isolation levels', h: 'Case: SERIALIZABLE and retries',
      p: ['Postgres also offers stricter isolation: `REPEATABLE READ` and `SERIALIZABLE` (`create_engine(..., isolation_level="SERIALIZABLE")` or per connection via `execution_options`). With SERIALIZABLE, the database aborts one of two conflicting transactions with a serialization failure (SQLSTATE 40001); your code must **retry** the whole transaction.', 'It is powerful for complex invariants across many rows, at the cost of retries under contention. For most API endpoints, conditional updates, row locks and constraints are simpler.'],
      c: ['tip', 'Using SERIALIZABLE? Wrap the transaction in a retry loop for serialization failures (40001).'],
      o: { note: { t: 'READ COMMITTED (default) · REPEATABLE READ · SERIALIZABLE → retry on 40001' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: transactions and concurrency',
      table: [['Problem', 'Tool'], ['Partial writes', 'One transaction, rollback on error'], ['Counters / stock', 'Conditional `UPDATE ... WHERE x >= n`'], ['Read then decide', '`with_for_update()` row lock (short!)'], ['Long human edits', 'Version column + If-Match → 412'], ['Invariants', 'CHECK / UNIQUE / FK constraints'], ['Complex cross-row rules', 'SERIALIZABLE + retry'], ['External calls', 'Never while holding locks']],
      c: ['tip', 'Next module: errors, validation responses and middleware.'],
      o: { row: { s: 'good' }, orders: { s: 'good', sub: '1 order' }, note: { t: 'Make the database the referee for concurrent writes.' } }, m: ['0', '0', '2 ms', 'correct'] },
  ],
  code: { title: 'PYTHON', src: `from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException
from sqlalchemy import CheckConstraint, String, create_engine, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker
from sqlalchemy.orm.exc import StaleDataError

engine = create_engine("sqlite:///./tx.db")
SessionLocal = sessionmaker(engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

class Product(Base):
    __tablename__ = "products"
    __table_args__ = (CheckConstraint("stock >= 0", name="ck_products_stock_nonneg"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(default="")
    stock: Mapped[int]
    version_id: Mapped[int] = mapped_column(default=1)
    __mapper_args__ = {"version_id_col": version_id}      # optimistic locking

class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int]
    qty: Mapped[int]
    idempotency_key: Mapped[str] = mapped_column(String(64), unique=True)

Base.metadata.create_all(engine)

def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db

DB = Annotated[Session, Depends(get_db)]
app = FastAPI()

@app.post("/checkout", status_code=201)
def checkout(product_id: int, qty: int, db: DB,
             idempotency_key: Annotated[str, Header(max_length=64)]) -> dict:
    try:
        with db.begin():                                   # atomic: both or neither
            res = db.execute(
                update(Product)
                .where(Product.id == product_id, Product.stock >= qty)   # check + write in one
                .values(stock=Product.stock - qty)
                .execution_options(synchronize_session=False))
            if res.rowcount == 0:
                raise HTTPException(409, "Not enough stock")
            order = Order(product_id=product_id, qty=qty, idempotency_key=idempotency_key)
            db.add(order)
    except IntegrityError:
        raise HTTPException(409, "Duplicate checkout (idempotency key reused)")
    return {"order_id": order.id}

@app.post("/checkout-locked", status_code=201)
def checkout_locked(product_id: int, qty: int, db: DB) -> dict:
    with db.begin():
        product = db.scalar(select(Product).where(Product.id == product_id).with_for_update())
        if product is None or product.stock < qty:
            raise HTTPException(409, "Not enough stock")
        product.stock -= qty                              # row is locked until commit
    return {"left": product.stock}

@app.patch("/products/{product_id}")
def edit(product_id: int, description: str, db: DB,
         if_match: Annotated[int, Header()]) -> dict:
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(404, "Not found")
    if product.version_id != if_match:
        raise HTTPException(412, "Product changed; reload and retry")
    product.description = description
    try:
        db.commit()                                       # UPDATE ... WHERE version_id = :old
    except StaleDataError:
        db.rollback()
        raise HTTPException(412, "Product changed; reload and retry")
    return {"version": product.version_id}` },
  quiz: [
    ['Two requests both read stock=1 and both write stock=0. What is this called?', ['Deadlock', 'Lost update (race condition)', 'Dirty read'], 1, 'Each overwrote the other’s decision based on a stale read.'],
    ['Which is the simplest correct way to decrement stock?', ['Read, check in Python, write', '`UPDATE ... SET stock = stock - :n WHERE id = :id AND stock >= :n` and check rowcount', 'Use a global Python lock'], 1, 'The database checks and writes atomically; a Python lock does not work across workers.'],
    ['An admin edit uses a version column and the version changed meanwhile. Good response?', ['200 and overwrite', '412 Precondition Failed (or 409) so the client reloads', '500'], 1, 'That is optimistic locking.'],
  ],
},
};
