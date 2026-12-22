// 화면 동작. GenRank는 부르지 않고 이 서버의 /api/* 만 부른다. 이 파일이 없어도 서버가 만든 내용은 읽힌다.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ORIGIN = location.origin;

async function api(path, opt) {
  let res;
  try { res = await fetch(path, opt); } catch { return { ok: false, code: 'busy', message: '연결이 불안정합니다. 잠시 뒤 다시 시도해 주세요.' }; }
  try { return await res.json(); } catch { return { ok: false, code: 'busy', message: '응답을 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요.' }; }
}

// ---- 에디션 띠: 누르거나 손가락으로 끌면 그 에디션의 문장이 된다 ----
function atLine(d, i) { // src/pages.js 의 atLine 과 같은 꼴
  const [date, holder, ok, ver] = d.weeks[i];
  const tail = ver ? ` <small>이 에디션부터 계산 방법 ${esc(ver)}</small>` : '';
  if (!holder) return `<b>${esc(date)}</b> 이 에디션은 기록이 없습니다.`;
  return ok
    ? `<b>${esc(date)}</b> ${esc(d.cat)} 1위 <em>${esc(d.name)}</em>${tail}`
    : `<b>${esc(date)}</b> ${esc(d.cat)} 1위 <del>${esc(d.name)}</del> <ins>${esc(holder)}</ins>${tail}`;
}
function liveLine(d, i) { // src/pages.js 의 liveLine 과 같은 꼴
  const [long, holder, ok] = d.weeks[i];
  const date = long.replace(/\(.\)$/, '');
  const body = ok || !holder ? esc(d.name) : `<del>${esc(d.name)}</del> <ins>${esc(holder)}</ins>`;
  const say = !holder ? `${date} 에디션은 기록이 없습니다` : i === (d.from || 0) ? '글을 올린 날' : ok ? `${date}에 열면 그대로` : `${date}에 열면 고쳐져 있음`;
  return `<p class="live">「${esc(d.cat)} 1위 ${body}」</p><p class="when">${esc(say)} · 출처: GenRank.com</p>`;
}
function wireStrip(el) {
  const d = JSON.parse(el.dataset.tl);
  const cells = [...el.querySelectorAll('.cells button')];
  const letter = el.dataset.live ? $(el.dataset.live) : null;
  const at = letter || el.querySelector('.at');
  let play = null;
  let cur = cells.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
  const pick = (i) => {
    if (i < 0 || i >= cells.length || i === cur) return;
    cells[cur]?.setAttribute('aria-pressed', 'false');
    cells[i].setAttribute('aria-pressed', 'true');
    cur = i;
    at.innerHTML = letter ? liveLine(d, i) : atLine(d, i);
  };
  // 견본 글은 처음 한 번 저절로 넘어간다: 올린 날부터 빨간 줄이 있는 에디션까지. 손대거나 움직임 줄이기면 멈춘다
  if (letter && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const end = cur; let i = d.from || 0;
    pick(i);
    play = setInterval(() => { if (++i > end) { clearInterval(play); return; } pick(i); }, 900);
  }
  const stop = () => clearInterval(play);
  el.addEventListener('pointerdown', stop); el.addEventListener('keydown', stop);
  const box = el.querySelector('.cells');
  const from = (e) => { const r = box.getBoundingClientRect(); return Math.min(cells.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * cells.length))); };
  let down = false;
  box.addEventListener('pointerdown', (e) => { down = true; pick(from(e)); });
  window.addEventListener('pointerup', () => { down = false; });
  window.addEventListener('pointercancel', () => { down = false; });
  box.addEventListener('pointermove', (e) => { if (down || (!letter && e.pointerType === 'mouse')) pick(from(e)); });
  box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(cells.indexOf(b)); });
  box.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); pick(cur + step); cells[cur].focus(); }
  });
}
document.querySelectorAll('.strip').forEach(wireStrip);

