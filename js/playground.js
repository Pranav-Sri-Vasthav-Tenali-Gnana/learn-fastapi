// Playground: a FastAPI request simulator (how a request maps to path/query/header/body parameters and the
// exact 422 FastAPI + Pydantic v2 would return) and a status-code chooser. Runs entirely in the browser.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TOOLS = [['request', 'Request simulator'], ['status', 'Status code chooser']];

export function renderPlayground(view, tool = 'request') {
  if (!TOOLS.some(t => t[0] === tool)) tool = 'request';
  view.innerHTML = `<div class="page"><h1 style="font-size:30px">Playground</h1>
    <p class="note">Send requests to a pretend FastAPI app that lives in your browser and see exactly how FastAPI reads, converts and validates each value.</p>
    <div class="ptabs">${TOOLS.map(([id, t]) => `<a class="btn ${id === tool ? 'on' : ''}" href="#/playground/${id}">${t}</a>`).join('')}</div>
    <div id="tool"></div></div>`;
  ({ request: requestSim, status: statusTool })[tool](view.querySelector('#tool'));
}

/* ---------- type system (a faithful subset of Pydantic v2 lax mode) ---------- */
const TRUE = ['1', 'on', 't', 'true', 'y', 'yes'], FALSE = ['0', 'off', 'f', 'false', 'n', 'no'];
function convert(spec, raw, fromJson) {
  // returns [value] on success or {type,msg,ctx} on error
  const t = spec.type;
  if (t === 'int') {
    if (fromJson && typeof raw === 'number') { if (!Number.isInteger(raw)) return { type: 'int_from_float', msg: 'Input should be a valid integer, got a number with a fractional part' }; return check(spec, raw); }
    if (fromJson && typeof raw === 'boolean') return { type: 'int_type', msg: 'Input should be a valid integer' };
    if (typeof raw === 'string' && /^\s*[-+]?\d+\s*$/.test(raw)) return check(spec, parseInt(raw, 10));
    if (typeof raw === 'string' && /^\s*[-+]?\d+\.0*\s*$/.test(raw)) return check(spec, parseInt(raw, 10));
    if (typeof raw === 'string' && /^\s*[-+]?\d*\.\d+\s*$/.test(raw)) return { type: 'int_parsing', msg: 'Input should be a valid integer, unable to parse string as an integer' };
    if (typeof raw === 'string') return { type: 'int_parsing', msg: 'Input should be a valid integer, unable to parse string as an integer' };
    return { type: 'int_type', msg: 'Input should be a valid integer' };
  }
  if (t === 'float') {
    if (fromJson && typeof raw === 'number') return check(spec, raw);
    if (typeof raw === 'string' && raw.trim() !== '' && !isNaN(+raw)) return check(spec, +raw);
    if (typeof raw === 'string') return { type: 'float_parsing', msg: 'Input should be a valid number, unable to parse string as a number' };
    return { type: 'float_type', msg: 'Input should be a valid number' };
  }
  if (t === 'bool') {
    if (typeof raw === 'boolean') return [raw];
    if (fromJson && (raw === 0 || raw === 1)) return [!!raw];
    if (typeof raw === 'string') { const v = raw.toLowerCase(); if (TRUE.includes(v)) return [true]; if (FALSE.includes(v)) return [false]; return { type: 'bool_parsing', msg: 'Input should be a valid boolean, unable to interpret input' }; }
    return { type: 'bool_type', msg: 'Input should be a valid boolean' };
  }
  if (t === 'str') { if (typeof raw !== 'string') return { type: 'string_type', msg: 'Input should be a valid string' }; return check(spec, raw); }
  if (t === 'literal') {
    if (spec.values.includes(raw)) return [raw];
    const ex = spec.values.map(v => `'${v}'`); const exp = ex.length > 1 ? ex.slice(0, -1).join(', ') + ' or ' + ex[ex.length - 1] : ex[0];
    return { type: 'literal_error', msg: `Input should be ${exp}`, ctx: { expected: exp } };
  }
  return [raw];
}
function check(spec, v) {
  const n = typeof v === 'number';
  if (n && spec.gt !== undefined && !(v > spec.gt)) return { type: 'greater_than', msg: `Input should be greater than ${spec.gt}`, ctx: { gt: spec.gt } };
  if (n && spec.ge !== undefined && !(v >= spec.ge)) return { type: 'greater_than_equal', msg: `Input should be greater than or equal to ${spec.ge}`, ctx: { ge: spec.ge } };
  if (n && spec.le !== undefined && !(v <= spec.le)) return { type: 'less_than_equal', msg: `Input should be less than or equal to ${spec.le}`, ctx: { le: spec.le } };
  if (!n && spec.min !== undefined && v.length < spec.min) return { type: 'string_too_short', msg: `String should have at least ${spec.min} character${spec.min === 1 ? '' : 's'}`, ctx: { min_length: spec.min } };
  if (!n && spec.max !== undefined && v.length > spec.max) return { type: 'string_too_long', msg: `String should have at most ${spec.max} character${spec.max === 1 ? '' : 's'}`, ctx: { max_length: spec.max } };
  return [v];
}

