import { MODULES, LESSONS, byId, files } from './course.js';
import { Scene } from './scene.js';
import { renderPlayground } from './playground.js';
import { renderLab } from './lab.js';

const $ = (s, r = document) => r.querySelector(s);
const view = $('#view'), side = $('#side');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Code spans are protected first so `*` inside them (cron, globs) is not read as italics.
export const md = s => { const cs = []; return esc(s).replace(/`(.+?)`/g, (_, c) => `\u0000${cs.push(c) - 1}\u0000`).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${cs[i]}</code>`); };
const plain = s => String(s ?? '').replace(/\*\*|`|\*/g, '');

/* ---------- progress ---------- */
const KEY = 'routewise:v1';
const store = JSON.parse(localStorage.getItem(KEY) || '{"done":{}}');
const save = () => localStorage.setItem(KEY, JSON.stringify(store));
const isDone = id => !!store.done[id];

/* ---------- content loading ---------- */
const cache = {};
async function loadFile(f) {
  if (!(f in cache)) {
    try { cache[f] = (await import(`./lessons/${f}.js`)).default; } catch (e) { console.warn('content missing', f); cache[f] = {}; }
  }
  return cache[f];
}
async function loadModule(m) {
  const parts = await Promise.all(files(m).map(loadFile));
  return Object.assign({}, ...parts);
}
async function loadLesson(id) {
  const meta = byId[id]; if (!meta) return null;
  const mod = await loadModule(meta.m);
  return mod[id] ? { ...meta, ...mod[id] } : { ...meta, stub: true };
}

/* ---------- theme ---------- */
const theme = localStorage.getItem('routewise:theme') || 'dark';
document.documentElement.dataset.theme = theme;
$('#themeBtn').onclick = () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t; localStorage.setItem('routewise:theme', t);
};
$('#menuBtn').onclick = () => side.classList.toggle('open');

/* ---------- sidebar ---------- */
let openMods = new Set(JSON.parse(localStorage.getItem('routewise:open') || '["m01"]'));
function renderSide(curId) {
  const cur = byId[curId];
  if (cur) openMods.add(cur.m.id);
  const total = LESSONS.length, done = LESSONS.filter(l => isDone(l.id)).length;
  side.innerHTML = `<div class="side-head">Course <small>${total} lessons</small></div>` +
    MODULES.map((m, i) => {
      const d = m.ls.filter(([id]) => isDone(id)).length;
      const head = m.g !== MODULES[i - 1]?.g ? `<div class="grp">${esc(m.g)}</div>` : '';
      return head + `<div class="mod ${openMods.has(m.id) ? 'open' : ''}" data-m="${m.id}">
        <button class="mod-btn"><span class="car">›</span><span class="dot" style="background:${m.c}"></span>${String(i + 1).padStart(2, '0')}. ${esc(m.t)}<span class="cnt">${d}/${m.ls.length}</span></button>
        <ul>${m.ls.map(([id, t]) => `<li><a href="#/${id}/1" class="${id === curId ? 'on' : ''}"><span class="ck ${isDone(id) ? 'done' : ''}"></span>${esc(t)}</a></li>`).join('')}</ul></div>`;
    }).join('') +
    `<div class="progress-card"><div class="row"><span>PROGRESS</span><span>${done} / ${total}</span></div><div class="bar"><i style="width:${done / total * 100}%"></i></div></div>`;
  side.querySelectorAll('.mod-btn').forEach(b => b.onclick = () => {
    const m = b.parentElement; m.classList.toggle('open');
    m.classList.contains('open') ? openMods.add(m.dataset.m) : openMods.delete(m.dataset.m);
    localStorage.setItem('routewise:open', JSON.stringify([...openMods]));
  });
  side.querySelectorAll('a').forEach(a => a.addEventListener('click', () => side.classList.remove('open')));
}

