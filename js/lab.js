// Endpoint Lab: choose the decisions behind a FastAPI endpoint and get a review (with the lesson behind each
// finding), rough scores, and the generated, runnable code those choices imply.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEY = 'routewise:lab';

const OPTS = {
  op: ['Operation', [['list', 'List items (GET /items)'], ['get', 'Get one (GET /items/{id})'], ['create', 'Create (POST /items)'], ['update', 'Partial update (PATCH /items/{id})'], ['delete', 'Delete (DELETE /items/{id})']]],
  fn: ['Function style', [['async', 'async def + async driver'], ['asyncblock', 'async def + blocking call inside'], ['sync', 'def (runs in threadpool)']]],
  db: ['Database access', [['none', 'In-memory dict'], ['sqla', 'SQLAlchemy 2.0 session dependency'], ['global', 'One global session shared by all requests']]],
  schema: ['Schemas', [['orm', 'Return the ORM object, no response_model'], ['split', 'ItemIn / ItemOut Pydantic models']]],
  auth: ['Authentication', [['none', 'None'], ['apikey', 'API key header'], ['jwt', 'JWT bearer + current user'], ['owner', 'JWT + ownership check']]],
  page: ['Pagination (list only)', [['none', 'Return everything'], ['offset', 'limit / offset with bounds'], ['keyset', 'Cursor (keyset)']]],
  errors: ['Not-found handling', [['none', 'Return None (200 null)'], ['http', 'raise HTTPException(404)']]],
  side: ['Side work after write', [['inline', 'Send email inline'], ['bg', 'BackgroundTasks'], ['queue', 'Job queue (ARQ/Celery)'], ['nothing', 'None']]],
  rate: ['Rate limiting', [['no', 'None'], ['yes', 'Per-user token bucket (Redis)']]],
  tests: ['Tests', [['no', 'None'], ['yes', 'pytest + dependency overrides']]],
};
const MESSY = { op: 'create', fn: 'asyncblock', db: 'global', schema: 'orm', auth: 'none', page: 'none', errors: 'none', side: 'inline', rate: 'no', tests: 'no' };
const BEST = { op: 'create', fn: 'async', db: 'sqla', schema: 'split', auth: 'owner', page: 'keyset', errors: 'http', side: 'bg', rate: 'yes', tests: 'yes' };