/* ---------- the pretend app ---------- */
const ENDPOINTS = [
  { id: 'get-item', method: 'GET', path: '/items/{item_id}', code: `@app.get("/items/{item_id}")
async def read_item(
    item_id: int,
    q: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
):
    return {"item_id": item_id, "q": q, "limit": limit}`,
    params: [['item_id', 'path', { type: 'int' }, true], ['q', 'query', { type: 'str' }, false, null], ['limit', 'query', { type: 'int', ge: 1, le: 100 }, false, 10]],
    tries: [['valid', 'GET /items/42?q=chair&limit=5'], ['int_parsing', 'GET /items/abc'], ['bound', 'GET /items/42?limit=500'], ['two errors', 'GET /items/4.5?limit=0'], ['wrong method', 'DELETE /items/42'], ['no route', 'GET /item/42']] },
  { id: 'user-posts', method: 'GET', path: '/users/{username}/posts', code: `@app.get("/users/{username}/posts")
async def list_posts(
    username: Annotated[str, Path(min_length=3, max_length=20)],
    sort: Literal["asc", "desc"] = "desc",
    published: bool = True,
    tag: Annotated[list[str] | None, Query()] = None,
):
    return {"username": username, "sort": sort,
            "published": published, "tag": tag}`,
    params: [['username', 'path', { type: 'str', min: 3, max: 20 }, true], ['sort', 'query', { type: 'literal', values: ['asc', 'desc'] }, false, 'desc'], ['published', 'query', { type: 'bool' }, false, true], ['tag', 'query', { type: 'str', list: true }, false, null]],
    tries: [['valid', 'GET /users/ada/posts?sort=asc&published=no&tag=python&tag=api'], ['too short', 'GET /users/al/posts'], ['literal', 'GET /users/ada/posts?sort=newest'], ['bool', 'GET /users/ada/posts?published=maybe']] },
  { id: 'create-item', method: 'POST', path: '/items', status: 201, code: `class ItemIn(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    price: float = Field(gt=0)
    tags: list[str] = []
    in_stock: bool = True

@app.post("/items", status_code=201)
async def create_item(item: ItemIn, dry_run: bool = False):
    return {"id": 7, **item.model_dump(), "dry_run": dry_run}`,
    params: [['dry_run', 'query', { type: 'bool' }, false, false], ['item', 'body', { type: 'model' }, true]],
    model: [['name', { type: 'str', min: 1, max: 50 }, true], ['price', { type: 'float', gt: 0 }, true], ['tags', { type: 'str', list: true }, false, []], ['in_stock', { type: 'bool' }, false, true]],
    tries: [['valid', 'POST /items', '{"name": "Desk", "price": 199.5, "tags": ["office"]}'], ['coercion', 'POST /items', '{"name": "Lamp", "price": "24.99", "in_stock": "yes"}'], ['missing + bad', 'POST /items', '{"name": "", "price": -3}'], ['no body', 'POST /items', ''], ['broken JSON', 'POST /items', '{"name": "Desk", "price": 10,}'], ['wrong type', 'POST /items', '{"name": 123, "price": 10, "tags": "office"}']] },
  { id: 'update-item', method: 'PUT', path: '/items/{item_id}', code: `class ItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1)
    price: float | None = Field(default=None, gt=0)

@app.put("/items/{item_id}")
async def update_item(
    item_id: Annotated[int, Path(gt=0)],
    item: ItemUpdate,
    x_token: Annotated[str, Header()],
):
    changes = item.model_dump(exclude_unset=True)
    return {"item_id": item_id, "changes": changes}`,
    params: [['item_id', 'path', { type: 'int', gt: 0 }, true], ['x-token', 'header', { type: 'str' }, true], ['item', 'body', { type: 'model' }, true]],
    model: [['name', { type: 'str', min: 1, nullable: true }, false, null], ['price', { type: 'float', gt: 0, nullable: true }, false, null]],
    tries: [['valid', 'PUT /items/3', '{"price": 12.5}', 'X-Token: secret'], ['no header', 'PUT /items/3', '{"price": 12.5}', ''], ['path gt', 'PUT /items/0', '{"name": "Chair"}', 'X-Token: secret'], ['explicit null', 'PUT /items/3', '{"name": null}', 'X-Token: secret']] },
];