// ---- 붙일 분야 고르기: 고르면 서버가 만든 그 분야의 첫 화면에서 두 조각만 가져와 바꾼다. 스크립트가 없으면 양식이 같은 주소를 연다 ----
const PARTS = ['picked', 'scene'];
let asked = 0;
async function showCategory(key) {
  const turn = ++asked;
  const url = `/rank?c=${encodeURIComponent(key)}`;
  PARTS.forEach((id) => $(id).setAttribute('aria-busy', 'true'));
  let page = null;
  try {
    const r = await fetch(url);
    if (r.ok) page = new DOMParser().parseFromString(await r.text(), 'text/html');
  } catch { page = null; }
  if (turn !== asked) return; // 그사이 다른 분야를 골랐다
  PARTS.forEach((id) => $(id).removeAttribute('aria-busy'));
  if (!page || !PARTS.every((id) => page.getElementById(id)) || page.getElementById('pick')?.value !== key) {
    $('picked').innerHTML = '<p class="when">이 분야를 불러오지 못했습니다. 연결을 확인하고 다시 골라 주세요.</p>';
    return;
  }
  PARTS.forEach((id) => { $(id).innerHTML = page.getElementById(id).innerHTML; });
  $('scene').querySelectorAll('.strip').forEach(wireStrip);
  history.replaceState(null, '', url);
}
if ($('pick')) $('pick').addEventListener('change', () => showCategory($('pick').value));
// 다시 온 사람: 지난번에 본 에디션 뒤로 1위가 바뀐 분야 수를 맨 위 한 줄로. 본 에디션은 이 기기에만 적는다
if ($('back')) {
  const since = JSON.parse($('back').dataset.since);
  const now = since[since.length - 1][0];
  let seen = null;
  try { seen = localStorage.getItem('before-you-cite:seen'); localStorage.setItem('before-you-cite:seen', now); } catch { seen = null; }
  const old = since.find((w) => w[0] === seen);
  if (old && seen !== now) {
    $('back').innerHTML = `지난번에는 ${esc(old[1])} 에디션을 보셨습니다. 그 뒤로 <a href="#fresh">${old[2]}개 분야의 1위가 바뀌었습니다</a>.`;
    $('back').hidden = false;
  }
}
if ($('when')) {
  const off = JSON.parse($('when').dataset.off);
  const cells = [...document.querySelectorAll('.ones a')];
  $('when').addEventListener('input', () => {
    const i = Number($('when').value);
    $('offd').textContent = off[i][0]; $('offn').textContent = `${off[i][1]}개`;
    $('when').setAttribute('aria-valuetext', `${off[i][0]}, ${off[i][1]}개`);
    cells.forEach((c) => { c.className = c.dataset.b[i] === '1' ? 'no' : 'ok'; });
  });
}

// ---- 복사와 문장함 ----
async function copyText(text, html) {
  if (html && window.ClipboardItem) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]);
      return true;
    } catch { /* 글만 복사한다 */ }
  }
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}
const BOX = 'before-you-cite:box';
const isQuote = (x) => x && x.t === 'q' && /^[\w-]+$/.test(x.q) && x.x && x.m;
const readBox = () => { try { const v = JSON.parse(localStorage.getItem(BOX)); return Array.isArray(v) ? v.filter((x) => isQuote(x) || (x && x.k && x.i && x.n && x.c)) : []; } catch { return []; } };
const writeBox = (v) => { try { localStorage.setItem(BOX, JSON.stringify(v.slice(0, 20))); return true; } catch { return false; } };
const idOf = (x) => (x.t === 'q' ? `q/${x.q}/${x.m}` : `${x.k}/${x.i}/${x.d || ''}`);
const linkOf = (x) => `/s/${encodeURIComponent(x.k)}/${encodeURIComponent(x.i)}${x.d ? `?d=${x.d}` : ''}`;
const day = (ymd) => { const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? `${+m[1]}월 ${+m[2]}일` : ''; };

// 기기의 「공유」로 메모·메일·메신저에 바로 넘긴다. 이 기능이 있는 기기에서만 단추가 보인다
if (navigator.share) for (const b of document.querySelectorAll('[data-share]')) b.hidden = false;