function evaluate(c) {
  const W = [], warn = (sev, text, lesson) => W.push({ sev, text, lesson });
  const one = ['get', 'update', 'delete'].includes(c.op), write = ['create', 'update', 'delete'].includes(c.op);
  let p50 = c.db === 'none' ? 2 : 8, rps = 900, sec = 100, maint = 100;
  if (c.fn === 'asyncblock') { rps = 40; p50 += 40; warn(3, 'A blocking call (requests, time.sleep, a sync DB driver) inside async def freezes the event loop: every other request on this worker waits. Use an async library, plain def, or await asyncio.to_thread(...).', 'Async Pitfalls'); }
  if (c.fn === 'sync') { rps = 450; warn(0, 'Plain def endpoints run in a threadpool (40 threads by default via AnyIO). Fine for sync drivers; just not as cheap as true async for thousands of concurrent waits.', 'Async Pitfalls'); }
  if (c.db === 'global') { sec -= 10; maint -= 25; warn(3, 'One global Session shared by concurrent requests is not thread- or task-safe: transactions interleave, one request’s rollback discards another’s work. Use a session-per-request dependency with yield.', 'Dependencies with yield'); }
  if (c.db === 'none') warn(1, 'An in-memory dict loses data on restart and is not shared between workers. Fine for a prototype only.', 'SQLAlchemy 2.0 with FastAPI');
  if (c.schema === 'orm') { sec -= 20; maint -= 20; warn(3, 'Returning ORM objects without a response model can leak columns such as password_hash or internal flags, and any column rename silently breaks clients. Declare ItemOut and return it.', 'Response Models'); if (c.op === 'create' || c.op === 'update') warn(2, 'Accepting the ORM model shape as input invites mass assignment: clients can set id, owner_id or is_admin. Use an ItemIn model with only the writable fields.', 'Injection, Mass Assignment & Uploads'); }
  if (c.auth === 'none') { sec -= write ? 35 : 15; warn(write ? 3 : 1, write ? 'Anyone on the internet can change data. Require authentication on write endpoints.' : 'Public read endpoint: fine only if the data is truly public.', 'OAuth2 Password Flow & JWT'); }
  if (c.auth === 'apikey') warn(0, 'API keys identify a service, not a person. Store only a hash, support rotation, and scope each key.', 'API Keys for Services');
  if (c.auth === 'jwt' && one && c.op !== 'get') { sec -= 20; warn(3, 'Authenticated but no ownership check: any logged-in user can modify anyone’s item by changing the id (broken object-level authorization, OWASP API #1).', 'Current User & Permissions'); }
  if (c.auth === 'jwt' && c.op === 'get') { sec -= 10; warn(2, 'Any logged-in user can read any item by id. Filter by owner or check permissions.', 'Current User & Permissions'); }
  if (c.op === 'list') {
    if (c.page === 'none') { p50 += 180; rps = Math.min(rps, 60); warn(3, 'Returning every row: response time and memory grow with the table, and one client can take the service down. Add limit with an upper bound.', 'Pagination & Query Performance'); }
    if (c.page === 'offset') { p50 += 6; warn(0, 'Offset pagination gets slower on deep pages (the database still walks the skipped rows) and can skip or repeat items when rows are inserted. Keyset avoids both.', 'Pagination & Query Performance'); }
    if (c.page === 'keyset') p50 += 2;
  }
  if (one && c.errors === 'none') { maint -= 15; warn(2, 'Missing items return 200 with null: clients cannot tell "not found" from success. Raise HTTPException(404).', 'HTTPException & Custom Errors'); }
  if (write && c.side === 'inline') { p50 += 600; warn(2, 'Sending email inline adds the SMTP round trip (~0.6 s) to every response, and an SMTP outage turns writes into errors. Move it after the response.', 'Background Tasks & Job Queues'); }
  if (write && c.side === 'bg') warn(0, 'BackgroundTasks run in the same process after the response: perfect for small jobs, but they are lost if the worker restarts. Use a queue for work that must not be lost.', 'Background Tasks & Job Queues');
  if (c.rate === 'no') { sec -= 10; warn(1, 'No rate limit: a script or a bug in a client can exhaust your workers or your database.', 'Rate Limiting'); }
  if (c.tests === 'no') { maint -= 25; warn(2, 'No tests: refactors and FastAPI/Pydantic upgrades become risky. TestClient plus dependency overrides makes endpoint tests a few lines each.', 'Dependency Overrides'); }
  if (c.fn === 'async' && c.db === 'sqla') warn(0, 'Async SQLAlchemy needs an async driver (asyncpg, aiosqlite) and AsyncSession; set expire_on_commit=False so returned objects can be serialised after commit.', 'Async Databases');
  return { p50: Math.round(p50), rps, sec: Math.max(0, sec), maint: Math.max(0, maint), W: W.sort((a, b) => b.sev - a.sev) };
}