function matchRoute(path) {
  for (const ep of ENDPOINTS) {
    const names = [], re = new RegExp('^' + ep.path.replace(/\{(\w+)\}/g, (_, n) => { names.push(n); return '([^/]+)'; }) + '$');
    const m = path.match(re); if (m) return [ep, Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])]))];
  }
  return [null, null];
}

function simulate(line, bodyText, headerText) {
  const m = line.trim().match(/^([A-Za-z]+)\s+(\S+)$/);
  if (!m) return { status: 400, body: { note: 'Write the request as: METHOD /path?query' }, rows: [] };
  const method = m[1].toUpperCase(), [path, qs = ''] = m[2].split('?');
  const q = new URLSearchParams(qs);
  const headers = {}; headerText.split('\n').forEach(h => { const i = h.indexOf(':'); if (i > 0) headers[h.slice(0, i).trim().toLowerCase()] = h.slice(i + 1).trim(); });
  // routing: FastAPI (Starlette) matches path first, then method
  const candidates = ENDPOINTS.filter(ep => matchRoute(path)[0] && new RegExp('^' + ep.path.replace(/\{\w+\}/g, '[^/]+') + '$').test(path));
  if (!candidates.length) return { status: 404, body: { detail: 'Not Found' }, rows: [], why: 'No route pattern matches this path, so Starlette returns 404 before any validation runs.' };
  const ep = candidates.find(e => e.method === method);
  if (!ep) return { status: 405, body: { detail: 'Method Not Allowed' }, rows: [], why: `The path matches, but only ${candidates.map(c => c.method).join(', ')} is registered for it. The response carries an Allow header.`, ep: candidates[0] };
  const [, pathVals] = matchRoute(path);
  const errors = [], rows = [], out = {};
  const push = (loc, e, input) => errors.push({ type: e.type, loc, msg: e.msg, input, ...(e.ctx ? { ctx: e.ctx } : {}) });
  for (const [name, src, spec, required, def] of ep.params) {
    if (src === 'body') continue;
    let raw = src === 'path' ? pathVals[name] : src === 'query' ? (spec.list ? (q.getAll(name).length ? q.getAll(name) : undefined) : q.get(name) ?? undefined) : headers[name];
    if (raw === undefined) {
      if (required) { push([src, name], { type: 'missing', msg: 'Field required' }, null); rows.push([name, src, '—', 'missing', 'bad']); }
      else { out[name] = def; rows.push([name, src, '—', `default → ${JSON.stringify(def)}`, 'muted']); }
      continue;
    }
    if (spec.list) {
      const vals = []; raw.forEach((r, i) => { const res = convert(spec, r, false); if (Array.isArray(res)) vals.push(res[0]); else push([src, name, i], res, r); });
      out[name] = vals; rows.push([name, src, JSON.stringify(raw), JSON.stringify(vals), 'good']); continue;
    }
    const res = convert(spec, raw, false);
    if (Array.isArray(res)) { out[name] = res[0]; rows.push([name, src, JSON.stringify(raw), JSON.stringify(res[0]), 'good']); }
    else { push([src, name], res, raw); rows.push([name, src, JSON.stringify(raw), res.type, 'bad']); }
  }
  const bodyP = ep.params.find(p => p[1] === 'body');
  if (bodyP) {
    if (!bodyText.trim()) { push(['body'], { type: 'missing', msg: 'Field required' }, null); rows.push(['body', 'body', '—', 'missing', 'bad']); }
    else {
      let data, ok = true;
      try { data = JSON.parse(bodyText); } catch (e) {
        ok = false; const pos = +(String(e.message).match(/position (\d+)/) || [])[1] || bodyText.length - 1;
        errors.push({ type: 'json_invalid', loc: ['body', pos], msg: 'JSON decode error', input: {}, ctx: { error: 'Expecting property name enclosed in double quotes' } });
        rows.push(['body', 'body', 'invalid JSON', 'json_invalid', 'bad']);
      }
      if (ok && (typeof data !== 'object' || data === null || Array.isArray(data))) { push(['body'], { type: 'model_attributes_type', msg: 'Input should be a valid dictionary or object to extract fields from' }, data); ok = false; }
      if (ok) {
        const obj = {};
        for (const [f, spec, req, def] of ep.model) {
          if (!(f in data)) { if (req) { push(['body', f], { type: 'missing', msg: 'Field required' }, data); rows.push([`item.${f}`, 'body', '—', 'missing', 'bad']); } else { obj[f] = def; rows.push([`item.${f}`, 'body', '—', `default → ${JSON.stringify(def)}`, 'muted']); } continue; }
          const raw = data[f];
          if (raw === null && spec.nullable) { obj[f] = null; rows.push([`item.${f}`, 'body', 'null', 'None (explicitly set)', 'acc2']); continue; }
          if (spec.list) {
            if (!Array.isArray(raw)) { push(['body', f], { type: 'list_type', msg: 'Input should be a valid list' }, raw); rows.push([`item.${f}`, 'body', JSON.stringify(raw), 'list_type', 'bad']); continue; }
            const vals = []; raw.forEach((r, i) => { const res = convert(spec, r, true); if (Array.isArray(res)) vals.push(res[0]); else push(['body', f, i], res, r); });
            obj[f] = vals; rows.push([`item.${f}`, 'body', JSON.stringify(raw), JSON.stringify(vals), 'good']); continue;
          }
          const res = convert(spec, raw, true);
          if (Array.isArray(res)) { obj[f] = res[0]; const coerced = JSON.stringify(raw) !== JSON.stringify(res[0]); rows.push([`item.${f}`, 'body', JSON.stringify(raw), JSON.stringify(res[0]) + (coerced ? ' (coerced)' : ''), coerced ? 'warn' : 'good']); }
          else { push(['body', f], res, raw); rows.push([`item.${f}`, 'body', JSON.stringify(raw), res.type, 'bad']); }
        }
        out.item = obj; out._set = ep.model.map(x => x[0]).filter(f => f in data);
      }
    }
  }
  if (errors.length) return { status: 422, body: { detail: errors }, rows, ep, why: `${errors.length} validation error${errors.length > 1 ? 's' : ''}. FastAPI validates every parameter and collects all errors before replying, so the client can fix everything at once. Your function never ran.` };
  let body;
  if (ep.id === 'get-item') body = { item_id: out.item_id, q: out.q, limit: out.limit };
  else if (ep.id === 'user-posts') body = { username: out.username, sort: out.sort, published: out.published, tag: out.tag };
  else if (ep.id === 'create-item') body = { id: 7, ...out.item, dry_run: out.dry_run };
  else body = { item_id: out.item_id, changes: Object.fromEntries(out._set.map(f => [f, out.item[f]])) };
  return { status: ep.status || 200, body, rows, ep, why: ep.id === 'update-item' ? 'model_dump(exclude_unset=True) keeps only the fields the client actually sent, which is how PATCH-style partial updates avoid overwriting data with defaults.' : 'Every value was converted to the declared type and passed validation, so FastAPI called your function and serialised its return value to JSON.' };
}