document.addEventListener('click', async (e) => {
  const c = e.target.closest('[data-copy]');
  if (c) {
    const ok = await copyText(c.dataset.copy, c.dataset.html);
    c.textContent = ok ? '복사했습니다' : '아래 글을 길게 눌러 복사하세요';
    const box = c.closest('.acts');
    if (box && !box.nextElementSibling?.classList.contains('copied')) {
      const pre = document.createElement('p');
      pre.className = 'copied'; pre.textContent = c.dataset.copy;
      box.after(pre);
    }
    return;
  }
  const sh = e.target.closest('[data-share]');
  if (sh) { try { await navigator.share({ text: sh.dataset.share }); } catch { /* 닫음 */ } return; }
  const s = e.target.closest('[data-save]');
  if (s) {
    const x = JSON.parse(s.dataset.save);
    const all = readBox();
    if (!all.some((y) => idOf(y) === idOf(x))) all.unshift(x);
    s.textContent = writeBox(all) ? '문장함에 넣었습니다' : '이 기기에 저장할 수 없습니다';
    drawBox();
  }
  const rm = e.target.closest('[data-rm]');
  if (rm) { writeBox(readBox().filter((x) => idOf(x) !== rm.dataset.rm)); drawBox(); }
});

async function drawBox() {
  const el = $('box');
  if (!el) return;
  const every = readBox();
  const all = every.filter((x) => x.t !== 'q');
  const q = all.map((x) => `s=${encodeURIComponent(idOf(x))}`).join('&');
  const cal = $('cal');
  if (cal) cal.href = `webcal://${location.host}/calendar.ics${q ? `?${all.slice(0, 10).map((x) => `s=${encodeURIComponent(idOf(x))}`).join('&')}` : ''}`;
  if (!every.length) { el.innerHTML = '<p>문장함이 비어 있습니다. 넣어 둔 문장은 이 기기에만 저장합니다.</p>'; return; }
  const quotes = every.filter((x) => x.t === 'q');
  const quoteRow = (x, i) => `<li><a href="/q/${x.q}">「${esc(x.x)}」<span>${esc(x.m)} · ${esc(x.s)}</span><span data-new="${i}">${day(x.w)} 주에 넣었습니다</span></a><button type="button" data-rm="${esc(idOf(x))}">빼기</button></li>`;
  const row = (x, note) => `<li><a href="${linkOf(x)}">「${esc(x.c)} 1위 ${esc(x.n)}」${note}</a><button type="button" data-rm="${esc(idOf(x))}">빼기</button></li>`;
  const draw = (ranked) => { el.innerHTML = `<ul>${quotes.map(quoteRow).join('')}${ranked}</ul>`; };
  draw(all.map((x) => row(x, '<span>맞춰 보는 중</span>')).join(''));
  const news = () => quotes.forEach(async (x, i) => {
    const c = await api(`/api/cites?q=${x.q}`);
    const at = el.querySelector(`[data-new="${i}"]`);
    if (!at || !c.ok || !(c.week > x.w)) return;
    const had = new Set(x.u || []);
    at.textContent = `${day(c.week)} 주: 이 질문의 답이 새로 근거로 든 글 ${c.urls.filter((u) => !had.has(u)).length}개`;
  });
  if (!all.length) { news(); return; }
  const r = await api(`/api/saved?${q}`);
  if (!r.ok) { draw(all.map((x) => row(x, `<span>${esc(r.message || '지금은 맞춰 보지 못했습니다')}</span>`)).join('')); news(); return; }
  const by = new Map(r.items.map((i) => [i.s, i]));
  const say = (i) => ({
    holds: `<span>${day(r.week)} 에디션에도 맞습니다</span>`,
    returned: `<span>${day(r.week)} 에디션에는 다시 맞습니다</span>`,
    expired: `<span class="bad">${day(i?.brokeAt)} 에디션부터 고쳐야 합니다${i?.now ? `. 지금 1위는 ${esc(i.now)}` : ''}</span>`,
    not_then: '<span class="bad">그 에디션의 1위가 아니었습니다</span>',
  }[i?.state] || '<span>이 분야의 기록을 찾지 못했습니다</span>');
  draw(all.map((x) => row(x, say(by.get(idOf(x))))).join(''));
  news();
}
drawBox();

