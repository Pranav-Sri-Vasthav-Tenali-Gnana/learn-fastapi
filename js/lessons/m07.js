// Module 07 · API Security (detailed)
export default {
'cors-csrf': {
  min: 15,
  learn: ['Explain the same-origin policy and what CORS relaxes', 'Read preflight requests and CORS response headers', 'Understand why cookies make CSRF possible and bearer headers do not', 'Set cookie attributes: HttpOnly, Secure, SameSite, Path', 'Protect cookie-authenticated endpoints with SameSite and CSRF tokens', 'Avoid common CORS misconfigurations'],
  met: ['Origins allowed', 'Cross-site writes possible', 'Cookie flags', 'XSS token theft'],
  nodes: {
    app: { k: 'user', x: 100, y: 90, n: 1, l: 'app.example.com', sub: 'your SPA' },
    evil: { k: 'user', x: 100, y: 300, n: 1, l: 'evil.example', sub: 'attacker page' },
    browser: { x: 400, y: 190, l: 'Browser', i: 'globe', sub: 'enforces SOP + CORS', w: 200 },
    api: { x: 720, y: 190, l: 'api.example.com', i: 'server', sub: 'FastAPI', w: 200 },
    cookie: { k: 'doc', x: 720, y: 350, l: 'session cookie', i: 'lock', sub: 'sent automatically', w: 200 },
    note: { k: 'text', x: 420, y: 440, w: 640, l: 'HEADERS', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Two origins', h: 'Frontend and API on different origins',
      p: ['Mei’s React app is served from `https://app.example.com`; the API is `https://api.example.com`. An **origin** is scheme + host + port, so these are two origins. Browsers apply the **same-origin policy**: a script from one origin may *send* many requests to another, but may not *read* the response unless the other origin allows it.', 'That policy protects users: a random site you visit cannot read your webmail through your logged-in browser. CORS is the mechanism by which the API opts in to letting specific origins read responses.'],
      c: ['key', 'Same-origin policy blocks reading cross-origin responses. CORS lets a server allow specific origins.'],
      show: ['app', 'browser', 'api', 'note'], o: { note: { t: 'https://app.example.com ≠ https://api.example.com (different host) → cross-origin' } }, f: [['app', 'browser', 'acc2', 'fetch()'], ['browser', 'api', 'acc2', 'request']], m: ['0', '?', '?', '?'] },
    { tag: 'CONCEPT', n: 'Preflight', h: 'Simple requests and preflights',
      p: ['For “non-simple” requests (methods like PATCH/DELETE, JSON content type, custom headers like `Authorization`), the browser first sends `OPTIONS` with `Origin`, `Access-Control-Request-Method` and `Access-Control-Request-Headers`. The API must answer with matching `Access-Control-Allow-Origin`, `-Allow-Methods`, `-Allow-Headers`; otherwise the real request is never sent.', '“Simple” requests (GET/POST with form content types, no custom headers) skip the preflight: they are **sent** immediately, and CORS only decides whether the script may **read** the response. That detail is exactly why CORS is not a defence against CSRF.'],
      c: ['warn', 'CORS controls who can *read* responses. Simple cross-site requests are still *sent* and can change state.'],
      o: { note: { t: 'OPTIONS /orders  Origin: https://app.example.com  Access-Control-Request-Headers: authorization, content-type' } }, f: [['browser', 'api', 'acc2', 'OPTIONS preflight']] },
    { tag: 'SOLUTION', n: 'Allow-list', h: 'A tight CORS configuration',
      p: ['`CORSMiddleware(allow_origins=settings.cors_origins, allow_methods=[...], allow_headers=["Authorization", "Content-Type"], allow_credentials=True)`. Origins are exact strings per environment: production lists `https://app.example.com`, staging its own. Do not reflect the `Origin` header back blindly, do not allow `null`, and avoid broad regexes like `.*example.com` (which also matches `evil-example.com`).', 'With `allow_credentials=True`, browsers forbid `*` for origins, which is a hint: credentialed cross-origin access must be explicit.'],
      c: ['tip', 'Keep CORS origins in settings and test them: a wrong regex is a common real-world vulnerability.'],
      o: { api: { s: 'good', sub: 'allows app.example.com only' }, note: { t: 'Access-Control-Allow-Origin: https://app.example.com · Access-Control-Allow-Credentials: true · Vary: Origin' } }, f: [['app', 'browser', 'acc2', ''], ['browser', 'api', 'good', 'allowed']], m: ['+1', '?', '?', '?'] },
    { tag: 'PROBLEM', n: 'CSRF', h: 'Cookies are sent by the browser, not by your code',
      p: ['To avoid storing tokens in JavaScript, Mei moves authentication to a session **cookie**. Now `evil.example` includes `<form action="https://api.example.com/account/email" method="POST">` with a hidden new email and auto-submits it. The browser attaches the API’s cookie automatically, because cookies follow the *destination*, not the page that triggered the request. The email changes. The attacker never reads a response, and does not need to.', 'This is **Cross-Site Request Forgery (CSRF)**. It only works when credentials are sent automatically: cookies (and HTTP Basic). Bearer tokens in an `Authorization` header set by your JS are not attached by the browser on its own, so header-token APIs are not vulnerable in the same way.'],
      c: ['warn', 'Cookie auth + state-changing endpoints = CSRF risk. Bearer headers set by JS are immune to classic CSRF.'],
      add: ['evil', 'cookie'], o: { evil: { s: 'bad' }, cookie: { s: 'bad', sub: 'attached automatically' }, api: { s: 'bad', sub: 'email changed' }, note: { t: '<form action="https://api.example.com/account/email" method="POST"><input name="email" value="attacker@evil.example">' } }, f: [['evil', 'browser', 'bad', 'auto-submit form'], ['browser', 'api', 'bad', 'POST + cookie'], ['cookie', 'api', 'bad', '']], m: ['1', '!yes', '!none', 'no'] },
    { tag: 'SOLUTION', n: 'Cookie flags', h: 'Cookie attributes that matter',
      p: ['Set the session cookie with `response.set_cookie("session", value, httponly=True, secure=True, samesite="lax", path="/", max_age=...)`. **HttpOnly**: JavaScript cannot read it, so XSS cannot steal it. **Secure**: only sent over HTTPS. **SameSite=Lax**: not sent on cross-site POST/PUT/DELETE requests (it is sent on top-level GET navigations); **Strict**: never sent cross-site.', 'SameSite=Lax alone stops the auto-submitted form above in modern browsers. Note that “site” means registrable domain: `app.example.com` and `api.example.com` are the same *site* (cross-origin, but same-site), so SameSite does not block your own frontend.'],
      c: ['key', 'Session cookies: HttpOnly; Secure; SameSite=Lax (or Strict). Never skip these.'],
      o: { cookie: { s: 'good', sub: 'HttpOnly; Secure; SameSite=Lax' }, api: { s: 'good', sub: 'no cookie on cross-site POST' }, evil: { s: 'hot' }, note: { t: 'Set-Cookie: session=…; HttpOnly; Secure; SameSite=Lax; Path=/' } }, f: [['evil', 'browser', 'bad', 'form'], ['browser', 'api', 'good', 'POST without cookie → 401']], d: ['+ Cross-site POST arrives without the cookie', '+ XSS cannot read the cookie'], m: ['1', '+mostly no', '+set', '+no'] },
    { tag: 'SOLUTION', n: 'CSRF token', h: 'Defence in depth: CSRF tokens and checks',
      p: ['Add a second layer for state-changing requests: the **double-submit** pattern sets a random `csrf_token` cookie (readable by JS, not HttpOnly) and requires the same value in an `X-CSRF-Token` header. A cross-site page cannot read your cookie, so it cannot set the header. Check it in a dependency on all non-GET routes.', 'Also verify the `Origin` (or `Referer`) header on unsafe methods against your allow-list, and never perform state changes on GET. These checks together cover older browsers and same-site subdomain attacks that SameSite cannot.'],
      c: ['tip', 'Unsafe methods only: SameSite cookie + CSRF header token + Origin check. GET must never change state.'],
      o: { api: { sub: 'checks X-CSRF-Token + Origin' }, evil: { s: 'bad', sub: 'cannot read token' }, note: { t: 'POST /account/email  Cookie: session=…; csrf_token=ab12  X-CSRF-Token: ab12  Origin: https://app.example.com' } } },
    { tag: 'TRADE-OFF', n: 'Cookies vs headers', h: 'Trade-off: cookie sessions or bearer headers?',
      p: ['**Bearer tokens in headers**: no CSRF, simple for mobile and third-party clients, but in a browser the token must live somewhere JavaScript can reach, so XSS can steal it. **HttpOnly cookies**: invisible to XSS, need CSRF protection and careful CORS with credentials. A **backend-for-frontend** (BFF) keeps tokens on a server next to the SPA and uses a same-site cookie, combining both strengths at the cost of another component.', 'Whichever you pick, XSS remains the bigger danger: an attacker running script in your page can act as the user regardless. Content Security Policy and output encoding matter as much as token storage.'],
      c: ['key', 'Headers avoid CSRF; HttpOnly cookies resist token theft. Prevent XSS either way.'],
      o: { note: { t: 'mobile/3rd-party → bearer header · browser first-party → HttpOnly cookie + CSRF, or BFF' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: CORS, cookies and CSRF',
      table: [['Concept', 'Rule'], ['Origin', 'scheme + host + port'], ['CORS', 'Server allows specific origins to read responses'], ['Preflight', 'OPTIONS for non-simple requests'], ['Origins', 'Exact list from settings; no reflection'], ['CSRF', 'Only with automatically sent credentials (cookies)'], ['Cookie flags', 'HttpOnly, Secure, SameSite=Lax/Strict'], ['Extra CSRF defence', 'Double-submit token + Origin check'], ['GET', 'Never changes state']],
      c: ['tip', 'Next: rate limiting.'],
      o: { note: { t: 'CORS decides who reads; cookies + CSRF defences decide who can write.' } }, m: ['1', 'no', 'set', 'no'] },
  ],
  code: { title: 'PYTHON', src: `import secrets
from typing import Annotated

from fastapi import Cookie, Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware

ALLOWED_ORIGINS = ["https://app.example.com", "http://localhost:5173"]   # from settings
SESSIONS: dict[str, int] = {}

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS, allow_credentials=True,
                   allow_methods=["GET", "POST", "PATCH", "DELETE"],
                   allow_headers=["Content-Type", "X-CSRF-Token"])

@app.post("/auth/session")
def login(response: Response) -> dict:            # credential checks omitted
    sid = secrets.token_urlsafe(32)
    SESSIONS[sid] = 42
    response.set_cookie("session", sid, httponly=True, secure=True, samesite="lax", max_age=8 * 3600)
    response.set_cookie("csrf_token", secrets.token_urlsafe(16), httponly=False,   # JS reads it
                        secure=True, samesite="lax", max_age=8 * 3600)
    return {"ok": True}

def current_user(session: Annotated[str | None, Cookie()] = None) -> int:
    if not session or session not in SESSIONS:
        raise HTTPException(401, "Not logged in")
    return SESSIONS[session]

def csrf_protect(request: Request,
                 csrf_cookie: Annotated[str | None, Cookie(alias="csrf_token")] = None,
                 x_csrf_token: Annotated[str | None, Header()] = None) -> None:
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return
    origin = request.headers.get("origin")
    if origin is not None and origin not in ALLOWED_ORIGINS:
        raise HTTPException(403, "Bad origin")
    if not csrf_cookie or not x_csrf_token or not secrets.compare_digest(csrf_cookie, x_csrf_token):
        raise HTTPException(403, "CSRF check failed")

@app.post("/account/email", dependencies=[Depends(csrf_protect)])
def change_email(email: str, user_id: Annotated[int, Depends(current_user)]) -> dict:
    return {"user": user_id, "email": email}

# Frontend:
# fetch("https://api.example.com/account/email?email=new@x.com", {
#   method: "POST", credentials: "include",
#   headers: {"X-CSRF-Token": getCookie("csrf_token")} })` },
  quiz: [
    ['What does CORS control?', ['Whether requests are sent', 'Whether a script from another origin may read the response', 'Whether cookies are encrypted'], 1, 'Simple requests are sent regardless; CORS governs reading.'],
    ['Which API is classically vulnerable to CSRF?', ['One using Authorization: Bearer headers set by JS', 'One authenticating with cookies the browser attaches automatically', 'One using API keys from a server'], 1, 'CSRF abuses automatically attached credentials.'],
    ['What does SameSite=Lax do?', ['Encrypts the cookie', 'Stops the cookie being sent on cross-site POST and other unsafe requests', 'Hides the cookie from JavaScript'], 1, 'HttpOnly hides it from JS; SameSite controls cross-site sending.'],
  ],
},

'rate-limiting': {
  min: 15,
  learn: ['Explain why APIs need rate limits', 'Compare fixed window, sliding window and token bucket algorithms', 'Implement a Redis-backed token bucket shared by all workers', 'Choose limit keys: IP, user, API key, route', 'Return 429 with Retry-After and rate limit headers', 'Layer limits at the edge and in the app'],
  met: ['Login guesses / min', 'Abusive client impact', 'Limit shared by workers', '429 informative'],
  nodes: {
    bot: { k: 'user', x: 100, y: 90, n: 3, l: 'Credential stuffer', sub: '3,000 req/min' },
    users: { k: 'user', x: 100, y: 290, n: 3, l: 'Normal users', sub: '20 req/min' },
    edge: { x: 380, y: 190, l: 'Edge / proxy', i: 'shield', sub: 'coarse IP limits', w: 190 },
    app: { x: 660, y: 190, l: 'FastAPI', i: 'bolt', sub: '4 workers × 3 pods', w: 200 },
    redis: { k: 'db', x: 660, y: 360, l: 'Redis', i: 'db', sub: 'token buckets', w: 170 },
    db: { k: 'db', x: 900, y: 190, l: 'Postgres', i: 'db', sub: 'login queries', w: 160, v: 95 },
    note: { k: 'text', x: 380, y: 440, w: 620, l: 'RESPONSE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'No limits', h: 'One client can take everything',
      p: ['Ravi’s API has no limits. A credential-stuffing bot tries 3,000 email/password pairs per minute against `/auth/token`. Each attempt runs Argon2 (80 ms of CPU) and a database query. Login latency for real users climbs to 6 s, CPU sits at 100%, and the database is at 95%. Separately, a partner’s buggy retry loop hammers `/orders` 200 times per second.', 'Rate limiting protects availability (fair share for everyone), security (slows guessing and scraping) and cost.'],
      c: ['key', 'Every public API needs limits. Without them, one client’s bug or attack becomes everyone’s outage.'],
      show: ['bot', 'users', 'app', 'db', 'note'], o: { app: { s: 'bad', sub: 'CPU 100%' }, db: { s: 'bad' }, users: { s: 'bad', sub: 'login 6 s' }, note: { t: 'POST /auth/token × 3,000/min · Argon2 × 3,000/min · p50 login 6 s' } }, f: [['bot', 'app', 'bad', '3,000/min'], ['users', 'app', 'acc2', ''], ['app', 'db', 'bad', '']], m: ['!3,000', '!everyone', '–', '–'] },
    { tag: 'CONCEPT', n: 'Algorithms', h: 'Fixed window, sliding window, token bucket',
      p: ['**Fixed window**: count requests per key per minute (`INCR key:12:05`, expire after 60 s). Simple, but a client can send 100 at 12:05:59 and 100 at 12:06:00, a burst of 200. **Sliding window** smooths that by weighting the previous window or keeping timestamps. **Token bucket**: each key has a bucket of capacity *C* refilled at rate *R* per second; each request takes one token; empty bucket means 429.', 'Token buckets allow short bursts up to *C* (pleasant for real users loading a page) while enforcing an average rate *R*, which is why most API gateways use them.'],
      c: ['tip', 'Token bucket: capacity = allowed burst, refill rate = sustained rate.'],
      o: { note: { t: 'bucket(capacity=10, refill=1/s): burst of 10 ok, then ~1 req/s sustained' } } },
    { tag: 'PROBLEM', n: 'Per-process', h: 'In-memory limits do not add up',
      p: ['Ravi adds an in-memory dict limiter: 10 requests per minute per IP. But there are 4 Uvicorn workers in each of 3 pods: 12 separate dicts. Depending on which worker receives each request, a client really gets up to 120 per minute, and restarts reset everything.', 'Limits must be enforced against shared state that all workers see, typically Redis, with atomic operations.'],
      c: ['warn', 'A Python dict limiter is per process. With N workers, your limit is effectively N times higher.'],
      add: ['edge', 'redis'], o: { app: { s: 'hot', sub: '12 separate counters' }, redis: { s: '' }, note: { t: '10/min per worker × 12 workers = up to 120/min per client' } }, m: ['!~1,200', '!everyone', '!no', '–'] },
    { tag: 'SOLUTION', n: 'Redis bucket', h: 'A shared token bucket in Redis',
      p: ['Store each bucket as a Redis hash `{tokens, ts}` and update it with a small **Lua script** executed atomically by Redis: compute refill since `ts`, cap at capacity, take a token if available, save, set an expiry. Every worker calls the same script, so the limit is global and race-free. A FastAPI dependency `RateLimit("login", capacity=5, per_seconds=60, key=client_ip)` raises 429 when empty.', 'One Redis round trip (~0.3 ms) per limited request is a small price. Libraries like `limits`/`slowapi` and `fastapi-limiter` package the same idea.'],
      c: ['key', 'Atomic update in Redis (Lua or a library) = one consistent limit across all workers and pods.'],
      o: { redis: { s: 'good', sub: 'bucket per key, atomic Lua' }, app: { s: 'good', sub: 'RateLimit dependency' }, bot: { s: 'hot', sub: '5/min then 429' }, db: { s: 'good', v: 20 }, users: { s: 'good', sub: 'login 120 ms' }, note: { t: '429 Too Many Requests · Retry-After: 48' } }, f: [['bot', 'app', 'bad', '429'], ['users', 'app', 'good', ''], ['app', 'redis', 'good', 'take token'], ['app', 'db', 'good', '']], d: ['+ One limit for all workers', '+ Bot slowed to 5 attempts/min'], m: ['+5', '+contained', '+yes', '–'] },
    { tag: 'CONCEPT', n: 'Keys', h: 'What to limit by',
      p: ['The **key** decides who shares a bucket. Unauthenticated endpoints: client IP (take it from `X-Forwarded-For` only as set by your own trusted proxy, otherwise attackers spoof it). Authenticated endpoints: user id or API key, so many users behind one office NAT do not block each other. Login: both per IP **and** per target account, so a botnet rotating IPs still cannot hammer one account.', 'Combine the route into the key for different budgets: cheap reads 600/min, expensive exports 10/hour, login 5/min.'],
      c: ['warn', 'Never trust a client-sent X-Forwarded-For. Use the address your own proxy reports (Uvicorn `--forwarded-allow-ips`).'],
      o: { note: { t: 'login: ip + account · API: api_key · user routes: user_id · export: user_id + route (10/h)' } } },
    { tag: 'SOLUTION', n: 'Good 429s', h: 'Tell clients what happened',
      p: ['Return **429 Too Many Requests** with `Retry-After` (seconds until a token is available) and informative headers on every response: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` (the IETF draft names) or the older `X-RateLimit-*`. Well-behaved clients back off precisely instead of retrying in a tight loop.', 'Document limits in your API docs and give important partners higher limits per API key instead of letting them discover limits by failing.'],
      c: ['tip', 'Retry-After turns blind retry storms into orderly back-off.'],
      o: { note: { t: 'HTTP/1.1 429 · Retry-After: 12 · RateLimit-Limit: 600 · RateLimit-Remaining: 0 · RateLimit-Reset: 12' } }, m: ['5', 'contained', 'yes', '+yes'] },
    { tag: 'SOLUTION', n: 'Layers', h: 'Limits at the edge and in the app',
      p: ['Put coarse, cheap limits at the **edge** (CDN, WAF, nginx `limit_req`, API gateway): per-IP caps that absorb floods before they reach Python. Put **business-aware** limits in the app: per user, per API key, per plan, per expensive operation, where you know who the caller is.', 'Also bound concurrency, not just rate: a semaphore around an expensive report generator, so ten slow requests cannot occupy every worker even if they are within rate.'],
      c: ['key', 'Edge limits protect the infrastructure; app limits enforce fairness and business rules.'],
      add: [], o: { edge: { s: 'good', sub: '1,000/min per IP' }, note: { t: 'edge: per-IP flood control · app: per-user/key/route buckets · concurrency caps for heavy work' } }, f: [['bot', 'edge', 'bad', 'flood absorbed'], ['users', 'edge', 'acc2', ''], ['edge', 'app', 'good', ''], ['app', 'redis', 'good', '']] },
    { tag: 'TRADE-OFF', n: 'Failure mode', h: 'Trade-off: what if Redis is down?',
      p: ['If the limiter cannot reach Redis, you must choose: **fail open** (allow requests, keep the API available, lose protection briefly) or **fail closed** (reject, protect the backend, cause an outage). Most APIs fail open for general traffic and fail closed for sensitive endpoints like login or password reset.', 'Use short timeouts on the Redis call (a few ms) so a slow Redis does not slow every request, and alert on limiter errors.'],
      c: ['tip', 'Decide fail-open vs fail-closed per route, explicitly, and alert when it happens.'],
      o: { redis: { s: 'hot', sub: 'timeout 5 ms' }, note: { t: 'Redis down → general API: fail open + alert · /auth/*: fail closed' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: rate limiting',
      table: [['Concept', 'Rule'], ['Why', 'Availability, security, cost'], ['Token bucket', 'Capacity = burst, refill = rate'], ['Shared state', 'Redis + atomic script, not a dict'], ['Keys', 'IP (trusted proxy), user, API key, route'], ['Login', 'Per IP and per account'], ['Response', '429 + Retry-After + RateLimit headers'], ['Layers', 'Edge flood control + app business limits'], ['Limiter down', 'Choose fail open / closed per route']],
      c: ['tip', 'Next: injection, mass assignment and upload attacks.'],
      o: { note: { t: 'Fair share for everyone, enforced in one shared place.' } }, m: ['5', 'contained', 'yes', 'yes'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" redis
import time
from typing import Annotated

import redis.asyncio as redis
from fastapi import Depends, FastAPI, HTTPException, Request, Response

r = redis.Redis(host="localhost", port=6379, socket_timeout=0.05)

# Atomic token bucket: KEYS[1]=bucket, ARGV = capacity, refill_per_sec, now
TOKEN_BUCKET = r.register_script("""
local cap = tonumber(ARGV[1]); local rate = tonumber(ARGV[2]); local now = tonumber(ARGV[3])
local b = redis.call("HMGET", KEYS[1], "tokens", "ts")
local tokens = tonumber(b[1]) or cap; local ts = tonumber(b[2]) or now
tokens = math.min(cap, tokens + (now - ts) * rate)
local allowed = 0
if tokens >= 1 then tokens = tokens - 1; allowed = 1 end
redis.call("HSET", KEYS[1], "tokens", tokens, "ts", now)
redis.call("EXPIRE", KEYS[1], math.ceil(cap / rate) + 1)
return {allowed, tostring(tokens)}
""")

def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"   # behind a proxy: uvicorn --proxy-headers --forwarded-allow-ips=<proxy>

class RateLimit:
    def __init__(self, name: str, capacity: int, per_seconds: float, fail_open: bool = True):
        self.name, self.cap, self.rate, self.fail_open = name, capacity, capacity / per_seconds, fail_open

    async def __call__(self, request: Request, response: Response) -> None:
        key = f"rl:{self.name}:{client_ip(request)}"
        try:
            allowed, tokens = await TOKEN_BUCKET(keys=[key], args=[self.cap, self.rate, time.time()])
        except redis.RedisError:
            if self.fail_open:
                return                               # log + alert in real code
            raise HTTPException(503, "Rate limiter unavailable")
        remaining = int(float(tokens))
        response.headers["RateLimit-Limit"] = str(self.cap)
        response.headers["RateLimit-Remaining"] = str(remaining)
        if not int(allowed):
            retry = max(1, int((1 - float(tokens)) / self.rate))
            raise HTTPException(429, "Too many requests",
                                headers={"Retry-After": str(retry), "RateLimit-Limit": str(self.cap),
                                         "RateLimit-Remaining": "0"})

login_limit = RateLimit("login", capacity=5, per_seconds=60, fail_open=False)
read_limit = RateLimit("read", capacity=60, per_seconds=60)

app = FastAPI()

@app.post("/auth/token", dependencies=[Depends(login_limit)])
async def login() -> dict:
    return {"access_token": "…"}

@app.get("/orders", dependencies=[Depends(read_limit)])
async def orders() -> list[int]:
    return [1, 2, 3]

# for i in $(seq 7); do curl -s -o /dev/null -w "%{http_code} " -X POST localhost:8000/auth/token; done
# → 200 200 200 200 200 429 429` },
  quiz: [
    ['Why does an in-memory dict limiter fail with 4 workers × 3 pods?', ['Dicts are slow', 'Each process has its own counter, so the effective limit is ~12× higher', 'Redis is required by FastAPI'], 1, 'Limits need shared state.'],
    ['What do capacity and refill rate mean in a token bucket?', ['Both are the same', 'Capacity is the allowed burst; refill rate is the sustained rate', 'Capacity is per day'], 1, 'Bursts up to capacity, average at the refill rate.'],
    ['Good way to limit login attempts?', ['Per IP only', 'Per IP and per target account', 'No limit, hashing is slow enough'], 1, 'Botnets rotate IPs; per-account limits still apply.'],
  ],
},

'input-security': {
  min: 16,
  learn: ['Recognise SQL injection and why bound parameters prevent it', 'Prevent mass assignment with dedicated input models', 'Stop path traversal in file-serving endpoints', 'Validate uploads by size and content, not by filename', 'Defend against SSRF when fetching user-supplied URLs', 'Treat every external input as hostile, including LLM output'],
  met: ['Injection points', 'Fields clients can set', 'Files readable', 'Internal URLs reachable'],
  nodes: {
    att: { k: 'user', x: 100, y: 200, n: 1, l: 'Attacker', sub: 'crafts input' },
    sql: { x: 400, y: 70, l: 'search', i: 'search', sub: 'q=…', w: 180 },
    mass: { x: 400, y: 170, l: 'PATCH /me', i: 'user', sub: 'body', w: 180 },
    path: { x: 400, y: 270, l: 'GET /files/{name}', i: 'folder', sub: 'name', w: 200 },
    ssrf: { x: 400, y: 370, l: 'POST /webhooks/test', i: 'globe', sub: 'url', w: 220 },
    db: { k: 'db', x: 740, y: 120, l: 'Database', i: 'db', sub: 'users, orders', w: 180 },
    fs: { x: 740, y: 270, l: 'Filesystem', i: 'folder', sub: '/srv/app/.env', w: 180 },
    meta: { x: 740, y: 400, l: '169.254.169.254', i: 'server', sub: 'cloud metadata', w: 200 },
    note: { k: 'text', x: 580, y: 480, w: 700, l: 'PAYLOAD', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Attack surface', h: 'Every input is an attack surface',
      p: ['An API is a program that accepts text from strangers. Pydantic guarantees *types* and *shapes*: an int is an int, a string has at most 200 characters. It does not know what the string will be used for. A perfectly valid string can still be SQL, a path with `../`, or a URL pointing at your cloud’s internal metadata service.', 'This lesson walks through four classic attacks against a FastAPI service, each with a typed, validated input that is still dangerous, and the fix for each.'],
      c: ['key', 'Validation checks shape. Security also depends on how each value is *used*.'],
      show: ['att', 'sql', 'mass', 'path', 'ssrf', 'note'], o: { note: { t: 'q: str · body: dict · name: str · url: str  ← all “valid”, all dangerous if misused' } }, f: [['att', 'sql', 'bad', ''], ['att', 'mass', 'bad', ''], ['att', 'path', 'bad', ''], ['att', 'ssrf', 'bad', '']], m: ['!4', '!all', '!any', '!all'] },
    { tag: 'PROBLEM', n: 'SQL injection', h: 'SQL injection through string building',
      p: ['A reporting endpoint builds SQL with an f-string: `text(f"SELECT * FROM orders WHERE customer LIKE ’%{q}%’")`. The attacker sends `q = x’ UNION SELECT email, password_hash, null FROM users --`. The query now returns every user’s email and hash.', 'Any place where input is concatenated into a query language is vulnerable: SQL, raw Mongo filters built from dicts, LDAP, shell commands (`subprocess` with `shell=True`).'],
      c: ['warn', 'Never build SQL (or shell commands) by string formatting with input.'],
      add: ['db'], o: { sql: { s: 'bad', sub: 'f-string SQL' }, db: { s: 'bad', sub: 'users dumped' }, note: { t: 'q = x’ UNION SELECT email, password_hash, null FROM users --' } }, f: [['att', 'sql', 'bad', 'payload'], ['sql', 'db', 'bad', 'UNION SELECT']] },
    { tag: 'SOLUTION', n: 'Bound params', h: 'Bound parameters, always',
      p: ['With bound parameters the value is sent separately from the SQL text, so it can never change the query’s structure: `select(Order).where(Order.customer.ilike(f"%{q}%"))` (the f-string builds a *value*, which SQLAlchemy binds), or `text("SELECT ... WHERE customer ILIKE :pat").bindparams(pat=f"%{q}%")`. The database treats the whole payload as a literal string to match.', 'For identifiers that cannot be bound (sort column, table name), map from an allow-list: `SORTS = {"date": Order.created_at, ...}`. For shell commands, pass a list of arguments without `shell=True`.'],
      c: ['key', 'Values → bound parameters. Identifiers → allow-list mapping. Never concatenate.'],
      o: { sql: { s: 'good', sub: 'bound parameter' }, db: { s: 'good' }, note: { t: 'SELECT … WHERE customer ILIKE %(pat)s   pat = "%x’ UNION SELECT…%"  → 0 rows' } }, f: [['sql', 'db', 'good', 'value bound']], d: ['+ Input cannot change SQL structure'], m: ['+3', 'all', 'any', 'all'] },
    { tag: 'SOLUTION', n: 'Mass assignment', h: 'Mass assignment: only accept writable fields',
      p: ['`PATCH /me` did `for k, v in body.items(): setattr(user, k, v)` with `body: dict`. The attacker sends `{"name": "Eve", "is_admin": true, "credit": 10000}` and becomes an admin with credit. Even with a model, reusing the ORM-shaped `UserOut` as input would allow it.', 'Fix: a dedicated `UserSelfUpdate` model containing only fields a user may change (`name`, `avatar_url`), with `extra="forbid"`, applied with `model_dump(exclude_unset=True)`. Admin-only fields live in a separate `AdminUserUpdate` used only on admin routes.'],
      c: ['key', 'Input models are allow-lists of writable fields, per role. Never `setattr` from a raw dict.'],
      o: { mass: { s: 'good', sub: 'UserSelfUpdate, extra=forbid' }, note: { t: '{"name": "Eve", "is_admin": true} → 422 extra_forbidden on is_admin' } }, m: ['3', '+name, avatar only', 'any', 'all'] },
    { tag: 'PROBLEM', n: 'Path traversal', h: 'Path traversal in file downloads',
      p: ['`GET /files/{name}` returns `FileResponse(f"/srv/app/uploads/{name}")`. A request for `..%2F.env` (URL-encoded `../.env`) resolves to `/srv/app/.env` and downloads the production secrets. Absolute paths and symlinks inside the upload directory can do the same.', 'File paths built from input must be resolved and checked, or better, not built from input at all.'],
      c: ['warn', 'User input in a file path = potential access to any file the process can read.'],
      add: ['fs'], o: { path: { s: 'bad', sub: '../.env' }, fs: { s: 'bad', sub: 'secrets downloaded' }, note: { t: 'GET /files/..%2F.env → /srv/app/uploads/../.env → DATABASE_URL=…, JWT_SECRET=…' } }, f: [['path', 'fs', 'bad', 'read ../.env']] },
    { tag: 'SOLUTION', n: 'Safe files', h: 'Store by id, resolve and check',
      p: ['Best: never use client names as paths. Store uploads under a server-generated name (`uuid4().hex`) and keep the original filename in the database as metadata. Downloads go through `/files/{file_id}` with an ownership check. If you must use names, resolve and verify: `p = (BASE / name).resolve(); if not p.is_relative_to(BASE): 404`.', 'For uploads: enforce a size limit while streaming, detect type from content (magic bytes) rather than the extension or `Content-Type`, store outside the web root or in object storage, and serve with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.'],
      c: ['tip', 'Server-generated storage names + metadata in the DB eliminate traversal by design.'],
      o: { path: { s: 'good', sub: '/files/{file_id} + owner check' }, fs: { s: 'good', sub: 'uuid names only' }, note: { t: 'p = (BASE / name).resolve(); if not p.is_relative_to(BASE): raise HTTPException(404)' } }, f: [['path', 'fs', 'good', 'uuid lookup']], m: ['3', 'name, avatar only', '+uploads only', 'all'] },
    { tag: 'PROBLEM', n: 'SSRF', h: 'SSRF: making your server fetch for the attacker',
      p: ['A “test your webhook” feature fetches any URL the user supplies. The attacker submits `http://169.254.169.254/latest/meta-data/iam/security-credentials/` and the API returns the cloud instance’s temporary credentials. Or `http://localhost:6379/` to poke Redis, or `http://admin.internal/`. This is **Server-Side Request Forgery**.', 'Your server sits inside a trusted network; fetching arbitrary URLs lends that position to anyone.'],
      c: ['warn', 'Fetching user-supplied URLs from inside your network exposes internal services and cloud metadata.'],
      add: ['meta'], o: { ssrf: { s: 'bad' }, meta: { s: 'bad', sub: 'IAM credentials leaked' }, note: { t: 'POST /webhooks/test {"url": "http://169.254.169.254/latest/meta-data/iam/security-credentials/"}' } }, f: [['ssrf', 'meta', 'bad', 'GET']] },
    { tag: 'SOLUTION', n: 'SSRF defences', h: 'Allow-lists, resolution checks and egress rules',
      p: ['Validate with `HttpUrl`, require `https`, and check the **resolved IP**: reject private, loopback, link-local and reserved ranges (`ipaddress.ip_address(ip).is_global`). Disable redirects or re-check every hop, because a public URL can redirect to `169.254.169.254`. Pin the resolved IP for the actual connection to avoid DNS rebinding.', 'Defence in depth at the network level: send outbound webhooks through an egress proxy that only allows public destinations, and use IMDSv2 on AWS (which requires a session token that a simple GET cannot obtain).'],
      c: ['tip', 'Validate the resolved address, not just the hostname, and block redirects to private ranges.'],
      o: { ssrf: { s: 'good', sub: 'https + public IP only' }, meta: { s: 'good', sub: 'unreachable' }, note: { t: '169.254.169.254 → is_global False → 400 "destination not allowed"' } }, f: [['ssrf', 'meta', 'dim', 'blocked']], m: ['3', 'name, avatar only', 'uploads only', '+public only'] },
    { tag: 'CASE', n: 'LLM output', h: 'Case: model output is untrusted input too',
      p: ['AI features add a new input source: LLM output. If a model’s answer is used to build SQL, choose a file path, call a tool or render HTML, prompt injection in a document can steer it. Treat model output exactly like user input: parse it into Pydantic models, allow-list tool names and arguments, bind parameters, encode output, and run tools with the *user’s* permissions, not the server’s.', 'The same discipline applies to data from partners’ webhooks and third-party APIs.'],
      c: ['key', 'Anything that did not originate in your code is untrusted input: users, partners, files and models.'],
      o: { note: { t: 'LLM says: {"tool": "delete_order", "id": 42} → validate tool allow-list + user permissions before acting' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: input security',
      table: [['Attack', 'Defence'], ['SQL / command injection', 'Bound params, allow-listed identifiers, no shell=True'], ['Mass assignment', 'Per-role input models, extra="forbid"'], ['Path traversal', 'Server ids for storage; resolve + is_relative_to'], ['Malicious uploads', 'Size limits, content sniffing, attachment, nosniff'], ['SSRF', 'https, resolved public IPs only, no redirects, egress proxy'], ['LLM / partner data', 'Validate like user input']],
      c: ['tip', 'Next: secrets, configuration and security headers.'],
      o: { note: { t: 'Valid shape is not safe use. Check how each value is used.' } }, m: ['3', 'name, avatar only', 'uploads only', 'public only'] },
  ],
  code: { title: 'PYTHON', src: `import ipaddress
import socket
import uuid
from pathlib import Path
from typing import Annotated
from urllib.parse import urlparse

import httpx
from fastapi import FastAPI, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, Field, HttpUrl
from sqlalchemy import create_engine, text

app = FastAPI()
engine = create_engine("sqlite:///./sec.db")
BASE = Path("./uploads").resolve()
BASE.mkdir(exist_ok=True)

# 1) SQL: bind values, allow-list identifiers
SORTS = {"date": "created_at", "total": "total"}

@app.get("/reports/orders")
def search(q: Annotated[str, Query(max_length=100)], sort: str = "date") -> list[dict]:
    if sort not in SORTS:
        raise HTTPException(400, "bad sort")
    stmt = text(f"SELECT id, customer FROM orders WHERE customer LIKE :pat ORDER BY {SORTS[sort]} LIMIT 50")
    with engine.connect() as conn:                     # identifier from allow-list, value bound
        return [dict(r._mapping) for r in conn.execute(stmt, {"pat": f"%{q}%"})]

# 2) Mass assignment: allow-list of writable fields
class UserSelfUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(default=None, min_length=1, max_length=80)
    avatar_url: HttpUrl | None = None

@app.patch("/me")
def update_me(body: UserSelfUpdate) -> dict:
    return {"applied": body.model_dump(exclude_unset=True)}   # is_admin → 422

# 3) Uploads and downloads: server-generated names, size and content checks
MAX_BYTES = 5 * 1024 * 1024
MAGIC = {b"\\x89PNG\\r\\n\\x1a\\n": ".png", b"%PDF-": ".pdf", b"\\xff\\xd8\\xff": ".jpg"}

@app.post("/files", status_code=201)
async def upload(file: UploadFile) -> dict:
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File too large")
    ext = next((e for sig, e in MAGIC.items() if data.startswith(sig)), None)
    if ext is None:
        raise HTTPException(415, "Unsupported file type")
    file_id = uuid.uuid4().hex
    (BASE / f"{file_id}{ext}").write_bytes(data)
    return {"file_id": file_id, "original_name": file.filename}   # store name as metadata only

@app.get("/files/{file_id}")
def download(file_id: str) -> FileResponse:
    matches = [p for p in BASE.glob(f"{file_id}.*")] if file_id.isalnum() else []
    if not matches or not matches[0].resolve().is_relative_to(BASE):
        raise HTTPException(404, "Not found")
    return FileResponse(matches[0], filename=matches[0].name,
                        headers={"X-Content-Type-Options": "nosniff"})

# 4) SSRF: https only, public resolved addresses, no redirects
def assert_public(url: str) -> None:
    host = urlparse(url).hostname or ""
    for info in socket.getaddrinfo(host, 443):
        if not ipaddress.ip_address(info[4][0]).is_global:
            raise HTTPException(400, "Destination not allowed")

class WebhookTest(BaseModel):
    url: HttpUrl

@app.post("/webhooks/test")
async def test_webhook(body: WebhookTest) -> dict:
    url = str(body.url)
    if body.url.scheme != "https":
        raise HTTPException(400, "https required")
    assert_public(url)
    async with httpx.AsyncClient(timeout=5, follow_redirects=False) as client:
        r = await client.post(url, json={"ping": True})
    return {"status": r.status_code}` },
  quiz: [
    ['What prevents SQL injection in `where(Order.customer.ilike(f"%{q}%"))`?', ['The f-string', 'SQLAlchemy binds the value as a parameter', 'Pydantic'], 1, 'The value is sent separately from the SQL text.'],
    ['A user PATCHes `{"is_admin": true}` to /me. What prevents privilege escalation?', ['CORS', 'An input model with only writable fields and extra="forbid"', 'HTTPS'], 1, 'Input models are allow-lists.'],
    ['Why check the resolved IP of a user-supplied webhook URL?', ['To speed up DNS', 'A public-looking hostname can resolve or redirect to internal addresses', 'HTTP requires it'], 1, 'That is how SSRF reaches metadata services and internal hosts.'],
  ],
},

'secrets-config': {
  min: 15,
  learn: ['Keep secrets out of code, images and logs', 'Load configuration with pydantic-settings and SecretStr', 'Use a secret manager and rotate secrets', 'Serve the API only over HTTPS behind a proxy', 'Add security headers and lock down docs in production', 'Keep dependencies patched and scanned'],
  met: ['Secrets in Git', 'Secrets in logs', 'Prod docs public', 'Known CVEs'],
  nodes: {
    git: { k: 'doc', x: 140, y: 90, l: 'Git history', i: 'code', sub: 'config.py: JWT_SECRET=…', w: 230 },
    img: { k: 'doc', x: 140, y: 230, l: 'Docker image', i: 'layers', sub: 'COPY .env', w: 180 },
    logs: { k: 'doc', x: 140, y: 370, l: 'Logs', i: 'doc', sub: 'Settings(...) printed', w: 200 },
    sm: { x: 480, y: 230, l: 'Secret manager', i: 'lock', sub: 'Vault / AWS SM / K8s', w: 200 },
    app: { x: 800, y: 230, l: 'FastAPI', i: 'bolt', sub: 'Settings from env', w: 180 },
    proxy: { x: 800, y: 90, l: 'TLS proxy', i: 'shield', sub: 'HTTPS, HSTS', w: 170 },
    deps: { k: 'chips', x: 760, y: 390, w: 260, l: 'DEPENDENCIES', c: ['fastapi', 'starlette', 'pydantic', 'pyjwt', 'jinja2'] },
    note: { k: 'text', x: 480, y: 470, w: 640, l: 'FINDING', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Secrets everywhere', h: 'A security review finds secrets everywhere',
      p: ['A pre-launch review of Mei’s service finds: the JWT secret hard-coded in `config.py` (and therefore in Git history forever); a `.env` file copied into the Docker image; a startup log line that prints the whole settings object including the database password; `/docs` and `/openapi.json` publicly reachable in production; and three dependencies with known vulnerabilities.', 'None of these is exotic. They are the most common ways production secrets and APIs get exposed.'],
      c: ['key', 'Most breaches are not clever exploits; they are secrets and surfaces left lying around.'],
      show: ['git', 'img', 'logs', 'app', 'deps', 'note'], o: { git: { s: 'bad' }, img: { s: 'bad' }, logs: { s: 'bad' }, deps: { bad: [1, 3] }, note: { t: 'JWT_SECRET in git · .env in image layer · DB password in logs · /docs public · 3 known CVEs' } }, m: ['!yes', '!yes', '!yes', '!3'] },
    { tag: 'SOLUTION', n: 'From env', h: 'Configuration from the environment',
      p: ['All configuration comes from the environment via `pydantic-settings`: `jwt_secret: SecretStr`, `database_url: SecretStr` or `PostgresDsn`, no defaults for secrets so a missing value fails at startup. The code holds no secrets; Git holds only `.env.example` with placeholders; `.dockerignore` and `.gitignore` exclude `.env`.', 'Rotate the secret that was in Git: removing it from the latest commit does not remove it from history, and anyone who cloned the repo still has it.'],
      c: ['warn', 'A secret that was ever committed is compromised. Rotate it; rewriting history is not enough.'],
      o: { git: { s: 'good', sub: '.env.example only' }, img: { s: 'good', sub: '.env in .dockerignore' }, note: { t: 'class Settings(BaseSettings): jwt_secret: SecretStr · database_url: SecretStr  (no defaults)' } }, d: ['+ No secrets in code or images', '+ Missing secrets fail at startup'], m: ['+no', '+no', 'yes', '3'] },
    { tag: 'SOLUTION', n: 'Masking', h: 'SecretStr keeps secrets out of logs',
      p: ['`SecretStr` prints as `**********` in `repr`, `str` and `model_dump()` (JSON mode), so logging the settings object or an exception that includes it shows no secret. Call `.get_secret_value()` only at the point of use (creating the engine, signing a token).', 'Also scrub request logging: never log `Authorization` headers, cookies, passwords or full request bodies of auth endpoints. Add a logging filter that redacts known sensitive keys.'],
      c: ['tip', 'Log a hash or the last four characters if you need to correlate a credential, never the value.'],
      o: { logs: { s: 'good', sub: 'jwt_secret=**********' }, note: { t: "Settings(jwt_secret=SecretStr('**********'), database_url=SecretStr('**********'))" } }, m: ['no', 'no', '+no', '3'] },
    { tag: 'SOLUTION', n: 'Secret manager', h: 'Secret managers and rotation',
      p: ['In production, secrets come from a **secret manager** (HashiCorp Vault, AWS Secrets Manager, GCP Secret Manager, Azure Key Vault, or Kubernetes Secrets with encryption at rest), injected as environment variables or mounted files at deploy time. Access is audited and limited to the service’s identity, not shared with every developer.', 'Plan rotation: support two valid JWT signing keys at once (identified by a `kid` header) so you can roll keys without logging everyone out; use short-lived database credentials where your platform supports them.'],
      c: ['key', 'Secrets live in a manager, are injected at runtime, are audited, and can be rotated without downtime.'],
      add: ['sm'], o: { sm: { s: 'good' }, app: { s: 'good' }, note: { t: 'deploy: secret manager → env vars / files → Settings() · JWT keys: current + previous (kid)' } }, f: [['sm', 'app', 'good', 'inject at runtime']] },
    { tag: 'SOLUTION', n: 'HTTPS', h: 'HTTPS everywhere, terminated at a proxy',
      p: ['Every byte of an API with tokens must travel over TLS. Usually a reverse proxy or load balancer (nginx, Traefik, Caddy, a cloud LB) terminates HTTPS and forwards to Uvicorn over a private network. Add **HSTS** (`Strict-Transport-Security: max-age=31536000; includeSubDomains`) so browsers never try plain HTTP again.', 'Run Uvicorn with `--proxy-headers --forwarded-allow-ips=<proxy ip>` so `request.url.scheme` and client IPs reflect the original request, which matters for redirects, `url_for` and rate limiting.'],
      c: ['warn', 'Only trust forwarded headers from your own proxy. `--forwarded-allow-ips="*"` lets clients spoof their IP.'],
      add: ['proxy'], o: { proxy: { s: 'good' }, note: { t: 'client ⇄ HTTPS ⇄ proxy (TLS, HSTS) ⇄ HTTP (private) ⇄ uvicorn --proxy-headers --forwarded-allow-ips=10.0.0.5' } }, f: [['proxy', 'app', 'good', 'private HTTP']] },
    { tag: 'SOLUTION', n: 'Headers & docs', h: 'Security headers and production docs',
      p: ['Add headers with a small middleware: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` (or CSP `frame-ancestors`), `Cache-Control: no-store` on responses with personal data. For pure JSON APIs a strict `Content-Security-Policy: default-src ’none’` is cheap insurance.', 'Docs: either disable them in production (`FastAPI(docs_url=None, redoc_url=None, openapi_url=None)` when `settings.env == "prod"`) or serve them behind authentication. Public docs are fine for public APIs, but internal endpoints and schemas help attackers map your system.'],
      c: ['tip', 'Decide deliberately whether production docs are public, internal or off, and make it a setting.'],
      o: { app: { sub: 'headers + docs off in prod' }, note: { t: 'X-Content-Type-Options: nosniff · Referrer-Policy: no-referrer · /docs → 404 in prod' } }, m: ['no', 'no', 'no', '3'] },
    { tag: 'SOLUTION', n: 'Dependencies', h: 'Patch and scan dependencies',
      p: ['Pin dependencies with a lock file (`uv.lock`, `poetry.lock`, or `pip-compile` output), let Dependabot or Renovate open update PRs, and run `pip-audit` (or a scanner like Trivy on the image) in CI to fail builds with known-vulnerable packages. FastAPI, Starlette, python-multipart and Jinja2 have all had security fixes; staying current is a security control.', 'Keep the container base image patched too, and rebuild regularly even when your code has not changed.'],
      c: ['key', 'Lock, update automatically, scan in CI, rebuild images regularly.'],
      o: { deps: { bad: [], hl: [0, 1, 2, 3, 4] }, note: { t: 'pip-audit → No known vulnerabilities found · Renovate: weekly update PRs' } }, m: ['no', 'no', 'no', '+0'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: secrets and hardening',
      table: [['Area', 'Practice'], ['Code / Git', 'No secrets; `.env.example` only; rotate leaked ones'], ['Images', '`.dockerignore` excludes `.env`'], ['Settings', '`SecretStr`, no defaults for secrets'], ['Logs', 'Redact auth headers, cookies, passwords'], ['Production', 'Secret manager, runtime injection, rotation'], ['Transport', 'HTTPS at proxy, HSTS, trusted proxy headers'], ['Headers / docs', 'nosniff, no-referrer, docs off or protected'], ['Dependencies', 'Lock, Renovate, pip-audit, rebuild images']],
      c: ['tip', 'Next module: background tasks, WebSockets, streaming and files.'],
      o: { note: { t: 'Secrets injected, masked, rotated; surfaces closed; dependencies current.' } }, m: ['no', 'no', 'no', '0'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" pydantic-settings pip-audit
import logging
from functools import lru_cache
from typing import Literal

from fastapi import FastAPI
from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    env: Literal["dev", "staging", "prod"] = "dev"
    database_url: SecretStr                 # no default → must be provided
    jwt_secret: SecretStr
    jwt_previous_secret: SecretStr | None = None   # rotation window
    cors_origins: list[str] = []

@lru_cache
def get_settings() -> Settings:
    return Settings()

SENSITIVE = ("authorization", "cookie", "password", "secret", "token")

class Redact(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.args, dict):
            record.args = {k: ("[redacted]" if any(s in k.lower() for s in SENSITIVE) else v)
                           for k, v in record.args.items()}
        return True

logging.getLogger("api").addFilter(Redact())

def create_app() -> FastAPI:
    s = get_settings()
    prod = s.env == "prod"
    app = FastAPI(docs_url=None if prod else "/docs", redoc_url=None if prod else "/redoc",
                  openapi_url=None if prod else "/openapi.json")

    @app.middleware("http")
    async def security_headers(request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
        if prod:
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return response

    @app.get("/health")
    def health() -> dict:
        return {"status": "ok", "env": s.env}

    logging.getLogger("api").info("settings loaded: %s", s)   # secrets print as **********
    return app

app = create_app()

# .env.example (committed):   DATABASE_URL=postgresql+psycopg://app:CHANGE_ME@db/app
#                              JWT_SECRET=generate-with-openssl-rand-hex-32
# .gitignore / .dockerignore:  .env
# Run behind a proxy:  uvicorn main:app --proxy-headers --forwarded-allow-ips=10.0.0.5
# CI:                  pip-audit -r requirements.txt` },
  quiz: [
    ['A JWT secret was committed to Git last month and removed today. What must you do?', ['Nothing, it is removed', 'Rotate the secret; it is in history and clones', 'Make the repo private'], 1, 'Committed secrets are compromised.'],
    ['What does `SecretStr` give you?', ['Encryption at rest', 'Masking in repr/str/logs; explicit get_secret_value() to use it', 'Automatic rotation'], 1, 'It prevents accidental disclosure, not storage risks.'],
    ['Why set `--forwarded-allow-ips` to your proxy’s address rather than "*"?', ['Performance', 'Otherwise clients can spoof X-Forwarded-For and their apparent IP and scheme', 'Uvicorn requires a value'], 1, 'Only trust forwarded headers from your own proxy.'],
  ],
},
};