/* ---------- step state (inherits from previous steps) ---------- */
function stateAt(L, idx) {
  let st = { show: Object.keys(L.nodes || {}), n: {}, f: [], m: [] };
  for (let i = 0; i <= idx; i++) {
    const s = L.steps[i];
    if (s.show) st.show = s.show;
    if (s.add) st.show = [...new Set([...st.show, ...s.add])];
    if (s.hide) st.show = st.show.filter(x => !s.hide.includes(x));
    if (s.o) { st.n = { ...st.n }; for (const k in s.o) st.n[k] = s.o[k] === null ? {} : { ...(st.n[k] || {}), ...s.o[k] }; }
    if (s.f) st.f = s.f;
    if (s.m) st.m = s.m;
  }
  return st;
}

/* ---------- lesson view ---------- */
let scene = null, curL = null, curIdx = 0, paused = false;

function lessonShell(L) {
  const crumb = `${String(L.mi + 1).padStart(2, '0')}. ${esc(L.m.t)} / Lesson ${L.li + 1} of ${L.m.ls.length}`;
  return `<div class="lesson">
    <div class="lesson-main">
      <div class="lhead"><div><div class="crumb">${crumb}</div><h1>${esc(L.t)}</h1><p>${esc(L.sub)}</p></div>
        <div class="badges"><span class="badge">⏱ ${L.min || 10} min</span><span class="badge lv">${esc(L.lv || L.m.lv)}</span><span class="badge st">${L.steps.length} steps</span></div></div>
      <div class="card stage" id="stage">
        <div class="stage-top"><div class="metrics" id="metrics"></div>
          <div class="stage-ctl">${L.code ? '<button class="btn" id="codeBtn">&lt;/&gt; Build it</button>' : ''}<button class="btn" id="replayBtn">↻ Replay</button><button class="btn" id="pauseBtn">❚❚ Pause</button></div></div>
        <div class="svgwrap"><svg id="svg"></svg></div>
        <div class="legend"><span><i style="background:var(--acc)"></i>data flow</span><span><i style="background:var(--warn)"></i>busy</span><span><i style="background:var(--bad)"></i>failure</span><span><i style="background:var(--acc2)"></i>request</span></div>
        ${L.code ? `<div class="codeview"><h4>BUILD IT · ${esc(L.code.title || 'PYTHON')}</h4><pre>${hl(L.code.src)}</pre></div>` : ''}
      </div>
      <div class="card timeline"><div class="tl-head"><span>IN THIS LESSON</span><span id="tlCount"></span></div><div class="tl" id="tl">
        ${L.steps.map((s, i) => `<button data-i="${i}"><span class="n">${i + 1}</span><span class="t">${esc(s.n)}</span></button>`).join('')}</div></div>
    </div>
    <div class="rcol">
      <div class="card step" id="stepPanel"></div>
      <div class="card learn"><h3>YOU'LL LEARN</h3><ul id="learnList">${(L.learn || []).map(x => `<li><i>✓</i><span>${md(x)}</span></li>`).join('')}</ul></div>
      ${L.quiz?.length ? `<div class="card quiz" id="quiz"><h3>CHECK YOURSELF</h3>${L.quiz.map((q, qi) => `<div class="q" data-q="${qi}"><p>${md(q[0])}</p>${q[1].map((o, oi) => `<button data-o="${oi}">${md(o)}</button>`).join('')}<div class="why" hidden>${md(q[3] || '')}</div></div>`).join('')}</div>` : ''}
    </div></div>`;
}

function hl(src) {
  return esc(src).split('\n').map(line => {
    const ci = line.indexOf('#');
    let code = ci >= 0 ? line.slice(0, ci) : line, cm = ci >= 0 ? line.slice(ci) : '';
    code = code.replace(/(&quot;.*?&quot;|'.*?')/g, '<span class="str">$1</span>')
      .replace(/\b(from|import|def|return|class|async|await|for|in|if|else|with|as|lambda|None|True|False|while|yield)\b/g, '<span class="kw">$1</span>');
    return code + (cm ? `<span class="cm">${cm}</span>` : '');
  }).join('\n');
}