function code(c) {
  const isAsync = c.fn !== 'sync', A = isAsync ? 'async ' : '', AW = isAsync && c.db === 'sqla' && c.fn === 'async' ? 'await ' : '';
  const asyncDb = c.db === 'sqla' && c.fn === 'async';
  const lines = ['from typing import Annotated', ''];
  const imp = new Set(['from fastapi import APIRouter, Depends, HTTPException, status']);
  imp.add('from pydantic import BaseModel, ConfigDict, Field');
  if (c.db === 'sqla') imp.add(asyncDb ? 'from sqlalchemy.ext.asyncio import AsyncSession' : 'from sqlalchemy.orm import Session');
  if (c.db !== 'none') imp.add('from sqlalchemy import select');
  if (c.side === 'bg') imp.add('from fastapi import BackgroundTasks');
  if (c.fn === 'asyncblock') imp.add('import requests  # ✗ blocking HTTP client');
  const out = [...imp, '', 'from .models import Item', c.db === 'sqla' ? `from .db import ${asyncDb ? 'get_async_session' : 'get_session'}` : '', c.db === 'global' ? 'from .db import SessionLocal\n\nsession = SessionLocal()  # ✗ shared by every request' : '', c.auth !== 'none' ? (c.auth === 'apikey' ? 'from .security import require_api_key' : 'from .security import get_current_user, User') : '', c.rate === 'yes' ? 'from .limits import rate_limit' : '', c.side === 'queue' ? 'from .worker import queue' : '', c.side === 'bg' || c.side === 'inline' ? 'from .mail import send_item_email' : ''].filter(x => x !== '');
  lines.length = 0; lines.push('from typing import Annotated', ...out, '');
  if (c.schema === 'split') lines.push('class ItemIn(BaseModel):', '    name: str = Field(min_length=1, max_length=100)', '    price: float = Field(gt=0)', '', 'class ItemUpdate(BaseModel):', '    name: str | None = Field(default=None, min_length=1, max_length=100)', '    price: float | None = Field(default=None, gt=0)', '', 'class ItemOut(BaseModel):', '    model_config = ConfigDict(from_attributes=True)', '    id: int', '    name: str', '    price: float', '');
  if (c.db === 'sqla') lines.push(`DB = Annotated[${asyncDb ? 'AsyncSession' : 'Session'}, Depends(${asyncDb ? 'get_async_session' : 'get_session'})]`);
  if (c.auth === 'jwt' || c.auth === 'owner') lines.push('CurrentUser = Annotated[User, Depends(get_current_user)]');
  const deps = [];
  if (c.auth === 'apikey') deps.push('Depends(require_api_key)');
  if (c.rate === 'yes') deps.push('Depends(rate_limit("items", per_minute=60))');
  lines.push(`router = APIRouter(prefix="/items", tags=["items"]${deps.length ? `, dependencies=[${deps.join(', ')}]` : ''})`, '');
  const params = [];
  if (c.op !== 'list' && c.op !== 'create') params.push('item_id: int');
  if (c.op === 'create') params.push(c.schema === 'split' ? 'payload: ItemIn' : 'payload: dict  # ✗ any shape accepted');
  if (c.op === 'update') params.push(c.schema === 'split' ? 'payload: ItemUpdate' : 'payload: dict  # ✗ any field can be set');
  if (c.db === 'sqla') params.push('db: DB');
  if (c.auth === 'jwt' || c.auth === 'owner') params.push('user: CurrentUser');
  if (c.op === 'list' && c.page === 'offset') params.push('limit: Annotated[int, Query(ge=1, le=100)] = 20', 'offset: Annotated[int, Query(ge=0)] = 0');
  if (c.op === 'list' && c.page === 'keyset') params.push('limit: Annotated[int, Query(ge=1, le=100)] = 20', 'after_id: int | None = None');
  if (c.side === 'bg' && c.op !== 'list' && c.op !== 'get') params.push('background: BackgroundTasks');
  if (params.some(p => p.includes('Query('))) lines.splice(1, 0, 'from fastapi import Query');
  const out1 = c.schema === 'split' ? (c.op === 'list' ? 'list[ItemOut]' : c.op === 'delete' ? 'None' : 'ItemOut') : null;
  const method = { list: 'get', get: 'get', create: 'post', update: 'patch', delete: 'delete' }[c.op];
  const path = c.op === 'list' || c.op === 'create' ? '""' : '"/{item_id}"';
  const sc = c.op === 'create' ? ', status_code=status.HTTP_201_CREATED' : c.op === 'delete' ? ', status_code=status.HTTP_204_NO_CONTENT' : '';
  lines.push(`@router.${method}(${path}${sc})`, `${A}def ${c.op}_item(${params.length ? '\n    ' + params.join(',\n    ') + ',\n' : ''})${out1 ? ' -> ' + out1 : ''}:`);
  const body = [];
  const sess = c.db === 'global' ? 'session' : 'db';
  const own = c.auth === 'owner' ? ' or item.owner_id != user.id' : '';
  const fetch = () => {
    if (c.db === 'none') body.push('item = ITEMS.get(item_id)');
    else body.push(`item = ${c.db === 'sqla' ? AW : ''}${sess}.get(Item, item_id)`);
    if (c.errors === 'http') body.push(`if item is None${own}:`, '    raise HTTPException(status.HTTP_404_NOT_FOUND, "Item not found")');
    else if (c.auth === 'owner') body.push('if item and item.owner_id != user.id:', '    raise HTTPException(status.HTTP_404_NOT_FOUND, "Item not found")');
  };
  if (c.fn === 'asyncblock') body.push('requests.get("https://pricing.internal/check", timeout=5)  # ✗ blocks the event loop');
  if (c.op === 'list') {
    if (c.db === 'none') body.push('items = list(ITEMS.values())');
    else {
      let q = 'select(Item)';
      if (c.auth === 'owner' || c.auth === 'jwt') q += '.where(Item.owner_id == user.id)';
      if (c.page === 'keyset') body.push(`stmt = ${q}.order_by(Item.id).limit(limit)`, 'if after_id is not None:', '    stmt = stmt.where(Item.id > after_id)');
      else if (c.page === 'offset') body.push(`stmt = ${q}.order_by(Item.id).limit(limit).offset(offset)`);
      else body.push(`stmt = ${q}  # ✗ unbounded`);
      body.push(`items = (${c.db === 'sqla' ? AW : ''}${sess}.scalars(stmt)).all()`);
    }
    body.push(c.page === 'offset' || c.page === 'keyset' ? 'return items' : 'return items');
  } else if (c.op === 'get') { fetch(); body.push('return item'); }
  else if (c.op === 'create') {
    const data = c.schema === 'split' ? 'payload.model_dump()' : '**payload';
    body.push(c.db === 'none' ? `item = Item(id=len(ITEMS) + 1, ${c.schema === 'split' ? '**payload.model_dump()' : '**payload'})` : `item = Item(${c.schema === 'split' ? '**' + data : data}${c.auth === 'owner' || c.auth === 'jwt' ? ', owner_id=user.id' : ''})`);
    if (c.db === 'none') body.push('ITEMS[item.id] = item'); else body.push(`${sess}.add(item)`, `${c.db === 'sqla' ? AW : ''}${sess}.commit()`, `${c.db === 'sqla' ? AW : ''}${sess}.refresh(item)`);
  } else if (c.op === 'update') {
    fetch();
    body.push(c.schema === 'split' ? 'for field, value in payload.model_dump(exclude_unset=True).items():' : 'for field, value in payload.items():  # ✗ can set owner_id, id…', '    setattr(item, field, value)');
    if (c.db !== 'none') body.push(`${c.db === 'sqla' ? AW : ''}${sess}.commit()`);
  } else if (c.op === 'delete') {
    fetch();
    if (c.db === 'none') body.push('ITEMS.pop(item_id, None)'); else body.push(`${c.db === 'sqla' ? AW : ''}${sess}.delete(item)`, `${c.db === 'sqla' ? AW : ''}${sess}.commit()`);
  }
  if (['create', 'update', 'delete'].includes(c.op)) {
    if (c.side === 'inline') body.push('send_item_email(item.id)  # ✗ slow SMTP call before responding');
    if (c.side === 'bg') body.push('background.add_task(send_item_email, item.id)');
    if (c.side === 'queue') body.push(`${isAsync ? 'await ' : ''}queue.enqueue_job("send_item_email", item.id)`);
    if (c.op !== 'delete') body.push('return item');
  }
  lines.push(...body.map(b => '    ' + b));
  if (c.db === 'none') lines.splice(lines.findIndex(l => l.startsWith('router =')), 0, 'ITEMS: dict[int, Item] = {}  # ✗ lost on restart, not shared by workers', '');
  if (c.tests === 'yes') {
    lines.push('', '', '# tests/test_items.py', 'from fastapi.testclient import TestClient', 'from app.main import app', c.auth === 'jwt' || c.auth === 'owner' ? 'from app.security import get_current_user, User\n\napp.dependency_overrides[get_current_user] = lambda: User(id=1, email="ada@example.com")' : '', 'client = TestClient(app)', '',
      c.op === 'create' ? 'def test_create_item_returns_201():\n    r = client.post("/items", json={"name": "Desk", "price": 199.5})\n    assert r.status_code == 201\n    assert r.json()["name"] == "Desk"\n\ndef test_rejects_negative_price():\n    r = client.post("/items", json={"name": "Desk", "price": -1})\n    assert r.status_code == 422' : c.op === 'list' ? 'def test_list_is_bounded():\n    r = client.get("/items", params={"limit": 500})\n    assert r.status_code == 422' : 'def test_missing_item_is_404():\n    r = client.' + method + '("/items/999999"' + (c.op === 'update' ? ', json={"price": 5}' : '') + ')\n    assert r.status_code == 404');
  }
  return lines.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
}

