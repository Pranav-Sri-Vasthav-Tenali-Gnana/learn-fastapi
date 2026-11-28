// Module 06 · Authentication & Authorization (detailed)
export default {
'password-hashing': {
  min: 15,
  learn: ['Explain why passwords are hashed, not encrypted', 'Choose a slow, salted password hash (Argon2id or bcrypt)', 'Implement sign-up and credential checking in FastAPI', 'Avoid user enumeration and timing leaks', 'Upgrade hashes transparently when parameters change', 'Keep hashing from blocking the event loop'],
  met: ['Passwords recoverable', 'Hash cost', 'Enumeration possible', 'Login p50'],
  nodes: {
    user: { k: 'user', x: 100, y: 110, n: 1, l: 'Ada', sub: 'signs up' },
    api: { x: 380, y: 110, l: 'POST /auth/signup', i: 'code', sub: 'UserCreate', w: 210 },
    hasher: { x: 380, y: 280, l: 'Argon2id', i: 'lock', sub: 'salt + slow hash', w: 190 },
    db: { k: 'db', x: 720, y: 110, l: 'users', i: 'db', sub: 'email, password_hash', w: 220 },
    attacker: { k: 'user', x: 720, y: 300, n: 1, l: 'Attacker', sub: 'stole a DB dump' },
    note: { k: 'text', x: 440, y: 430, w: 640, l: 'STORED', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Plain text', h: 'A users table with readable passwords',
      p: ['Ravi’s first sign-up endpoint stores `password` as a text column. It is convenient: support staff can “remind” users of their password. Then a backup file is exposed through a misconfigured bucket. Every customer’s password is readable, and because people reuse passwords, attackers immediately try them on email and banking sites.', 'The API never needs to know a password after sign-up. It only needs to *check* whether a later login attempt matches.'],
      c: ['warn', 'Never store passwords in plain text or with reversible encryption. You only ever need to verify them.'],
      show: ['user', 'api', 'db', 'attacker', 'note'], o: { db: { s: 'bad', sub: 'password: "Tr0ub4dor&3"' }, attacker: { s: 'bad' }, note: { t: 'ada@example.com | Tr0ub4dor&3   ← readable by anyone with the dump' } }, f: [['user', 'api', 'acc2', 'POST'], ['api', 'db', 'bad', 'plain text'], ['db', 'attacker', 'bad', 'dump']], m: ['!100%', '!none', '!yes', '–'] },
    { tag: 'CONCEPT', n: 'Hashing', h: 'One-way, salted, deliberately slow',
      p: ['A **password hash** is one-way: from the password you can compute the hash, but not the reverse. Login hashes the attempt and compares. A **salt** (random bytes per user, stored with the hash) makes identical passwords hash differently and defeats precomputed tables.', 'General hashes like SHA-256 are designed to be *fast*: a GPU tries billions per second. Password hashes are designed to be **slow and memory-hard**: Argon2id (current recommendation), bcrypt or scrypt, tuned to take ~50–250 ms and lots of memory per attempt, which makes guessing millions of passwords very expensive.'],
      c: ['key', 'Use Argon2id (or bcrypt). Never MD5, SHA-1 or plain SHA-256 for passwords.'],
      add: ['hasher'], o: { hasher: { s: 'good' }, note: { t: '$argon2id$v=19$m=65536,t=3,p=4$<salt>$<hash>   ← algorithm, cost and salt are stored in the string' } }, f: [['api', 'hasher', 'good', 'hash(password)']] },
    { tag: 'SOLUTION', n: 'Sign-up', h: 'Sign up: hash, then store',
      p: ['`UserCreate` takes `email: EmailStr` and `password: SecretStr = Field(min_length=12, max_length=128)`. The endpoint hashes with `pwdlib` (`PasswordHash.recommended()`, Argon2id) and stores only `password_hash`. A unique constraint on `email` (lower-cased) prevents duplicate accounts; translate the `IntegrityError` to 409.', 'The response model `UserOut` has no password fields at all. `SecretStr` keeps the plain password out of logs and reprs while it lives in memory.'],
      c: ['tip', 'Normalise emails (strip, lower-case) before storing and before lookup, or “Ada@x.com” and “ada@x.com” become two accounts.'],
      o: { db: { s: 'good', sub: 'password_hash: $argon2id$…' }, attacker: { s: 'hot', sub: 'must brute-force each hash' }, note: { t: 'ada@example.com | $argon2id$v=19$m=65536,t=3,p=4$Xq…$9f…' } }, f: [['user', 'api', 'acc2', 'POST'], ['api', 'hasher', 'good', 'hash'], ['hasher', 'db', 'good', 'store hash']], d: ['+ Only hashes stored', '+ Unique per user thanks to salts'], m: ['+0%', '+~80 ms', '!yes', '–'] },
    { tag: 'SOLUTION', n: 'Verify', h: 'Checking a login',
      p: ['Login loads the user by email and calls `password_hash.verify(attempt, user.password_hash)`, which re-hashes with the stored salt and parameters and compares in constant time. Return the same error, “Invalid email or password”, whether the email is unknown or the password is wrong.', 'Also check `is_active` (disabled accounts) and count failures for rate limiting and lockout signals.'],
      c: ['key', 'One generic error for both “no such user” and “wrong password”.'],
      o: { api: { l: 'POST /auth/login', sub: 'verify(attempt, hash)' }, note: { t: 'verify("Tr0ub4dor&3", "$argon2id$…") → True · wrong → "Invalid email or password"' } }, m: ['0%', '~80 ms', '!timing', '80 ms'] },
    { tag: 'PROBLEM', n: 'Enumeration', h: 'Leaking which emails exist',
      p: ['Even with identical messages, timing gives it away: for unknown emails Ravi’s code returns in 2 ms (no hash computed); for known ones it takes 80 ms (hash computed). An attacker measures response times and builds a list of registered emails for phishing or credential stuffing. Sign-up (“email already registered”) and password-reset endpoints leak the same way.', 'Leaks like this are small individually and valuable in aggregate.'],
      c: ['warn', 'Different response *times* reveal as much as different messages.'],
      o: { attacker: { s: 'bad', sub: 'times responses' }, note: { t: 'unknown email → 2 ms · known email → 80 ms → attacker learns who has an account' } }, f: [['attacker', 'api', 'bad', 'timing probe']], m: ['0%', '~80 ms', '!yes', '80 ms'] },
    { tag: 'SOLUTION', n: 'Constant work', h: 'Do the same work either way',
      p: ['When the user is not found, verify the attempt against a fixed **dummy hash** anyway, so both paths cost one hash computation. For password reset, always answer “If that email exists, we sent a link” with 202. For sign-up, consider sending a “you already have an account” email instead of revealing it in the response.', 'Pair this with rate limiting per IP and per account (module 07); slow hashing plus rate limits makes online guessing impractical.'],
      c: ['tip', 'Verify against a dummy hash for unknown users so timing is uniform.'],
      o: { attacker: { s: 'hot', sub: 'no signal' }, note: { t: 'unknown email → verify(attempt, DUMMY_HASH) → 80 ms · known → 80 ms' } }, f: [['attacker', 'api', 'dim', 'no difference']], m: ['0%', '~80 ms', '+no', '80 ms'] },
    { tag: 'SOLUTION', n: 'Rehash', h: 'Upgrading hashes over time',
      p: ['Hardware gets faster, so recommended costs rise, and you may migrate from bcrypt to Argon2id. You cannot re-hash stored hashes without the passwords, but you get the password at each successful login. `pwdlib` offers `verify_and_update(password, hash)`: it returns `(valid, new_hash)`, and `new_hash` is set when the stored hash uses outdated parameters or algorithm; save it.', 'Users migrate gradually as they log in, with no forced reset.'],
      c: ['tip', 'Use verify-and-update on login so hash parameters improve silently over time.'],
      o: { db: { sub: 'bcrypt → argon2id on next login' }, note: { t: 'valid, new_hash = ph.verify_and_update(pw, user.password_hash); if new_hash: user.password_hash = new_hash' } } },
    { tag: 'TRADE-OFF', n: 'Cost & loop', h: 'Trade-off: slow hashing in an async server',
      p: ['A hash that takes 80 ms of CPU is a feature against attackers and a cost for you: inside `async def`, it blocks the event loop for 80 ms per login. Use a plain `def` endpoint (threadpool) or `await anyio.to_thread.run_sync(ph.verify, pw, hash)`. Argon2 releases the GIL in its C implementation, so threads give real parallelism here.', 'Tune parameters so a login costs roughly 50–250 ms on your hardware, and size the service for login peaks. Do not lower costs to make benchmarks look good.'],
      c: ['warn', 'Password hashing is CPU-heavy: keep it off the event loop.'],
      o: { hasher: { sub: 'run in threadpool' }, note: { t: 'def login(...)  # threadpool  ·  or await anyio.to_thread.run_sync(ph.verify, pw, h)' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: storing passwords',
      table: [['Rule', 'How'], ['Never store plain text', 'Store a hash only'], ['Algorithm', 'Argon2id (or bcrypt), salted'], ['Cost', '~50–250 ms per hash, memory-hard'], ['Input', '`SecretStr`, 12–128 chars'], ['Login errors', 'One generic message'], ['Timing', 'Dummy hash for unknown users'], ['Upgrades', '`verify_and_update` on login'], ['Async', 'Hash in a thread']],
      c: ['tip', 'Next: issuing access tokens with the OAuth2 password flow and JWT.'],
      o: { note: { t: 'Verify, never recover.' } }, m: ['0%', '~80 ms', 'no', '80 ms'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" "pwdlib[argon2]" sqlalchemy
from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, status
from pwdlib import PasswordHash
from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr
from sqlalchemy import String, create_engine, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

ph = PasswordHash.recommended()                       # Argon2id with sane defaults
DUMMY_HASH = ph.hash("not-a-real-password-dummy")

engine = create_engine("sqlite:///./auth.db")
SessionLocal = sessionmaker(engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(default=True)

Base.metadata.create_all(engine)

def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db

DB = Annotated[Session, Depends(get_db)]

class UserCreate(BaseModel):
    email: EmailStr
    password: SecretStr = Field(min_length=12, max_length=128)

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: EmailStr

app = FastAPI()

def normalise(email: str) -> str:
    return email.strip().lower()

@app.post("/auth/signup", status_code=201)
def signup(body: UserCreate, db: DB) -> UserOut:          # def → threadpool (hashing is CPU-bound)
    user = User(email=normalise(body.email), password_hash=ph.hash(body.password.get_secret_value()))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
    return user

def authenticate(db: Session, email: str, password: str) -> User | None:
    user = db.scalar(select(User).where(User.email == normalise(email)))
    if user is None:
        ph.verify(password, DUMMY_HASH)                   # same cost as a real check
        return None
    valid, new_hash = ph.verify_and_update(password, user.password_hash)
    if not valid or not user.is_active:
        return None
    if new_hash:                                          # parameters/algorithm upgraded
        user.password_hash = new_hash
        db.commit()
    return user

class Login(BaseModel):
    email: EmailStr
    password: SecretStr

@app.post("/auth/check")
def check(body: Login, db: DB) -> UserOut:
    user = authenticate(db, body.email, body.password.get_secret_value())
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    return user` },
  quiz: [
    ['Why not hash passwords with SHA-256?', ['It is reversible', 'It is too fast, so attackers can try billions of guesses per second', 'It is not supported in Python'], 1, 'Password hashes must be slow and memory-hard.'],
    ['How do you avoid leaking which emails exist through timing?', ['Return different messages', 'Verify against a dummy hash when the user is not found', 'Skip hashing for unknown users'], 1, 'Both paths then cost the same.'],
    ['Where should an 80 ms Argon2 verification run in FastAPI?', ['Directly inside async def', 'In a def endpoint or a worker thread', 'In middleware'], 1, 'CPU-heavy work must not block the event loop.'],
  ],
},

'oauth2-password-jwt': {
  min: 17,
  learn: ['Explain bearer tokens and why APIs use them', 'Implement the OAuth2 password flow token endpoint', 'Issue signed JWT access tokens with exp, sub and iat', 'Verify tokens safely (algorithm, expiry, audience)', 'Use OAuth2PasswordBearer so /docs can log in', 'Know what JWTs do not solve (revocation, secrecy)'],
  met: ['DB lookups per request for auth', 'Token lifetime', 'Forged tokens accepted', 'Docs login'],
  nodes: {
    client: { k: 'user', x: 100, y: 110, n: 1, l: 'Mobile app', sub: 'logs in once' },
    token: { x: 400, y: 110, l: 'POST /auth/token', i: 'key', sub: 'form: username, password', w: 230 },
    jwt: { k: 'doc', x: 720, y: 110, l: 'JWT access token', i: 'doc', sub: 'header.payload.signature', w: 250 },
    api: { x: 400, y: 290, l: 'GET /orders', i: 'code', sub: 'Authorization: Bearer …', w: 220 },
    verify: { x: 720, y: 290, l: 'decode + verify', i: 'shield', sub: 'HS256 secret, exp', w: 210 },
    forger: { k: 'user', x: 100, y: 330, n: 1, l: 'Attacker', sub: 'edits payload' },
    note: { k: 'text', x: 440, y: 440, w: 660, l: 'TOKEN', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Credentials everywhere', h: 'Sending the password with every request',
      p: ['The first version of Ravi’s mobile API used HTTP Basic auth: every request carried the user’s email and password. Every request also ran an 80 ms Argon2 verification and a database lookup. The password was stored on the phone in a way that a backup could expose, and logging out meant changing the password.', 'Better: exchange the password **once** for a short-lived **token**, and send the token afterwards.'],
      c: ['key', 'Log in once with the password; afterwards present a short-lived token that proves who you are.'],
      show: ['client', 'api', 'note'], o: { api: { s: 'hot', sub: 'Basic auth: hash every request' }, note: { t: 'Authorization: Basic YWRhQGV4YW1wbGUuY29tOlRyMHViNGRvciYz  ← email:password, base64' } }, f: [['client', 'api', 'bad', 'password each time']], m: ['!every request', '!forever', '–', '!none'] },
    { tag: 'CONCEPT', n: 'Password flow', h: 'The OAuth2 password flow, simply',
      p: ['OAuth2 defines several ways to obtain tokens. The **password grant** (“resource owner password credentials”) is the simple one for your own first-party clients: POST `username` and `password` as **form data** to a token endpoint and receive `{"access_token": "...", "token_type": "bearer", "expires_in": 900}`. The client then sends `Authorization: Bearer <token>`.', 'FastAPI ships the pieces: `OAuth2PasswordRequestForm` parses the form, `OAuth2PasswordBearer(tokenUrl="/auth/token")` extracts the bearer token from requests and tells `/docs` where to log in. For third-party apps and browser SSO you would use the authorization code flow with an identity provider instead.'],
      c: ['tip', 'Password grant: fine for your own apps. For third-party clients or SSO, use authorization code + PKCE via an identity provider.'],
      add: ['token'], o: { token: { s: 'good' }, note: { t: 'POST /auth/token  (application/x-www-form-urlencoded)  username=ada@example.com&password=…' } }, f: [['client', 'token', 'acc2', 'form login']] },
    { tag: 'CONCEPT', n: 'JWT', h: 'What is inside a JWT',
      p: ['A **JSON Web Token** has three base64url parts separated by dots: a header (`{"alg": "HS256", "typ": "JWT"}`), a payload of **claims** (`{"sub": "42", "exp": 1767225600, "iat": 1767224700, "scope": "orders:read"}`) and a **signature** over the first two parts made with a secret key. Anyone can *read* the payload; only someone with the key can create a valid signature.', 'Standard claims: `sub` (subject: user id, as a string), `exp` (expiry, seconds since epoch), `iat` (issued at), `iss` (issuer), `aud` (audience), `jti` (token id). Put only what you need: the token travels with every request and is readable.'],
      c: ['warn', 'JWT payloads are signed, not encrypted. Never put secrets or personal data you would not show the client.'],
      add: ['jwt'], o: { jwt: { s: 'good' }, note: { t: 'eyJhbGciOiJIUzI1NiJ9 . eyJzdWIiOiI0MiIsImV4cCI6MTc2NzIyNTYwMH0 . 5Jc0…  (header . claims . signature)' } }, f: [['token', 'jwt', 'good', 'sign with secret']] },
    { tag: 'SOLUTION', n: 'Issue', h: 'The token endpoint',
      p: ['`@app.post("/auth/token") def login(form: Annotated[OAuth2PasswordRequestForm, Depends()], db: DB) -> Token`: authenticate with the hashing code from the previous lesson; on failure raise 401 with `WWW-Authenticate: Bearer`. On success, `jwt.encode({"sub": str(user.id), "iat": now, "exp": now + 15 min}, SECRET_KEY, algorithm="HS256")` with PyJWT.', 'The secret comes from settings (a long random value, e.g. `openssl rand -hex 32`), never from code. Short expiry (5–30 minutes) limits the damage of a stolen token; the next lesson adds refresh tokens so users stay logged in.'],
      c: ['tip', 'Generate the signing key with `openssl rand -hex 32` and load it from settings as SecretStr.'],
      o: { client: { s: 'good', sub: 'stores access_token' }, note: { t: '{"access_token": "eyJ…", "token_type": "bearer", "expires_in": 900}' } }, f: [['client', 'token', 'acc2', 'form'], ['token', 'jwt', 'good', 'sign'], ['jwt', 'client', 'good', 'token']], d: ['+ Password sent once', '+ Token expires in 15 min'], m: ['every request', '+15 min', '–', 'none'] },
    { tag: 'SOLUTION', n: 'Verify', h: 'Verifying the token on each request',
      p: ['`oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token")` is a dependency that reads `Authorization: Bearer <token>` (and returns 401 if missing). `get_current_user(token = Depends(oauth2_scheme))` calls `jwt.decode(token, SECRET_KEY, algorithms=["HS256"])`, which checks the signature **and** `exp`, then loads the user by `sub` (or trusts the claims, see trade-offs).', 'No password hashing per request, just an HMAC check costing microseconds. In `/docs`, an **Authorize** button now appears; it calls your token endpoint and attaches the bearer token to every “Try it out” request.'],
      c: ['key', 'Always pass `algorithms=["HS256"]` explicitly to decode. Never let the token’s header choose the algorithm.'],
      add: ['api', 'verify'], o: { api: { s: 'good' }, verify: { s: 'good' }, note: { t: 'jwt.decode(token, SECRET, algorithms=["HS256"]) → {"sub": "42", "exp": …} → load user 42' } }, f: [['client', 'api', 'acc2', 'Bearer eyJ…'], ['api', 'verify', 'good', 'decode'], ['verify', 'api', 'good', 'user 42']], m: ['+1 cheap check', '15 min', '+0', '+Authorize button'] },
    { tag: 'PROBLEM', n: 'Forgery', h: 'Attacks on careless verification',
      p: ['An attacker decodes their own token, changes `"sub": "42"` to `"sub": "1"` (the admin) and re-encodes it. With correct verification, the signature no longer matches and decoding fails. But careless code is common: decoding with `options={"verify_signature": False}` “for debugging”, accepting `alg: none`, or (with RS256 setups) letting the token header pick HS256 and using the public key as an HMAC secret.', 'Other mistakes: no `exp` (tokens valid forever), a short or guessable secret (brute-forceable offline from any token), or the same secret shared across services that should not trust each other.'],
      c: ['warn', 'Pin algorithms, require exp, use a long random secret, and never disable signature verification.'],
      add: ['forger'], o: { forger: { s: 'bad', sub: 'sub: "1" (admin)' }, verify: { s: 'good', sub: 'InvalidSignatureError → 401' }, note: { t: 'jwt.decode(forged, SECRET, algorithms=["HS256"]) → InvalidSignatureError → 401 Could not validate credentials' } }, f: [['forger', 'api', 'bad', 'forged token'], ['api', 'verify', 'good', 'reject']], m: ['1 cheap check', '15 min', '+0', 'Authorize button'] },
    { tag: 'SOLUTION', n: 'Claims to check', h: 'Required claims, issuer and audience',
      p: ['Make PyJWT enforce what you rely on: `jwt.decode(token, key, algorithms=["HS256"], audience="orders-api", issuer="https://auth.example.com", options={"require": ["exp", "iat", "sub"]})`. A token minted for another service (different `aud`) is rejected, even if it shares the key infrastructure.', 'When an external identity provider (Auth0, Keycloak, Entra ID, Cognito) issues tokens with RS256/ES256, verify with its **public** keys fetched from the JWKS endpoint (`PyJWKClient`), with the expected issuer and audience.'],
      c: ['tip', 'Validate `iss` and `aud` so tokens for other services cannot be replayed against yours.'],
      o: { verify: { sub: 'alg, exp, iss, aud, sub' }, note: { t: 'jwt.decode(t, key, algorithms=["HS256"], audience="orders-api", issuer=ISS, options={"require": ["exp","sub"]})' } } },
    { tag: 'TRADE-OFF', n: 'Stateless', h: 'Trade-off: stateless tokens and revocation',
      p: ['A JWT is valid until it expires, by design: the server checks a signature, not a database. That is why it is cheap, and also why you cannot simply “log out” a stolen token. Mitigations: short access-token lifetimes, refresh tokens that *are* stored and revocable, a token version on the user (`tv` claim compared to `users.token_version`, bumped on password change), or a deny-list of `jti` values in Redis for emergencies.', 'Loading the user from the database on each request (cheap with a primary key) also lets you reject disabled users immediately. Opaque random session tokens stored server-side are a perfectly good alternative for browser apps.'],
      c: ['key', 'JWTs trade revocability for speed. Keep them short-lived and keep a revocable refresh token.'],
      o: { forger: { s: '' }, note: { t: 'short exp · revocable refresh tokens · token_version claim · jti deny-list for emergencies' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: OAuth2 password flow + JWT',
      table: [['Piece', 'Rule'], ['Token endpoint', '`OAuth2PasswordRequestForm`, form-encoded'], ['Failure', '401 + `WWW-Authenticate: Bearer`'], ['Token', 'JWT with sub, iat, exp (5–30 min)'], ['Secret', 'Long random, from settings'], ['Extract', '`OAuth2PasswordBearer(tokenUrl=...)`'], ['Verify', '`algorithms=[...]` pinned, exp required, iss/aud'], ['Revocation', 'Short exp + refresh tokens / versions'], ['Docs', 'Authorize button works automatically']],
      c: ['tip', 'Next: the current user dependency and permission checks.'],
      o: { note: { t: 'Password once → signed short-lived token → cheap verification each request.' } }, m: ['1 cheap check', '15 min', '0', 'Authorize button'] },
  ],
  code: { title: 'PYTHON', src: `# pip install "fastapi[standard]" pyjwt "pwdlib[argon2]"
from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pwdlib import PasswordHash
from pydantic import BaseModel

SECRET_KEY = "replace-with-openssl-rand-hex-32-from-settings"
ALGORITHM = "HS256"
ISSUER, AUDIENCE = "https://auth.example.com", "orders-api"
ACCESS_TTL = timedelta(minutes=15)

ph = PasswordHash.recommended()
USERS = {"ada@example.com": {"id": 42, "hash": ph.hash("correct horse battery staple"), "active": True}}
DUMMY = ph.hash("dummy-password-for-timing")

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int

app = FastAPI()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token")

def create_access_token(user_id: int) -> str:
    now = datetime.now(timezone.utc)
    claims = {"sub": str(user_id), "iat": now, "exp": now + ACCESS_TTL, "iss": ISSUER, "aud": AUDIENCE}
    return jwt.encode(claims, SECRET_KEY, algorithm=ALGORITHM)

@app.post("/auth/token")
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()]) -> Token:
    user = USERS.get(form.username.strip().lower())
    ok = ph.verify(form.password, user["hash"] if user else DUMMY)
    if not user or not ok or not user["active"]:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect username or password",
                            headers={"WWW-Authenticate": "Bearer"})
    return Token(access_token=create_access_token(user["id"]), expires_in=int(ACCESS_TTL.total_seconds()))

CREDENTIALS_ERROR = HTTPException(status.HTTP_401_UNAUTHORIZED, "Could not validate credentials",
                                  headers={"WWW-Authenticate": "Bearer"})

def get_user_id(token: Annotated[str, Depends(oauth2_scheme)]) -> int:
    try:
        claims = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM], audience=AUDIENCE,
                            issuer=ISSUER, options={"require": ["exp", "iat", "sub"]})
    except jwt.ExpiredSignatureError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Token expired",
                            headers={"WWW-Authenticate": 'Bearer error="invalid_token"'})
    except jwt.InvalidTokenError:
        raise CREDENTIALS_ERROR
    return int(claims["sub"])

@app.get("/orders")
def my_orders(user_id: Annotated[int, Depends(get_user_id)]) -> dict:
    return {"user_id": user_id, "orders": [101, 102]}

# curl -X POST localhost:8000/auth/token -d "username=ada@example.com&password=correct horse battery staple"
# curl localhost:8000/orders -H "Authorization: Bearer <access_token>"
# Or open /docs → Authorize → log in → Try it out` },
  quiz: [
    ['Can a client read the claims inside a JWT?', ['No, they are encrypted', 'Yes, they are only base64url-encoded and signed', 'Only with the secret'], 1, 'Signed, not encrypted: never put secrets in the payload.'],
    ['Why pass `algorithms=["HS256"]` to `jwt.decode`?', ['For speed', 'So the token header cannot choose a weaker or different algorithm', 'It is optional decoration'], 1, 'Algorithm confusion is a classic JWT attack.'],
    ['How is the OAuth2 password-grant request body encoded?', ['JSON', 'Form data (application/x-www-form-urlencoded)', 'Query string'], 1, 'The OAuth2 spec requires form encoding; OAuth2PasswordRequestForm parses it.'],
  ],
},

'current-user': {
  min: 15,
  learn: ['Build a get_current_user dependency on top of token verification', 'Layer active-user and role checks as dependencies', 'Enforce object-level authorization (ownership)', 'Choose between 401, 403 and 404 correctly', 'Scope queries by user instead of checking after loading', 'Test authorization rules systematically'],
  met: ['Endpoints with BOLA', 'Auth code copies', 'Correct 401/403', 'Authz tests'],
  nodes: {
    bob: { k: 'user', x: 100, y: 110, n: 1, l: 'Bob', sub: 'GET /orders/1001' },
    dep: { x: 380, y: 110, l: 'get_current_user', i: 'user', sub: 'token → User', w: 210 },
    ep: { x: 680, y: 110, l: 'get_order(order_id)', i: 'code', sub: 'loads by id', w: 210 },
    db: { k: 'db', x: 680, y: 280, l: 'orders', i: 'db', sub: '1001 belongs to Ada', w: 200 },
    roles: { k: 'chips', x: 380, y: 290, w: 230, l: 'CHECKS', c: ['authenticated', 'active', 'role', 'owner'] },
    note: { k: 'text', x: 460, y: 430, w: 640, l: 'RESPONSE', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Authenticated', h: 'Logged in is not the same as allowed',
      p: ['Ravi’s API now verifies tokens: every order endpoint requires a valid user. Bob is logged in and opens his order `/orders/1000`. Out of curiosity he changes the URL to `/orders/1001` and sees Ada’s order: her address, phone number and items. The endpoint checked *who* Bob is, but never whether order 1001 is *his*.', 'This is **Broken Object Level Authorization (BOLA)**, number one in the OWASP API Security Top 10, and it is behind many real data leaks: sequential ids plus missing ownership checks.'],
      c: ['warn', 'Authentication answers “who are you?”. Authorization answers “may you do this to *this* object?”. You need both.'],
      show: ['bob', 'dep', 'ep', 'db', 'note'], o: { ep: { s: 'bad', sub: 'no ownership check' }, db: { s: 'hot' }, note: { t: 'GET /orders/1001 (Bob) → 200 {"customer": "Ada Lovelace", "address": "…", "phone": "…"}' } }, f: [['bob', 'dep', 'acc2', 'Bearer'], ['dep', 'ep', 'good', 'User(bob)'], ['ep', 'db', 'bad', 'any id']], m: ['!12', '!12', '?', '!0'] },
    { tag: 'SOLUTION', n: 'get_current_user', h: 'One dependency that returns a User',
      p: ['Build on the token code: `def get_current_user(token: Annotated[str, Depends(oauth2_scheme)], db: DB) -> User` decodes the JWT, loads `db.get(User, int(claims["sub"]))`, and raises 401 if the token is invalid or the user no longer exists. Alias it: `CurrentUser = Annotated[User, Depends(get_current_user)]`.', 'Then `def get_active_user(user: CurrentUser) -> User` raises 403 for disabled accounts. Every endpoint declares `user: ActiveUser` and receives a real ORM `User`.'],
      c: ['tip', 'Loading the user by primary key per request is cheap and lets you block disabled users instantly.'],
      add: ['roles'], o: { dep: { s: 'good', sub: 'token → active User' }, roles: { hl: [0, 1] }, note: { t: 'ActiveUser = Annotated[User, Depends(get_active_user)]  → def get_order(order_id: int, user: ActiveUser)' } }, f: [['bob', 'dep', 'acc2', 'Bearer'], ['dep', 'ep', 'good', 'User(bob)']], d: ['+ One place for token + user loading', '+ Disabled users blocked immediately'], m: ['12', '+1', '?', '0'] },
    { tag: 'CONCEPT', n: '401, 403, 404', h: 'Which status for which failure',
      p: ['**401 Unauthorized** (really “unauthenticated”): no token, invalid or expired token. Include `WWW-Authenticate: Bearer` so clients know to log in again. **403 Forbidden**: the caller is known but lacks permission, e.g. a member calling an admin endpoint, or a disabled account. **404 Not Found**: for objects the caller must not even learn exist, return 404 rather than 403, so ids cannot be probed.', 'For Bob reading Ada’s order, 404 is usually best: from Bob’s point of view, order 1001 does not exist.'],
      c: ['key', '401: who are you? · 403: known, not allowed · 404: hide objects that are not yours.'],
      o: { note: { t: 'no token → 401 · member on /admin → 403 · Bob on Ada’s order → 404' } } },
    { tag: 'SOLUTION', n: 'Roles', h: 'Role checks as dependencies',
      p: ['For coarse rules use a parameterised dependency from module 03: `RequireRole("admin")` or `RequirePermission("refunds:create")`, attached on routers (`dependencies=[...]`) or endpoints. Store roles on the user (or in a join table) and keep the check in the dependency, not in endpoint bodies.', 'Prefer permissions (`orders:refund`) over raw role names in checks; roles then map to sets of permissions, so creating a new “support lead” role needs no code changes.'],
      c: ['tip', 'Check permissions, not role names. Roles are bundles of permissions configured as data.'],
      o: { roles: { hl: [0, 1, 2] }, note: { t: 'admin_router = APIRouter(prefix="/admin", dependencies=[Depends(RequirePermission("admin:access"))])' } } },
    { tag: 'SOLUTION', n: 'Ownership', h: 'Object-level checks: scope the query',
      p: ['The robust fix for BOLA is to **query through the owner**: `db.scalar(select(Order).where(Order.id == order_id, Order.customer_id == user.id))`. If it returns `None`, raise 404, whether the order does not exist or belongs to someone else. List endpoints do the same: `select(Order).where(Order.customer_id == user.id)`.', 'Loading first and checking `order.customer_id != user.id` afterwards also works but is easier to forget in one endpoint. A dependency like `owned_order_or_404(order_id, user, db)` packages the rule for every order route.'],
      c: ['key', 'Filter by owner in the query itself, so “someone else’s object” and “no object” look identical.'],
      o: { ep: { s: 'good', sub: 'WHERE id = :id AND customer_id = :me' }, db: { s: 'good' }, roles: { hl: [0, 1, 2, 3] }, note: { t: 'GET /orders/1001 (Bob) → 404 {"detail": "Order not found"}' } }, f: [['bob', 'dep', 'acc2', 'Bearer'], ['dep', 'ep', 'good', 'User(bob)'], ['ep', 'db', 'good', 'scoped query']], d: ['+ Bob cannot read Ada’s orders', '+ Same 404 for missing and foreign ids'], m: ['+0', '1', '+yes', '0'] },
    { tag: 'CASE', n: 'Admins & support', h: 'Case: staff who may see others’ data',
      p: ['Support agents need to view any customer’s orders, admins may refund them. Make the exception explicit: `if user.has("orders:read_any"): stmt = select(Order).where(Order.id == order_id) else: ... scoped to user`. Log every access to another user’s data with who, what and why (an audit log), because that is exactly what auditors and incident responders will ask for.', 'Avoid “is_admin bypasses everything” shortcuts spread across endpoints; one helper that builds the scoped query for a user keeps the policy in one place.'],
      c: ['tip', 'Put “who can see which rows” into one query-building helper, and audit-log cross-user access.'],
      o: { note: { t: 'support (orders:read_any) → any order + audit log entry · customer → own orders only' } } },
    { tag: 'SOLUTION', n: 'Test it', h: 'Test authorization like a feature',
      p: ['For every protected endpoint, test four callers: anonymous (401), wrong role (403), other user’s object (404), owner/allowed (200). Override `get_current_user` in tests to impersonate users without real tokens: `app.dependency_overrides[get_current_user] = lambda: bob`.', 'A parametrised test over all routes that asserts “no token → 401” catches new endpoints that forgot authentication entirely.'],
      c: ['tip', 'Add a test that walks `app.routes` and asserts unauthenticated calls get 401 (except an explicit public list).'],
      o: { note: { t: 'anonymous → 401 · member → 403 · Bob→Ada’s order → 404 · Ada → 200' } }, m: ['0', '1', 'yes', '+4 per endpoint'] },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: current user and permissions',
      table: [['Concern', 'Tool'], ['Who is calling', '`get_current_user` → User (401)'], ['Account state', '`get_active_user` (403)'], ['Coarse rules', '`RequirePermission(...)` on routers'], ['Object ownership', 'Scope queries by owner → 404'], ['Staff access', 'Explicit permission + audit log'], ['401 vs 403 vs 404', 'unauthenticated / forbidden / hidden'], ['Tests', '4 callers per endpoint, route sweep']],
      c: ['tip', 'Next: OAuth2 scopes and refresh tokens.'],
      o: { note: { t: 'Every object access is checked against the caller.' } }, m: ['0', '1', 'yes', '4 per endpoint'] },
  ],
  code: { title: 'PYTHON', src: `from dataclasses import dataclass, field
from typing import Annotated

import jwt
from fastapi import APIRouter, Depends, FastAPI, HTTPException, status
from fastapi.security import OAuth2PasswordBearer

SECRET, ALG = "settings-secret", "HS256"
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token")

@dataclass
class User:
    id: int
    email: str
    active: bool = True
    permissions: set[str] = field(default_factory=set)
    def has(self, perm: str) -> bool:
        return perm in self.permissions

USERS = {1: User(1, "ada@example.com"), 2: User(2, "bob@example.com"),
         3: User(3, "sam@example.com", permissions={"orders:read_any", "admin:access"})}
ORDERS = {1000: {"id": 1000, "customer_id": 2, "total": 30}, 1001: {"id": 1001, "customer_id": 1, "total": 99}}

def get_current_user(token: Annotated[str, Depends(oauth2_scheme)]) -> User:
    try:
        sub = jwt.decode(token, SECRET, algorithms=[ALG], options={"require": ["exp", "sub"]})["sub"]
    except jwt.InvalidTokenError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Could not validate credentials",
                            headers={"WWW-Authenticate": "Bearer"})
    user = USERS.get(int(sub))
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User no longer exists",
                            headers={"WWW-Authenticate": "Bearer"})
    return user

def get_active_user(user: Annotated[User, Depends(get_current_user)]) -> User:
    if not user.active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account disabled")
    return user

ActiveUser = Annotated[User, Depends(get_active_user)]

class RequirePermission:
    def __init__(self, perm: str):
        self.perm = perm
    def __call__(self, user: ActiveUser) -> User:
        if not user.has(self.perm):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Not allowed")
        return user

def visible_order_or_404(order_id: int, user: ActiveUser) -> dict:
    order = ORDERS.get(order_id)
    if order is None or (order["customer_id"] != user.id and not user.has("orders:read_any")):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")   # hide existence
    if order["customer_id"] != user.id:
        print(f"AUDIT user={user.id} read order={order_id} of customer={order['customer_id']}")
    return order

app = FastAPI()
orders = APIRouter(prefix="/orders", tags=["orders"])
admin = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(RequirePermission("admin:access"))])

@orders.get("")
def my_orders(user: ActiveUser) -> list[dict]:
    return [o for o in ORDERS.values() if o["customer_id"] == user.id]   # scoped list

@orders.get("/{order_id}")
def get_order(order: Annotated[dict, Depends(visible_order_or_404)]) -> dict:
    return order

@admin.get("/stats")
def stats() -> dict:
    return {"orders": len(ORDERS)}

app.include_router(orders)
app.include_router(admin)

# tests: app.dependency_overrides[get_current_user] = lambda: USERS[2]
#   GET /orders/1001 → 404 · GET /orders/1000 → 200 · GET /admin/stats → 403` },
  quiz: [
    ['Bob is logged in and requests Ada’s order by id. What is the bug if he gets it?', ['Broken authentication', 'Broken object level authorization (BOLA)', 'CORS'], 1, 'He is authenticated, but nothing checked ownership.'],
    ['Best response when Bob requests an order that belongs to Ada?', ['403', '404', '401'], 1, '404 avoids confirming that the id exists.'],
    ['Most robust way to enforce ownership?', ['Check after loading in each endpoint', 'Filter by owner in the query (WHERE customer_id = :me)', 'Hide ids in the frontend'], 1, 'The query cannot return foreign rows at all.'],
  ],
},

'scopes-refresh': {
  min: 16,
  learn: ['Limit what a token can do with OAuth2 scopes', 'Declare scopes with Security() and SecurityScopes in FastAPI', 'Issue short access tokens plus long refresh tokens', 'Rotate refresh tokens and detect reuse', 'Implement logout and “log out everywhere”', 'Store tokens safely on web and mobile clients'],
  met: ['Token power', 'Access token life', 'Stolen refresh reusable', 'Forced logins / day'],
  nodes: {
    app: { k: 'user', x: 100, y: 110, n: 1, l: 'Reporting tool', sub: 'needs orders:read' },
    auth: { x: 400, y: 110, l: '/auth/token', i: 'key', sub: 'scope=orders:read', w: 200 },
    access: { k: 'doc', x: 720, y: 60, l: 'Access token', i: 'doc', sub: '15 min · scopes', w: 200 },
    refresh: { k: 'doc', x: 720, y: 180, l: 'Refresh token', i: 'lock', sub: '30 days · stored hashed', w: 220 },
    api: { x: 400, y: 290, l: 'POST /orders/{id}/refund', i: 'code', sub: 'Security(scopes=["orders:refund"])', w: 280 },
    store: { k: 'db', x: 760, y: 330, l: 'refresh_tokens', i: 'db', sub: 'family, used, revoked', w: 220 },
    note: { k: 'text', x: 420, y: 450, w: 640, l: 'TOKENS', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'All-powerful tokens', h: 'Every token can do everything',
      p: ['Ravi’s tokens prove identity, and identity implies every permission the user has. A finance analyst connects a read-only reporting tool with their account; the tool’s token can also refund orders and change bank details. When that tool’s server is breached, the attacker holds a token with the analyst’s full power.', 'Meanwhile tokens last 24 hours, because users complained about logging in every 15 minutes.'],
      c: ['key', 'A token should carry the minimum power and lifetime needed for its job.'],
      show: ['app', 'auth', 'access', 'api', 'note'], o: { access: { s: 'bad', sub: '24 h · all permissions' }, note: { t: 'token for a read-only report tool can call POST /orders/{id}/refund' } }, f: [['app', 'auth', 'acc2', 'login'], ['auth', 'access', 'good', 'issue'], ['access', 'api', 'bad', 'refund allowed']], m: ['!everything', '!24 h', '–', '0'] },
    { tag: 'CONCEPT', n: 'Scopes', h: 'Scopes: what this token may do',
      p: ['OAuth2 **scopes** are strings like `orders:read`, `orders:refund`, `profile:write`. The client asks for the scopes it needs at the token endpoint (`scope=orders:read`); the server grants the intersection of what was asked and what the user is allowed; the token carries them (`"scope": "orders:read"`). Each endpoint declares the scopes it requires.', 'Effective permission = user’s permissions ∩ token’s scopes. The analyst can still refund through the main app (whose token has `orders:refund`), but the reporting tool’s token cannot.'],
      c: ['key', 'Scopes limit a token, not a user. Effective rights = user permissions ∩ token scopes.'],
      o: { access: { s: 'good', sub: '15 min · orders:read' }, note: { t: '{"sub": "17", "scope": "orders:read", "exp": …}' } } },
    { tag: 'SOLUTION', n: 'Security()', h: 'Scopes in FastAPI: Security and SecurityScopes',
      p: ['Declare available scopes on the scheme: `OAuth2PasswordBearer(tokenUrl="/auth/token", scopes={"orders:read": "Read orders", "orders:refund": "Refund orders"})`. Endpoints require them with `Security` instead of `Depends`: `user: Annotated[User, Security(get_current_user, scopes=["orders:refund"])]`.', '`get_current_user(security_scopes: SecurityScopes, token = Depends(oauth2_scheme))` receives the union of scopes required along the dependency chain in `security_scopes.scopes`, checks each is in the token, and raises 401 with `WWW-Authenticate: Bearer scope="orders:refund"` if not (many APIs use 403 for insufficient scope; pick one and document it). `/docs` shows checkboxes for scopes at login.'],
      c: ['tip', '`Security(dep, scopes=[...])` is `Depends` plus required scopes, collected through the whole dependency tree.'],
      o: { api: { s: 'good' }, note: { t: 'reporting token (orders:read) → POST /refund → 401 Not enough permissions (needs orders:refund)' } }, f: [['access', 'api', 'bad', 'missing scope']], d: ['+ Tokens limited to their purpose', '+ Scopes documented in /docs'], m: ['+orders:read', '!24 h', '–', '0'] },
    { tag: 'PROBLEM', n: 'Lifetime dilemma', h: 'Short tokens annoy users; long tokens are dangerous',
      p: ['15-minute access tokens limit the damage of theft but would log users out every 15 minutes. 24-hour tokens are convenient and give an attacker a full day. Since JWT access tokens cannot be revoked cheaply, the lifetime *is* the exposure window.', 'The standard answer separates the two jobs: a short-lived **access token** for calling APIs, and a long-lived **refresh token** used only to get new access tokens.'],
      c: ['warn', 'An access token’s lifetime is the window an attacker gets if it leaks.'],
      o: { access: { s: 'hot', sub: '15 min… or 24 h?' }, note: { t: '15 min → constant logins · 24 h → a stolen token works all day' } }, m: ['orders:read', '!?', '–', '!many'] },
    { tag: 'SOLUTION', n: 'Refresh tokens', h: 'Access tokens + refresh tokens',
      p: ['At login, return both: `access_token` (JWT, 15 min) and `refresh_token` (an opaque random string, `secrets.token_urlsafe(32)`, valid 30 days). Store only a **hash** of the refresh token in a `refresh_tokens` table with user id, expiry, and revoked flag. When the access token expires, the client calls `POST /auth/refresh` with the refresh token and gets a new access token.', 'Refresh tokens are sent only to the auth endpoint, never to every API call, which reduces exposure. And because they are stored server-side, they **can** be revoked.'],
      c: ['key', 'Access token: short, stateless, sent everywhere. Refresh token: long, stored (hashed), sent only to /auth/refresh, revocable.'],
      add: ['refresh', 'store'], o: { access: { s: 'good', sub: '15 min' }, refresh: { s: 'good' }, store: { s: 'good' }, note: { t: '{"access_token": "eyJ…", "expires_in": 900, "refresh_token": "Yh3k…", "token_type": "bearer"}' } }, f: [['auth', 'access', 'good', '15 min'], ['auth', 'refresh', 'good', '30 days'], ['refresh', 'store', 'good', 'hash stored']], m: ['orders:read', '+15 min', '!yes', '+0'] },
    { tag: 'SOLUTION', n: 'Rotation', h: 'Rotate refresh tokens and detect reuse',
      p: ['Each refresh **rotates**: the old refresh token is marked used and a new one is issued in the same *family*. If a used refresh token is ever presented again, someone has a copy (the legitimate client already moved on), so revoke the whole family: both the thief and the user are logged out, and the user simply logs in again.', 'This turns a stolen refresh token from a 30-day backdoor into a one-shot that triggers an alarm.'],
      c: ['tip', 'Reuse of an already-rotated refresh token = theft signal → revoke the whole family.'],
      o: { store: { sub: 'family 7: r1 used → r2 used → r3 active' }, note: { t: 'refresh(r2) again → r2 already used → revoke family 7 → 401, log security event' } }, m: ['orders:read', '15 min', '+no', '0'] },
    { tag: 'SOLUTION', n: 'Logout', h: 'Logout and “log out everywhere”',
      p: ['**Logout**: revoke the current refresh token; the access token dies within 15 minutes (or add its `jti` to a short-lived Redis deny-list for immediate effect). **Log out everywhere** (or after a password change): revoke all refresh tokens of the user and bump `users.token_version`; `get_current_user` rejects access tokens whose `tv` claim is lower.', 'These give users and support real control without making every request hit the database for session state.'],
      c: ['tip', 'A `token_version` claim gives you instant global logout with one integer per user.'],
      o: { store: { sub: 'all revoked for user 17' }, note: { t: 'password changed → revoke refresh tokens · users.token_version 3 → 4 · tokens with tv=3 rejected' } } },
    { tag: 'CASE', n: 'Client storage', h: 'Case: where clients keep tokens',
      p: ['**Mobile apps**: keep the refresh token in the OS secure storage (iOS Keychain, Android Keystore-backed storage), the access token in memory. **Browser SPAs**: tokens in `localStorage` are readable by any XSS. Safer: keep the refresh token in an `HttpOnly; Secure; SameSite=Strict` cookie scoped to `/auth/refresh`, and the access token only in memory. Or use a backend-for-frontend that holds tokens server-side and gives the browser a session cookie.', 'Cookie-based approaches bring CSRF considerations, covered in the next module.'],
      c: ['warn', 'Anything in localStorage is available to injected scripts. Prefer HttpOnly cookies or a backend-for-frontend for browsers.'],
      o: { note: { t: 'mobile: Keychain/Keystore · web: refresh in HttpOnly cookie (path=/auth/refresh), access in memory' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: scopes and refresh tokens',
      table: [['Concept', 'Rule'], ['Scopes', 'Limit what a token may do'], ['`Security(dep, scopes=[...])`', 'Require scopes on endpoints'], ['`SecurityScopes`', 'Check required ⊆ token scopes'], ['Access token', 'JWT, ~15 min'], ['Refresh token', 'Opaque, hashed in DB, ~30 days'], ['Rotation', 'New one each use; reuse → revoke family'], ['Logout everywhere', 'Revoke + token_version'], ['Web storage', 'HttpOnly cookie, not localStorage']],
      c: ['tip', 'Next: API keys for machine-to-machine access.'],
      o: { note: { t: 'Narrow tokens, short access, revocable refresh.' } }, m: ['orders:read', '15 min', 'no', '0'] },
  ],
  code: { title: 'PYTHON', src: `import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt
from fastapi import Depends, FastAPI, HTTPException, Security, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm, SecurityScopes
from pydantic import BaseModel

SECRET, ALG = "settings-secret", "HS256"
SCOPES = {"orders:read": "Read orders", "orders:refund": "Refund orders"}
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token", scopes=SCOPES)

USERS = {"ada": {"id": 1, "password": "pw", "perms": {"orders:read", "orders:refund"}, "tv": 1}}
REFRESH: dict[str, dict] = {}          # sha256(token) → {user, family, used, exp}; a DB table in real life

def h(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()

def access_token(user: dict, scopes: list[str]) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": str(user["id"]), "scope": " ".join(scopes), "tv": user["tv"],
                       "iat": now, "exp": now + timedelta(minutes=15)}, SECRET, algorithm=ALG)

def new_refresh(user_id: int, family: str) -> str:
    raw = secrets.token_urlsafe(32)
    REFRESH[h(raw)] = {"user": user_id, "family": family, "used": False,
                       "exp": datetime.now(timezone.utc) + timedelta(days=30)}
    return raw

class Tokens(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int = 900

app = FastAPI()

@app.post("/auth/token")
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()]) -> Tokens:
    user = USERS.get(form.username)
    if not user or not secrets.compare_digest(form.password, user["password"]):   # use pwdlib in real code
        raise HTTPException(401, "Incorrect username or password", headers={"WWW-Authenticate": "Bearer"})
    granted = [s for s in form.scopes if s in user["perms"]]                       # requested ∩ allowed
    return Tokens(access_token=access_token(user, granted),
                  refresh_token=new_refresh(user["id"], family=secrets.token_hex(8)))

@app.post("/auth/refresh")
def refresh(refresh_token: str, scope: str = "orders:read") -> Tokens:
    rec = REFRESH.get(h(refresh_token))
    if not rec or rec["exp"] < datetime.now(timezone.utc):
        raise HTTPException(401, "Invalid refresh token")
    if rec["used"]:                                     # reuse → theft signal
        for r in REFRESH.values():
            if r["family"] == rec["family"]:
                r["used"] = True
        raise HTTPException(401, "Refresh token reuse detected; please log in again")
    rec["used"] = True                                  # rotate
    user = next(u for u in USERS.values() if u["id"] == rec["user"])
    scopes = [s for s in scope.split() if s in user["perms"]]
    return Tokens(access_token=access_token(user, scopes), refresh_token=new_refresh(user["id"], rec["family"]))

def get_current_user(security_scopes: SecurityScopes, token: Annotated[str, Depends(oauth2_scheme)]) -> dict:
    challenge = f'Bearer scope="{security_scopes.scope_str}"' if security_scopes.scopes else "Bearer"
    try:
        claims = jwt.decode(token, SECRET, algorithms=[ALG], options={"require": ["exp", "sub"]})
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Could not validate credentials", headers={"WWW-Authenticate": challenge})
    user = next((u for u in USERS.values() if str(u["id"]) == claims["sub"]), None)
    if user is None or claims.get("tv") != user["tv"]:              # global logout support
        raise HTTPException(401, "Session ended", headers={"WWW-Authenticate": challenge})
    token_scopes = set(claims.get("scope", "").split())
    for needed in security_scopes.scopes:
        if needed not in token_scopes:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Missing scope {needed}",
                                headers={"WWW-Authenticate": challenge})
    return user

@app.get("/orders")
def list_orders(user: Annotated[dict, Security(get_current_user, scopes=["orders:read"])]) -> list[int]:
    return [101, 102]

@app.post("/orders/{order_id}/refund")
def refund(order_id: int, user: Annotated[dict, Security(get_current_user, scopes=["orders:refund"])]) -> dict:
    return {"refunded": order_id}

@app.post("/auth/logout-everywhere")
def logout_all(user: Annotated[dict, Security(get_current_user)]) -> dict:
    user["tv"] += 1                                     # old access tokens now rejected
    for r in REFRESH.values():
        if r["user"] == user["id"]:
            r["used"] = True
    return {"ok": True}` },
  quiz: [
    ['A token has scope `orders:read`, and the user also has refund permission. Can the token refund?', ['Yes', 'No: effective rights are user permissions ∩ token scopes', 'Only on weekends'], 1, 'Scopes restrict the token.'],
    ['Why are refresh tokens stored (hashed) server-side?', ['To make them faster', 'So they can be revoked and reuse can be detected', 'JWT requires it'], 1, 'That is what makes long-lived credentials controllable.'],
    ['A refresh token that was already rotated is presented again. What should happen?', ['Issue new tokens', 'Revoke the whole token family and require login', 'Ignore it'], 1, 'Reuse means a copy exists somewhere else.'],
  ],
},

'api-keys': {
  min: 15,
  learn: ['Know when API keys fit better than user tokens', 'Generate keys with a prefix and enough entropy', 'Store only hashed keys and look them up efficiently', 'Authenticate with APIKeyHeader in FastAPI', 'Scope, rotate, expire and revoke keys', 'Track usage and limit per key'],
  met: ['Keys readable in DB', 'Keys per partner', 'Rotation downtime', 'Leak detection'],
  nodes: {
    partner: { k: 'user', x: 100, y: 110, n: 2, l: 'Partner server', sub: 'nightly sync' },
    hdr: { x: 400, y: 110, l: 'APIKeyHeader', i: 'key', sub: 'X-API-Key: rw_live_…', w: 220 },
    lookup: { x: 720, y: 110, l: 'lookup by prefix', i: 'search', sub: 'compare sha256', w: 210 },
    keys: { k: 'db', x: 720, y: 290, l: 'api_keys', i: 'db', sub: 'prefix, hash, scopes, expires', w: 240 },
    ep: { x: 400, y: 290, l: 'GET /v1/catalog/export', i: 'code', sub: 'scope catalog:read', w: 230 },
    scanner: { x: 140, y: 310, l: 'Secret scanner', i: 'eye', sub: 'GitHub, CI', w: 180 },
    note: { k: 'text', x: 460, y: 440, w: 640, l: 'KEY', t: '—' },
  },
  steps: [
    { tag: 'SETUP', n: 'Machines, not people', h: 'A partner’s server needs access',
      p: ['A logistics partner syncs the catalogue every night from their server. There is no human to type a password, no browser for an OAuth redirect, and the integration must run for months. The first attempt: Mei created a user account for “partner-bot” and gave them its password. When the partner’s developer left, nobody knew who still had it.', 'For server-to-server integrations, **API keys** are the pragmatic tool: a long random secret identifying an application, managed separately from human accounts.'],
      c: ['key', 'API keys identify an *application or integration*, not a person. Manage them as their own resource.'],
      show: ['partner', 'ep', 'note'], o: { ep: { s: 'hot', sub: 'shared bot password' }, note: { t: 'partner-bot / Summer2024!  (in a wiki page, two people left since)' } }, f: [['partner', 'ep', 'bad', 'bot password']], m: ['?', '!1 shared', '!yes', '!no'] },
    { tag: 'SOLUTION', n: 'Generate', h: 'Generating good keys',
      p: ['Generate with a CSPRNG: `secrets.token_urlsafe(32)` (256 bits). Prefix it with something recognisable: `rw_live_` + a short public id + `_` + the secret, e.g. `rw_live_k7Q2_9fT...`. The prefix tells humans and **secret scanners** (GitHub secret scanning, gitleaks) what it is, distinguishes live from test keys, and the public id lets you find the row without scanning all hashes.', 'Show the full key **once**, at creation. After that, the UI shows only the prefix and last four characters.'],
      c: ['tip', 'Recognisable prefixes let secret scanners catch keys pushed to public repositories.'],
      add: ['hdr'], o: { hdr: { s: 'good' }, note: { t: 'rw_live_k7Q2_9fT3vY…  → shown once · listed as rw_live_k7Q2…aZ4c' } } },
    { tag: 'SOLUTION', n: 'Store hashed', h: 'Store only a hash',
      p: ['Treat keys like passwords: store `sha256(key)` (a fast hash is fine here because keys have 256 bits of entropy and cannot be brute-forced), with columns `public_id`, `key_hash`, `name`, `owner`, `scopes`, `created_at`, `expires_at`, `last_used_at`, `revoked_at`. A database leak then reveals no usable keys.', 'On each request: parse the public id from the key, load that row, compute the hash and compare with `secrets.compare_digest` to avoid timing differences, then check expiry and revocation.'],
      c: ['key', 'High-entropy keys: a fast SHA-256 hash suffices. Human passwords: slow Argon2. Know which you have.'],
      add: ['lookup', 'keys'], o: { keys: { s: 'good', sub: 'k7Q2 | sha256 | catalog:read' }, note: { t: 'public_id=k7Q2 · key_hash=3f1a… · scopes={catalog:read} · expires 2027-01-01' } }, f: [['hdr', 'lookup', 'good', 'public id'], ['lookup', 'keys', 'good', 'row + compare']], d: ['+ DB leak exposes no usable keys', '+ Constant-time comparison'], m: ['+0', '1 shared', 'yes', 'no'] },
    { tag: 'SOLUTION', n: 'APIKeyHeader', h: 'Authenticate with APIKeyHeader',
      p: ['`api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)` extracts the header and documents the scheme in OpenAPI (with an Authorize button). A dependency `def get_client(key: str | None = Security(api_key_header), db: DB) -> ApiClient` performs the lookup and raises 401 if missing or invalid, 403 if the key lacks the needed scope.', 'Use a header, never a query parameter: URLs are logged by proxies, browsers and analytics, which is how keys leak.'],
      c: ['warn', 'Never accept API keys in query strings; they end up in access logs.'],
      add: ['ep'], o: { ep: { s: 'good', sub: 'ApiClient with catalog:read' }, partner: { s: 'good' }, note: { t: 'GET /v1/catalog/export  X-API-Key: rw_live_k7Q2_9fT3… → 200' } }, f: [['partner', 'hdr', 'acc2', 'X-API-Key'], ['hdr', 'lookup', 'good', ''], ['lookup', 'keys', 'good', ''], ['lookup', 'ep', 'good', 'ApiClient']], m: ['0', '+1 per partner', 'yes', 'no'] },
    { tag: 'SOLUTION', n: 'Scope & limit', h: 'Scopes, limits and usage per key',
      p: ['Each key gets only the scopes its integration needs (`catalog:read`), optionally an IP allow-list, its own rate limit and an expiry. Record `last_used_at` (throttled, e.g. at most once a minute) and per-key request counts: you can see which integrations are active, which keys are unused (revoke them), and who is responsible for a traffic spike.', 'One key per integration per environment. Never share keys between partners: you could not revoke one without breaking the other.'],
      c: ['tip', 'Unused for 90 days? Revoke it. Every key should have an owner and a purpose.'],
      o: { keys: { sub: 'scopes, limit 600/min, last used 2 h ago' }, note: { t: 'key k7Q2 · owner logistics-co · catalog:read · 600 req/min · expires 2027-01-01' } } },
    { tag: 'SOLUTION', n: 'Rotation', h: 'Rotation without downtime',
      p: ['Allow **two active keys** per integration. To rotate: create a new key, give it to the partner, they deploy it, you see traffic on the new key (`last_used_at`), then revoke the old one. No moment where the partner has no valid key.', 'Expiry dates force this to happen regularly rather than only after a leak, and the process is then routine when a leak does happen.'],
      c: ['key', 'Support overlapping keys so rotation never requires a synchronized switch.'],
      o: { keys: { sub: 'k7Q2 (old) + m3Xp (new) both active' }, note: { t: 'create m3Xp → partner deploys → traffic on m3Xp → revoke k7Q2' } }, m: ['0', '1 per partner', '+none', 'no'] },
    { tag: 'CASE', n: 'Leak', h: 'Case: a key pushed to a public repo',
      p: ['A partner developer commits a config file with the live key to a public GitHub repository. Because the key has the `rw_live_` prefix, the secret scanner detects it within minutes and alerts you (secret scanning partner programmes can even notify the issuer automatically). You revoke the key, the partner rotates to their second key, and you review the access logs of the leaked key since the commit time.', 'Without a prefix, hashed storage, scoping and per-key logs, the same incident would mean “change everything and hope”.'],
      c: ['tip', 'Have a written playbook: revoke, rotate, review usage since exposure, notify.'],
      add: ['scanner'], o: { scanner: { s: 'good', sub: 'rw_live_ detected' }, keys: { sub: 'k7Q2 revoked' }, note: { t: '14:02 pushed · 14:05 scanner alert · 14:09 revoked · logs reviewed: no misuse' } }, f: [['scanner', 'keys', 'good', 'revoke']], m: ['0', '1 per partner', 'none', '+minutes'] },
    { tag: 'TRADE-OFF', n: 'Keys vs OAuth', h: 'Trade-off: API keys or OAuth client credentials?',
      p: ['API keys are simple: one header, easy for partners. But they are long-lived bearer secrets sent on every request. The OAuth2 **client credentials** flow exchanges a client id and secret for short-lived access tokens, so the long-lived secret is sent only to the token endpoint, and the API sees standard JWTs with scopes.', 'For a handful of partners, well-managed API keys are fine. For many integrations, or if you already run an identity provider, client credentials are the stronger standard.'],
      c: ['key', 'API keys: simple and fine when managed well. Client credentials: short-lived tokens, better at scale.'],
      o: { note: { t: 'API key → every request · client credentials → secret to /token only, short JWT to the API' } } },
    { tag: 'RECAP', n: 'Recap', h: 'Recap: API keys',
      table: [['Practice', 'Why'], ['`secrets.token_urlsafe(32)` + prefix', 'Entropy + recognisable for scanners'], ['Show once', 'Nobody can recover it later'], ['Store SHA-256 hash', 'DB leak reveals nothing usable'], ['Lookup by public id', 'Fast, constant-time compare'], ['`APIKeyHeader`', 'Header only, documented'], ['Scopes, limits, expiry', 'Least privilege, routine rotation'], ['Two active keys', 'Zero-downtime rotation'], ['Usage logs', 'Ownership and incident response']],
      c: ['tip', 'Next module: API security beyond authentication.'],
      o: { note: { t: 'One owned, scoped, hashed, rotatable key per integration.' } }, m: ['0', '1 per partner', 'none', 'minutes'] },
  ],
  code: { title: 'PYTHON', src: `import hashlib
import secrets
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Security, status
from fastapi.security import APIKeyHeader

PREFIX = "rw_live_"

@dataclass
class ApiKey:
    public_id: str
    key_hash: str
    name: str
    scopes: set[str]
    expires_at: datetime
    revoked_at: datetime | None = None
    last_used_at: datetime | None = None
    uses: int = 0

KEYS: dict[str, ApiKey] = {}               # public_id → row (a table in real life)

def sha256(s: str) -> str:
    return hashlib.sha256(s.encode()).hexdigest()

def create_key(name: str, scopes: set[str], days: int = 365) -> str:
    public_id = secrets.token_hex(3)
    raw = f"{PREFIX}{public_id}_{secrets.token_urlsafe(32)}"
    KEYS[public_id] = ApiKey(public_id, sha256(raw), name, scopes,
                             datetime.now(timezone.utc) + timedelta(days=days))
    return raw                              # show ONCE

api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)
UNAUTH = HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or missing API key")

def get_api_key(raw: Annotated[str | None, Security(api_key_header)]) -> ApiKey:
    if not raw or not raw.startswith(PREFIX):
        raise UNAUTH
    public_id = raw[len(PREFIX):].split("_", 1)[0]
    row = KEYS.get(public_id)
    if row is None or not secrets.compare_digest(row.key_hash, sha256(raw)):
        raise UNAUTH
    now = datetime.now(timezone.utc)
    if row.revoked_at or row.expires_at < now:
        raise UNAUTH
    row.uses += 1
    if not row.last_used_at or now - row.last_used_at > timedelta(minutes=1):
        row.last_used_at = now               # throttled write
    return row

class RequireScope:
    def __init__(self, scope: str):
        self.scope = scope
    def __call__(self, key: Annotated[ApiKey, Depends(get_api_key)]) -> ApiKey:
        if self.scope not in key.scopes:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Key lacks scope {self.scope}")
        return key

app = FastAPI()

@app.get("/v1/catalog/export")
def export(key: Annotated[ApiKey, Depends(RequireScope("catalog:read"))]) -> dict:
    return {"client": key.name, "items": [{"sku": "DSK-0001"}]}

@app.post("/admin/keys/{public_id}/revoke", status_code=204)
def revoke(public_id: str) -> None:          # protect with admin auth in real code
    if public_id in KEYS:
        KEYS[public_id].revoked_at = datetime.now(timezone.utc)

if __name__ == "__main__":
    print("new key for logistics-co:", create_key("logistics-co", {"catalog:read"}))
# curl localhost:8000/v1/catalog/export -H "X-API-Key: rw_live_…"` },
  quiz: [
    ['Why is a fast SHA-256 hash acceptable for API keys but not for passwords?', ['SHA-256 is slow', 'Random 256-bit keys cannot be brute-forced, unlike human-chosen passwords', 'API keys are less important'], 1, 'The entropy of the secret determines how slow the hash must be.'],
    ['Where should clients send API keys?', ['In the query string', 'In a header such as X-API-Key', 'In the URL path'], 1, 'Query strings end up in logs.'],
    ['How do you rotate a partner’s key without downtime?', ['Change it at midnight', 'Allow two active keys, switch, then revoke the old one', 'Disable keys during rotation'], 1, 'Overlapping validity avoids a synchronized switch.'],
  ],
},
};