function renderStep(instantPrev = false) {
  const L = curL, i = curIdx, s = L.steps[i];
  const st = stateAt(L, i);
  if (instantPrev && i > 0) scene.render(L.nodes, stateAt(L, i - 1), true);
  requestAnimationFrame(() => scene.render(L.nodes, st));
  // metrics
  const mEl = $('#metrics'), old = mEl.dataset.vals ? JSON.parse(mEl.dataset.vals) : [];
  mEl.innerHTML = (L.met || []).map((lab, k) => {
    let v = st.m[k] ?? '–', cls = '';
    if (String(v)[0] === '!') { cls = 'bad'; v = v.slice(1); } else if (String(v)[0] === '+') { cls = 'good'; v = v.slice(1); }
    const fl = old.length && old[k] !== st.m[k] ? ' flash' : '';
    return `<div class="metric ${cls}${fl}"><small>${esc(lab)}</small><b>${esc(v)}</b></div>`;
  }).join('');
  mEl.dataset.vals = JSON.stringify(st.m);
  // timeline
  $('#tl').querySelectorAll('button').forEach((b, k) => b.className = k < i ? 'past' : k === i ? 'cur' : '');
  $('#tlCount').textContent = `Step ${i + 1} of ${L.steps.length}`;
  // learn checklist
  const items = $('#learnList').children, n = items.length;
  [...items].forEach((li, k) => li.classList.toggle('ok', i >= Math.ceil((k + 1) * (L.steps.length - 1) / n)));
  // panel
  const next = L.steps[i + 1], nextLesson = LESSONS[LESSONS.findIndex(x => x.id === L.id) + 1];
  const callIco = { key: '✦', warn: '!', tip: '✓' }, callName = { key: 'KEY IDEA', warn: 'WATCH OUT', tip: 'GOOD TO KNOW' };
  const ch = (s.d || []).map(x => { const t = x[0], cls = t === '+' ? 'p' : t === '-' ? 'm' : 'c'; return `<li class="${cls}"><i>${t === '-' ? '−' : t}</i><span>${md(x.slice(1).trim())}</span></li>`; }).join('');
  $('#stepPanel').innerHTML = `
    <div class="step-top"><span>STEP ${i + 1} / ${L.steps.length}</span><span class="tag ${s.tag}">${s.tag}</span></div>
    <h2>${md(s.h)}</h2>
    ${(s.p || []).filter(Boolean).map(p => `<p>${md(p)}</p>`).join('')}
    ${s.table ? `<table class="rtable"><tr>${s.table[0].map(h => `<th>${md(h)}</th>`).join('')}</tr>${s.table.slice(1).map(r => `<tr>${r.map(c => `<td>${md(c)}</td>`).join('')}</tr>`).join('')}</table>` : ''}
    ${s.notes ? `<div class="foot">${s.notes.map(md).join('<br>')}</div>` : ''}
    ${s.c ? `<div class="callout ${s.c[0]}"><span class="ci">${callIco[s.c[0]]}</span><div><small>${callName[s.c[0]]}</small>${md(s.c[1])}</div></div>` : ''}
    ${ch ? `<div class="changed"><small>WHAT CHANGED</small><ul>${ch}</ul></div>` : ''}
    <div class="step-nav"><button class="btn" id="backBtn" ${i === 0 ? 'disabled' : ''}>← Back</button>
      <button class="btn primary" id="nextBtn">${next ? `Next: ${esc(next.n)}` : nextLesson ? `Next lesson: ${esc(nextLesson.t)}` : 'Finish course'} <span>→</span></button></div>
    <div class="hint">← → step · R replay · Space pause</div>`;
  $('#backBtn').onclick = () => go(i - 1);
  $('#nextBtn').onclick = () => next ? go(i + 1) : (location.hash = nextLesson ? `#/${nextLesson.id}/1` : '#/');
  if (i === L.steps.length - 1 && !isDone(L.id)) { store.done[L.id] = Date.now(); save(); renderSide(L.id); }
}

function go(i) {
  if (!curL || i < 0 || i >= curL.steps.length) return;
  history.replaceState(null, '', `#/${curL.id}/${i + 1}`);
  curIdx = i; renderStep();
}