function requestSim(el) {
  let ep = ENDPOINTS[0];
  el.innerHTML = `<div class="tool"><div class="card ctl">
      <label>ENDPOINT</label><select id="ep">${ENDPOINTS.map(e => `<option value="${e.id}">${e.method} ${e.path}</option>`).join('')}</select>
      <div class="codeview" style="display:block;position:static;margin:8px 0"><pre id="src" style="font-size:12px"></pre></div>
      <label>REQUEST LINE</label><input id="line" spellcheck="false" style="background:var(--panel2);color:var(--text);border:1px solid var(--line2);border-radius:7px;padding:8px;font:13px 'IBM Plex Mono'">
      <label>HEADERS (one per line)</label><textarea id="hdr" rows="2" spellcheck="false" style="background:var(--panel2);color:var(--text);border:1px solid var(--line2);border-radius:7px;padding:8px;font:13px 'IBM Plex Mono'"></textarea>
      <label>JSON BODY</label><textarea id="body" rows="4" spellcheck="false" style="background:var(--panel2);color:var(--text);border:1px solid var(--line2);border-radius:7px;padding:8px;font:13px 'IBM Plex Mono'"></textarea>
      <button class="btn primary" id="send" style="margin-top:8px">Send request →</button>
      <label>TRY THESE</label><div id="tries" style="display:flex;flex-wrap:wrap;gap:6px"></div></div>
    <div class="card out"><div class="scores" id="sc"></div><p class="note" id="why"></p>
      <table class="rtable" style="width:100%" id="rows"></table>
      <div class="codeview" style="display:block;position:static"><h4>RESPONSE BODY</h4><pre id="resp"></pre></div></div></div>`;
  const $ = s => el.querySelector(s);
  const load = () => {
    $('#src').textContent = ep.code;
    $('#tries').innerHTML = ep.tries.map((t, i) => `<button class="btn" data-t="${i}">${esc(t[0])}</button>`).join('');
    $('#tries').querySelectorAll('button').forEach(b => b.onclick = () => { const t = ep.tries[+b.dataset.t]; $('#line').value = t[1]; $('#body').value = t[2] || ''; $('#hdr').value = t[3] || ''; send(); });
    const t = ep.tries[0]; $('#line').value = t[1]; $('#body').value = t[2] || ''; $('#hdr').value = t[3] ?? (ep.id === 'update-item' ? 'X-Token: secret' : ''); send();
  };
  const send = () => {
    const r = simulate($('#line').value, $('#body').value, $('#hdr').value);
    const tone = r.status < 300 ? 'good' : r.status === 422 ? 'warn' : 'bad';
    const nerr = r.status === 422 ? r.body.detail.length : 0;
    $('#sc').innerHTML = [['STATUS', r.status, tone], ['HANDLER RAN', r.status < 300 ? 'yes' : 'no', r.status < 300 ? 'good' : 'bad'], ['ERRORS', nerr, nerr ? 'bad' : 'good']].map(([k, v, c]) => `<div class="score"><small>${k}</small><b style="color:var(--${c})">${v}</b></div>`).join('');
    $('#why').textContent = r.why || '';
    $('#rows').innerHTML = r.rows.length ? `<tr><th>Parameter</th><th>Source</th><th>Raw input</th><th>Result</th></tr>` + r.rows.map(([n, s, raw, res, c]) => `<tr><td><code>${esc(n)}</code></td><td>${esc(s)}</td><td><code>${esc(raw)}</code></td><td style="color:var(--${c})">${esc(res)}</td></tr>`).join('') : '';
    $('#resp').textContent = `HTTP/1.1 ${r.status} ${{ 200: 'OK', 201: 'Created', 400: 'Bad Request', 404: 'Not Found', 405: 'Method Not Allowed', 422: 'Unprocessable Entity' }[r.status]}\ncontent-type: application/json${r.status === 405 ? '\nallow: ' + (r.ep ? r.ep.method : '') : ''}\n\n${JSON.stringify(r.body, null, 2)}`;
  };
  $('#ep').onchange = () => { ep = ENDPOINTS.find(e => e.id === $('#ep').value); load(); };
  $('#send').onclick = send;
  $('#line').onkeydown = e => { if (e.key === 'Enter') send(); };
  load();
}