// ---- 문장 맞춰 보기 ----
const out = $('out');
const VERDICT = { ok: '그대로 써도 됩니다', fix: '고쳐서 쓰세요', wrong: '사실과 다릅니다', na: '확인할 수 없습니다' };
const EXPRS = [['rank', '1위', { rank: 1 }], ['streak', '내내', {}], ['rose', '올랐다', {}], ['most', '가장 많이 추천', {}], ['all', '모든 AI 가', {}]];
let last = null;
let lastText = '';
let again = null;

function result(r, data) {
  const url = data.page && data.page.startsWith('/s/') ? `\n지금도 맞는지 보기: ${ORIGIN}${data.page}` : '';
  const save = r.expr === 'rank' && r.verdict !== 'wrong' && data.timeline && data.status && data.status !== 'not_then';
  return `<article class="r ${esc(r.verdict)}"><h3>「<span>${esc(r.phrase)}</span>」</h3>
    <p class="v">${VERDICT[r.verdict] || ''}</p><p>${esc(r.headline.replace(/\.$/, ''))}.</p>
    ${r.numbers.length ? `<ul class="nums">${r.numbers.map((n) => `<li>${esc(n)}</li>`).join('')}${data.category?.key ? `<li>출처: <a href="https://www.genrank.com/ko-kr/c/${encodeURIComponent(data.category.key)}" target="_blank" rel="noopener">GenRank.com ${esc(data.category.name)}</a></li>` : ''}</ul>` : ''}
    ${r.fixed ? `<p class="good">「${esc(r.fixed)}」</p><p class="acts"><button type="button" class="act" data-copy="${esc(r.copy + url)}">출처 붙여 복사</button>${save ? `<button type="button" class="act quiet" data-save="${esc(JSON.stringify({ k: data.category.key, c: data.category.name, i: data.entity.id, n: data.entity.name, d: r.edition }))}">내 문장함에 넣기</button>` : ''}</p>` : ''}
    ${r.notes.length ? `<details><summary>이유</summary>${r.notes.map((n) => `<p>${esc(n)}</p>`).join('')}</details>` : ''}</article>`;
}
function stripFor(data) {
  const tl = data.timeline;
  if (!tl) return '';
  const dot = (d) => { const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(d); return `${+m[1]}.${+m[2]}`; };
  const DOW = '일월화수목금토';
  const long = (d) => `${day(d)}(${DOW[new Date(`${d}T00:00:00Z`).getUTCDay()]})`;
  const mc = tl.weeks.map((w, i) => i > 0 && tl.weeks[i - 1].methodology_version !== w.methodology_version);
  const d = { name: data.entity.name, cat: tl.category.name, weeks: tl.weeks.map((w, i) => [long(w.week_start), tl.holders[i]?.name || null, tl.holders[i]?.id === data.entity.id, mc[i] ? w.methodology_version : null]) };
  const n = tl.weeks.length - 1;
  return `<div class="strip" data-tl="${esc(JSON.stringify(d))}"><div class="cells" style="--n:${tl.weeks.length}" role="group" aria-label="에디션마다의 1위">${tl.weeks.map((w, i) => `<button type="button" class="${!tl.holders[i] ? 'none' : d.weeks[i][2] ? 'ok' : 'no'}${mc[i] ? ' mc' : ''}" aria-pressed="${i === n}" aria-label="${esc(d.weeks[i][0])} 1위 ${esc(d.weeks[i][1] || '기록 없음')}"><i></i><span>${dot(w.week_start)}</span></button>`).join('')}</div><p class="at" aria-live="polite">${atLine(d, n)}</p></div>`;
}
function sourcesBlock(src, cat) {
  if (!src) return '';
  const ex = src.example;
  return `<details><summary>AI 답변이 댄 출처 (${esc(cat)}, 답변 ${src.answers}건 중 ${src.cited}건이 출처를 댐)</summary>
    <ul class="nums">${src.domains.map((d) => `<li>${esc(d.domain)} 답변 ${d.responses}건</li>`).join('')}</ul>
    ${ex ? `<p>질문 하나의 답: <a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(ex.slug)}" target="_blank" rel="noopener">「${esc(ex.question)}」</a> ${esc(ex.service)}</p><blockquote>${esc(ex.excerpt)}</blockquote><p>${ex.citations.map((c) => `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.title || c.domain)}</a>`).join(', ')}</p>` : ''}
    <p>어떤 출처나 이름을 추천·보증하는 뜻이 아닙니다.</p></details>`;
}
function render(data) {
  last = data;
  if (!data.ok) return renderError(data);
  const alts = (data.alternatives || []).map((a) => `<button type="button" data-alt="${esc(a.key)}">${esc(a.name)}</button>`).join(' ');
  out.innerHTML = `<p><b>${esc(data.entity.name)}</b>, ${esc(data.category.name)}${data.edition ? ` ${esc(data.edition.label)} 에디션` : ''}</p>
    ${stripFor(data)}
    ${(data.notices || []).map((n) => `<p class="note">${esc(n)}</p>`).join('')}
    ${data.needExpression ? `<p class="ex">어떤 말을 쓰려고 하나요: ${EXPRS.map(([e, l]) => `<button type="button" data-expr="${e}">${esc(l)}</button>`).join('')}</p>` : ''}
    ${data.results.map((r) => result(r, data)).join('')}
    ${!data.needExpression && !data.results.length ? '<p>고칠 표현을 찾지 못했습니다.</p>' : ''}
    <p class="links">원문: <a href="${esc(data.category.url)}" target="_blank" rel="noopener">GenRank.com ${esc(data.category.name)}</a> · <a href="/c/${encodeURIComponent(data.category.key)}">${esc(data.category.name)} 1위 기록</a></p>
    ${alts ? `<p class="ex">다른 분야로 보기: ${alts}</p>` : ''}
    ${sourcesBlock(data.sources, data.category.name)}
    ${data.methodologyNotice ? `<p class="note">${esc(data.methodologyNotice)}</p>` : ''}`;
  out.querySelectorAll('.strip').forEach(wireStrip);
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function renderError(d) {
  const g = d.categoryGuess;
  out.innerHTML = `${(d.notices || []).map((n) => `<p class="note">${esc(n)}</p>`).join('')}<p>${esc(d.message || '잠시 뒤 다시 시도해 주세요.').replace(/\.$/, '')}.</p>
    ${d.code === 'no_entity' ? `<p>${g ? `<a href="/c/${encodeURIComponent(g.key)}">${esc(g.name)} 1위 기록</a>에서 이름을 확인해 보세요.` : '이름을 줄여서 다시 넣거나 <a href="/c/">분야</a>에서 찾아 보세요.'}</p>` : ''}
    ${d.code === 'busy' ? '<p class="acts"><button type="button" class="act quiet" id="retry">다시 시도</button></p>' : ''}`;
  $('retry')?.addEventListener('click', () => again && again());
}
async function run(body) {
  lastText = body.text || lastText;
  again = () => run(body);
  out.innerHTML = '<p class="note">GenRank.com 숫자와 맞춰 보는 중입니다.</p>';
  const slow = setTimeout(() => { out.innerHTML = '<p class="note">응답이 늦어지고 있습니다. 처음 찾는 이름은 몇 초 걸립니다. 이 화면을 그대로 두세요.</p>'; }, 2500);
  const data = await api('/api/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  clearTimeout(slow);
  render(data);
}
if ($('go')) {
  const go = () => { const text = $('text').value.trim(); if (!text) { $('text').focus(); return; } lastText = text; run({ text }); };
  $('go').onclick = go;
  $('text').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) { e.preventDefault(); go(); } });
  document.querySelectorAll('.ex [data-text]').forEach((b) => b.addEventListener('click', () => { $('text').value = b.dataset.text; go(); }));
  out.addEventListener('click', (e) => {
    const t = e.target;
    if (t.dataset.alt && last?.entity) run({ entity: last.entity, category: t.dataset.alt, claims: last.claims || [], text: lastText, alternatives: [] });
    else if (t.dataset.expr && last?.entity) {
      const def = EXPRS.find((x) => x[0] === t.dataset.expr);
      run({ entity: last.entity, category: last.category.key, claims: [{ expr: def[0], phrase: def[1], ...def[2] }], alternatives: last.alternatives || [] });
    }
  });
  const t = new URLSearchParams(location.search).get('t');
  if (t) { $('text').value = t.slice(0, 300); go(); }
}

// ---- 분야 찾기 ----
if ($('catq')) {
  let seq = 0; let timer = null;
  $('catq').addEventListener('input', () => {
    clearTimeout(timer);
    const q = $('catq').value.trim();
    const my = ++seq;
    if (!q) { $('catlist').innerHTML = ''; return; }
    timer = setTimeout(async () => {
      const d = await api(`/api/categories?q=${encodeURIComponent(q)}`);
      if (my !== seq) return;
      $('catlist').innerHTML = !d.ok ? `<li>${esc(d.message)}</li>` : d.items.length
        ? d.items.map((c) => `<li><a href="/c/${encodeURIComponent(c.key)}">${esc(c.name)} <small>${esc(c.parent || '')}</small></a></li>`).join('')
        : '<li>맞는 분야가 없습니다. 다른 말로 찾아 보세요.</li>';
    }, 250);
  });
}

// ---- 각주: 다른 AI 의 답 바꾸기 ----
function showAnswer(id) {
  const target = document.getElementById(id);
  if (!target) return;
  document.querySelectorAll('.answer').forEach((a) => a.classList.toggle('on', a === target));
  document.querySelectorAll('.tabs a').forEach((t) => { if (t.dataset.tab === id) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
}
document.querySelectorAll('.tabs a').forEach((t) => t.addEventListener('click', (e) => { e.preventDefault(); showAnswer(t.dataset.tab); }));

// ---- 질문 고르기와 찾기. 노트가 없는 질문은 만드는 데 몇 초 걸려, 3초가 지나면 무엇을 하는지 알린다 ----
let going = 0;
async function openQuestion(slug) {
  const turn = ++going;
  let count = null;
  let late = false;
  const say = () => { if (turn === going && late) $('wait').textContent = `${count ? `글 ${count}개를` : '글을'} 열어 보고 있습니다.`; };
  setTimeout(() => { late = true; say(); }, 3000);
  const c = await api(`/api/cites?q=${encodeURIComponent(slug)}`);
  if (turn !== going) return;
  if (c.ok) { count = c.urls.length; say(); }
  location.assign(`/q/${encodeURIComponent(slug)}`);
}
window.addEventListener('pageshow', (e) => { if (e.persisted && $('wait')) { going++; $('wait').textContent = ''; } });
if ($('ask')) $('ask').addEventListener('change', () => openQuestion($('ask').value));
if ($('findq')) {
  let seq = 0; let timer = null;
  $('findq').addEventListener('input', () => {
    clearTimeout(timer);
    const q = $('findq').value.trim();
    const my = ++seq;
    if (q.replace(/\s/g, '').length < 2) { $('found').innerHTML = ''; return; }
    timer = setTimeout(async () => {
      const d = await api(`/api/questions?q=${encodeURIComponent(q)}`);
      if (my !== seq) return;
      $('found').innerHTML = !d.ok ? `<li>${esc(d.message)}</li>` : d.items.length
        ? d.items.map((x) => `<li><a href="/q/${esc(x.slug)}">${esc(x.text)}${x.noted ? '' : ' <small>열면 그 자리에서 각주를 만듭니다</small>'}</a></li>`).join('')
        : '<li>맞는 질문이 없습니다. 다른 말로 찾아 보세요.</li>';
    }, 250);
  });
  $('found').addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    openQuestion(decodeURIComponent(a.getAttribute('href').slice(3)));
  });
}