function renderStub(L) {
  view.innerHTML = `<div class="page"><div class="crumb">${String(L.mi + 1).padStart(2, '0')}. ${esc(L.m.t)} / Lesson ${L.li + 1}</div>
    <h1 style="font-size:30px;margin:6px 0">${esc(L.t)}</h1><p class="note">${esc(L.sub)}</p>
    <div class="card" style="padding:18px;margin-top:16px"><b>This lesson's interactive walkthrough is being written.</b><p class="note">Every lesson in the course gets the same step-by-step treatment. Meanwhile, continue with the other lessons in this module.</p>
    <p>${L.m.ls.map(([id, t]) => `<a class="btn" style="margin:3px" href="#/${id}/1">${esc(t)}</a>`).join('')}</p></div></div>`;
}

async function showLesson(id, step) {
  const L = await loadLesson(id);
  if (!L) return showHome();
  renderSide(id);
  if (L.stub || !L.steps) return renderStub(L);
  curL = L; curIdx = Math.min(Math.max(0, step - 1), L.steps.length - 1); paused = false;
  view.innerHTML = lessonShell(L);
  view.scrollTop = 0;
  scene = new Scene($('#svg'));
  scene.render(L.nodes, stateAt(L, Math.max(0, curIdx - 1)), true);
  renderStep();
  $('#tl').onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); };
  $('#replayBtn').onclick = replay;
  $('#pauseBtn').onclick = togglePause;
  const cb = $('#codeBtn'); if (cb) cb.onclick = () => { $('#stage').classList.toggle('code'); cb.classList.toggle('on'); };
  const quiz = $('#quiz');
  if (quiz) quiz.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const q = b.closest('.q'), ans = L.quiz[+q.dataset.q][2];
    q.querySelectorAll('button').forEach((x, k) => { x.classList.remove('right', 'wrong'); if (k === ans) x.classList.add('right'); });
    if (+b.dataset.o !== ans) b.classList.add('wrong');
    q.querySelector('.why').hidden = false;
  };
}
function replay() { if (curL) renderStep(true); }
function togglePause() {
  if (!scene) return; paused = !paused;
  paused ? scene.svg.pauseAnimations() : scene.svg.unpauseAnimations();
  $('#pauseBtn').innerHTML = paused ? '▶ Play' : '❚❚ Pause';
}

/* ---------- home ---------- */
function showHome() {
  curL = null; renderSide(null);
  const done = LESSONS.filter(l => isDone(l.id)).length;
  const nextL = LESSONS.find(l => !isDone(l.id)) || LESSONS[0];
  view.innerHTML = `<div class="page">
    <div class="hero"><div><div class="crumb">INTERACTIVE COURSE · ${MODULES.length} MODULES · ${LESSONS.length} LESSONS</div>
      <h1>Learn FastAPI<br><em>one request at a time.</em></h1>
      <p>Every concept, from type hints and Pydantic to dependency injection, databases, auth, testing and deployment, is a short animated story: a setup, a problem, a fix, the trade-off, and a recap. Watch a request fail, then watch it get fixed.</p>
      <div class="cta"><a class="btn primary" href="#/${nextL.id}/1">${done ? 'Continue' : 'Start learning'}: ${esc(nextL.t)} →</a><a class="btn" href="#/cheatsheets">Cheatsheets</a></div></div>
      <div class="stats"><div><b>${LESSONS.length}</b><small>lessons</small></div><div><b>${done}</b><small>completed</small></div><div><b>${MODULES.length}</b><small>modules</small></div></div></div>
    ${[...new Set(MODULES.map(m => m.g))].map(g => `<div class="section-title">${esc(g.toUpperCase())}</div>
    <div class="grid">${MODULES.map((m, i) => m.g !== g ? '' : `<div class="card mcard"><div class="hd"><span class="num">MODULE ${String(i + 1).padStart(2, '0')}</span><span class="badge" style="border-color:${m.c};color:${m.c}">${m.lv}</span></div>
      <h3>${esc(m.t)}</h3><p>${esc(m.d)}</p><ol>${m.ls.map(([id, t]) => `<li class="${isDone(id) ? 'done' : ''}"><a href="#/${id}/1">${esc(t)}</a></li>`).join('')}</ol></div>`).join('')}</div>`).join('')}</div>`;
}