export function renderLab(view) {
  let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { saved = null; }
  const cfg = { ...MESSY, ...(saved || {}) };
  view.innerHTML = `<div class="page"><h1 style="font-size:30px">Endpoint Lab</h1>
    <p class="note">Make the decisions behind one FastAPI endpoint and see what they cost: rough latency and throughput per worker, security and maintainability scores, a review with the lesson behind each finding, and the code those choices produce. Numbers are illustrative.</p>
    <div class="ptabs"><button class="btn" data-p="messy">Start from a risky endpoint</button><button class="btn" data-p="best">Show a strong endpoint</button></div>
    <div class="tool"><div class="card ctl"><div class="blocks">${Object.entries(OPTS).map(([k, [label, opts]]) => `<div class="blk"><b>${label}</b><select data-k="${k}" aria-label="${label}">${opts.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></div>`).join('')}</div></div>
    <div class="card out"><div class="scores" id="sc"></div><div id="warn"></div><div class="codeview" style="display:block;position:static"><h4>APP/ROUTERS/ITEMS.PY</h4><pre id="df"></pre></div></div></div></div>`;
  const sels = [...view.querySelectorAll('select[data-k]')];
  const sync = () => sels.forEach(s => { s.value = cfg[s.dataset.k]; });
  const draw = () => {
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* storage may be unavailable */ }
    const r = evaluate(cfg);
    const t = (v, g, b) => v <= g ? 'good' : v >= b ? 'bad' : 'warn';
    view.querySelector('#sc').innerHTML = [
      ['P50 LATENCY', r.p50 + ' ms', t(r.p50, 30, 150)],
      ['REQ/S PER WORKER', r.rps, r.rps >= 400 ? 'good' : r.rps >= 100 ? 'warn' : 'bad'],
      ['SECURITY', r.sec + '/100', r.sec >= 85 ? 'good' : r.sec >= 60 ? 'warn' : 'bad'],
      ['MAINTAINABILITY', r.maint + '/100', r.maint >= 85 ? 'good' : r.maint >= 60 ? 'warn' : 'bad'],
    ].map(([k, v, c]) => `<div class="score"><small>${k}</small><b style="color:var(--${c})">${v}</b></div>`).join('');
    view.querySelector('#warn').innerHTML = r.W.length ? `<p class="note"><b>Review (${r.W.filter(w => w.sev > 0).length} findings):</b></p><ul style="margin:0;padding-left:18px;line-height:1.6;font-size:14px">${r.W.map(w => `<li><b style="color:var(--${w.sev >= 3 ? 'bad' : w.sev === 2 ? 'warn' : w.sev === 1 ? 'acc2' : 'muted'})">${['Tip', 'Minor', 'Fix', 'Critical'][w.sev]}:</b> ${esc(w.text)} <span class="note">→ lesson: ${esc(w.lesson)}</span></li>`).join('')}</ul>` : '<p class="note"><b>Review:</b> strong endpoint. Next: add observability and load-test it.</p>';
    view.querySelector('#df').textContent = code(cfg);
  };
  sels.forEach(s => s.onchange = () => { cfg[s.dataset.k] = s.value; draw(); });
  view.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { Object.assign(cfg, b.dataset.p === 'best' ? BEST : MESSY); sync(); draw(); });
  sync(); draw();
}