/* ---------- status code chooser ---------- */
const SITUATIONS = [
  ['Created a new resource', 201, 'status_code=201 on the decorator, plus a Location header pointing at the new resource.'],
  ['Deleted, nothing to return', 204, 'status_code=204 and return None (or Response(status_code=204)). A 204 must not have a body.'],
  ['Accepted a long job for later', 202, 'Return 202 with a job id and a URL the client can poll; do the work in a queue worker.'],
  ['Body failed Pydantic validation', 422, 'FastAPI does this for you automatically, with a detail list of every error.'],
  ['Business rule broken (e.g. insufficient stock)', 409, 'raise HTTPException(409, ...). The request was valid but conflicts with current state.'],
  ['No or invalid credentials', 401, 'raise HTTPException(401, headers={"WWW-Authenticate": "Bearer"}).'],
  ['Logged in but not allowed', 403, 'raise HTTPException(403). Use 404 instead if you must hide that the resource exists.'],
  ['Resource does not exist', 404, 'raise HTTPException(404, "Item not found") after a lookup returns None.'],
  ['Too many requests', 429, 'Return 429 with a Retry-After header from your rate limiter.'],
  ['Database is down', 503, 'Return 503 (often from a readiness check or exception handler) so load balancers and clients retry later.'],
  ['Unexpected bug', 500, 'Let it raise: Starlette returns 500 and logs the traceback. Never leak the traceback to the client.'],
];
function statusTool(el) {
  el.innerHTML = `<div class="tool"><div class="card ctl"><label>WHAT HAPPENED?</label><div style="display:flex;flex-direction:column;gap:6px">${SITUATIONS.map((s, i) => `<button class="btn" data-i="${i}" style="justify-content:flex-start;text-align:left">${esc(s[0])}</button>`).join('')}</div></div>
    <div class="card out"><div class="scores" id="sc"></div><p id="ex" style="font-size:14px;line-height:1.65"></p><div class="codeview" style="display:block;position:static"><h4>FASTAPI</h4><pre id="code"></pre></div></div></div>`;
  const pick = i => {
    const [sit, code, how] = SITUATIONS[i];
    el.querySelectorAll('[data-i]').forEach(b => b.classList.toggle('on', +b.dataset.i === i));
    const fam = code < 300 ? ['2xx success', 'good'] : code < 500 ? ['4xx client error', 'warn'] : ['5xx server error', 'bad'];
    el.querySelector('#sc').innerHTML = [['STATUS', code, fam[1]], ['FAMILY', fam[0], fam[1]], ['RETRY?', [429, 503].includes(code) ? 'later' : code >= 500 ? 'maybe' : 'no', 'acc2']].map(([k, v, c]) => `<div class="score"><small>${k}</small><b style="color:var(--${c});font-size:20px">${v}</b></div>`).join('');
    el.querySelector('#ex').textContent = `${sit}: ${how}`;
    el.querySelector('#code').textContent = {
      201: '@router.post("/items", status_code=status.HTTP_201_CREATED)\nasync def create(item: ItemIn, response: Response, db: DB) -> ItemOut:\n    row = await repo.create(db, item)\n    response.headers["Location"] = f"/items/{row.id}"\n    return row',
      204: '@router.delete("/items/{item_id}", status_code=204)\nasync def delete(item_id: int, db: DB) -> None:\n    await repo.delete(db, item_id)',
      202: '@router.post("/reports", status_code=202)\nasync def start_report(spec: ReportSpec) -> dict:\n    job_id = await queue.enqueue("build_report", spec.model_dump())\n    return {"job_id": job_id, "status_url": f"/jobs/{job_id}"}',
      422: '# Automatic: declare types and constraints, FastAPI returns 422\nclass ItemIn(BaseModel):\n    price: float = Field(gt=0)',
      409: 'if product.stock < qty:\n    raise HTTPException(status.HTTP_409_CONFLICT, detail="Insufficient stock")',
      401: 'raise HTTPException(\n    status_code=401,\n    detail="Could not validate credentials",\n    headers={"WWW-Authenticate": "Bearer"},\n)',
      403: 'if order.owner_id != user.id and not user.is_admin:\n    raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your order")',
      404: 'item = await db.get(Item, item_id)\nif item is None:\n    raise HTTPException(status_code=404, detail="Item not found")',
      429: 'raise HTTPException(429, "Rate limit exceeded", headers={"Retry-After": "30"})',
      503: '@app.exception_handler(OperationalError)\nasync def db_down(request, exc):\n    return JSONResponse({"detail": "Service unavailable"}, status_code=503,\n                        headers={"Retry-After": "5"})',
      500: '# Do nothing special: unhandled exceptions become 500.\n# Log them with a request id and alert on the rate.',
    }[code];
  };
  el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => pick(+b.dataset.i));
  pick(0);
}