/* ---------- cheatsheets (built from lesson content) ---------- */
async function showCheats(mid) {
  curL = null; renderSide(null);
  const m = MODULES.find(x => x.id === mid) || MODULES[0];
  const content = await loadModule(m);
  view.innerHTML = `<div class="page"><h1 style="font-size:30px">Cheatsheets</h1><p class="note">One page per module, built from the key ideas in each lesson. Use your browser's print option to save as PDF.</p>
    <div class="chips">${MODULES.map(x => `<a href="#/cheatsheets/${x.id}" class="${x.id === m.id ? 'on' : ''}">${esc(x.t)}</a>`).join('')}</div>
    <div class="card cheat"><h2>${esc(m.t)}</h2><div class="sub">${esc(m.d)}</div><div class="cheat-grid">
    ${m.ls.map(([id, t, sub]) => {
      const L = content[id];
      const pts = L ? (L.cheat || L.steps.filter(s => s.c).map(s => s.c[1])) : [];
      return `<div class="cheat-item"><h4><a href="#/${id}/1">${esc(t)}</a></h4><p>${esc(sub)}</p><ul>${pts.map(p => `<li>${md(p)}</li>`).join('')}</ul></div>`;
    }).join('')}</div></div></div>`;
}

/* ---------- search ---------- */
const pop = $('#searchPop'), input = $('#searchInput'), results = $('#searchResults');
let sel = 0;
function openSearch() { pop.hidden = false; input.value = ''; doSearch(); input.focus(); }
function closeSearch() { pop.hidden = true; }
function doSearch() {
  const q = input.value.trim().toLowerCase();
  const hits = LESSONS.filter(l => !q || (l.t + ' ' + l.sub + ' ' + l.m.t).toLowerCase().includes(q)).slice(0, 30);
  sel = 0;
  results.innerHTML = hits.map((l, i) => `<a href="#/${l.id}/1" class="${i ? '' : 'sel'}">${esc(l.t)}<small>${esc(l.m.t)} · ${esc(l.sub)}</small></a>`).join('') || '<div style="padding:14px" class="note">No matches</div>';
}
$('#searchBtn').onclick = openSearch;
pop.onclick = e => { if (e.target === pop || e.target.closest('a')) closeSearch(); };
input.oninput = doSearch;
input.onkeydown = e => {
  const as = results.querySelectorAll('a');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length; as.forEach((a, i) => a.classList.toggle('sel', i === sel)); as[sel]?.scrollIntoView({ block: 'nearest' }); }
  if (e.key === 'Enter' && as[sel]) { location.hash = as[sel].getAttribute('href'); closeSearch(); }
  if (e.key === 'Escape') closeSearch();
};

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
  if (!pop.hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
  if (!curL) return;
  if (e.key === 'ArrowRight') go(curIdx + 1);
  else if (e.key === 'ArrowLeft') go(curIdx - 1);
  else if (e.key.toLowerCase() === 'r') replay();
  else if (e.key === ' ') { e.preventDefault(); togglePause(); }
});

/* ---------- router ---------- */
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const tab = parts[0] === 'playground' || parts[0] === 'lab' || parts[0] === 'cheatsheets' ? parts[0] : 'learn';
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  side.classList.remove('open');
  if (parts[0] === 'playground') { curL = null; renderSide(null); renderPlayground(view, parts[1]); }
  else if (parts[0] === 'lab') { curL = null; renderSide(null); renderLab(view); }
  else if (parts[0] === 'cheatsheets') showCheats(parts[1]);
  else if (parts[0] && byId[parts[0]]) {
    if (curL && curL.id === parts[0]) { const i = (+parts[1] || 1) - 1; if (i !== curIdx) { curIdx = Math.min(i, curL.steps.length - 1); renderStep(); } }
    else showLesson(parts[0], +parts[1] || 1);
  } else showHome();
}
window.addEventListener('hashchange', route);
route();
