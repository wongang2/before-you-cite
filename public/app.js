// 화면 동작. GenRank 는 부르지 않고 이 서버의 /api/* 만 부른다.
const $ = (id) => document.getElementById(id);
const out = $('out');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const BADGE = { ok: '그대로 써도 됩니다', fix: '고쳐서 쓰세요', wrong: '사실과 다릅니다', na: '확인할 수 없습니다' };
const EXPRS = [
  ['rank', '1위', { rank: 1 }],
  ['all', '모든 AI 가', {}],
  ['rose', '올랐다', {}],
  ['most', '가장 많이 추천', {}],
  ['popular', '가장 인기', {}],
];

async function api(path, opt) {
  let res;
  try {
    res = await fetch(path, opt);
  } catch {
    return { ok: false, code: 'busy', message: '연결이 불안정합니다. 잠시 뒤 다시 시도해 주세요.' };
  }
  try { return await res.json(); } catch { return { ok: false, code: 'busy', message: '응답을 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요.' }; }
}

// ---- 탭 ----
function showTab(name) {
  for (const t of ['paste', 'pick']) {
    $(`tab-${t}`).setAttribute('aria-selected', String(t === name));
    $(t).hidden = t !== name;
  }
}
$('tab-paste').onclick = () => showTab('paste');
$('tab-pick').onclick = () => showTab('pick');

// ---- 결과 그리기 ----
let last = null; // 마지막 확인(카테고리 바꾸기용)
let lastText = '';

function card(r, i) {
  const warns = r.notes.filter((n) => /계산 방법|비교할 수 없/.test(n));
  const rest = r.notes.filter((n) => !warns.includes(n));
  return `<article class="card v-${esc(r.verdict)}" data-i="${i}">
    <div class="card-h"><span class="phrase">「${esc(r.phrase)}」</span><span class="badge">${BADGE[r.verdict] || ''}</span></div>
    <p class="head">${esc(r.headline)}</p>
    ${r.numbers.length ? `<ul class="nums">${r.numbers.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    ${warns.map((w) => `<p class="warn">${esc(w)}</p>`).join('')}
    ${r.fixed ? `<div class="fixed"><b>고친 문장</b><p>${esc(r.fixed)}</p></div>
    <button type="button" class="copy" data-i="${i}">출처 붙여 복사</button>
    <pre class="copied" hidden></pre>` : ''}
    ${rest.length ? `<details class="notes"><summary>참고 ${rest.length}건</summary>${rest.map((n) => `<p>${esc(n)}</p>`).join('')}</details>` : ''}
  </article>`;
}

function sourcesBlock(src, catName) {
  if (!src) return '';
  const doms = src.domains.length
    ? `<ol class="doms">${src.domains.map((d) => `<li><b>${esc(d.domain)}</b><span>답변 ${d.responses}건에서 인용</span></li>`).join('')}</ol>`
    : '';
  const ex = src.example
    ? `<div class="example"><p class="exq">질문 한 건의 답 기준: 「${esc(src.example.question)}」</p>
        <p class="exs">${esc(src.example.service)} 의 답변 앞부분</p>
        <blockquote>${esc(src.example.excerpt)}</blockquote>
        <ul class="cites">${src.example.citations.map((c) => `<li><a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.title || c.domain)}</a><span>${esc(c.domain)}</span></li>`).join('')}</ul></div>`
    : '';
  return `<section class="srcline" aria-label="인용 출처">
    <h3>AI 답변이 댄 출처</h3>
    <p class="srcsum">${esc(catName)} · ${esc(src.edition.label)} 에디션 기준, AI 답변 ${src.answers}건 중 ${src.cited}건이 출처를 댔습니다.</p>
    ${doms}${ex}
    <p class="muted">분야 안의 질문 전체를 모은 수치와, 질문 한 건의 답 한 곳을 보인 것입니다. 어떤 출처나 이름을 추천·보증하는 뜻이 아닙니다.</p>
  </section>`;
}

function render(data) {
  last = data;
  if (!data.ok) return renderError(data);
  const alts = (data.alternatives || [])
    .map((a) => `<button type="button" class="chip alt" data-alt="${esc(a.key)}">${esc(a.name)}</button>`)
    .join('');
  let html = `<div class="sum"><b>${esc(data.entity.name)}</b>${esc(data.category.name)}${data.edition ? ` · ${esc(data.edition.label)} 에디션` : ''}
    · <a href="${esc(data.category.url)}" target="_blank" rel="noopener">GenRank.com 카테고리 쪽</a></div>`;
  if (alts) html += `<p class="label">다른 카테고리로 보기</p><div class="chips">${alts}</div>`;
  for (const n of data.notices || []) html += `<p class="notice">${esc(n)}</p>`;
  if (data.needExpression) {
    html += `<p class="label">어떤 표현을 쓰려고 하나요</p><div class="chips">${EXPRS.map(([e, l]) => `<button type="button" class="chip" data-expr="${e}">${esc(l)}</button>`).join('')}</div>`;
  } else if (!data.results.length) {
    html += '<p class="notice">고칠 표현을 찾지 못했습니다.</p>';
  }
  html += data.results.map(card).join('');
  html += sourcesBlock(data.sources, data.category.name);
  if (data.methodologyNotice) html += `<p class="notice">${esc(data.methodologyNotice)}</p>`;
  out.innerHTML = html;
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderError(d) {
  if (d.code === 'no_entity') {
    const g = d.categoryGuess;
    out.innerHTML = `${(d.notices || []).map((n) => `<p class="notice">${esc(n)}</p>`).join('')}<div class="err">${esc(d.message)}.
      ${g ? `<br><button type="button" class="chip" id="useguess" data-key="${esc(g.key)}" data-name="${esc(g.name)}">「${esc(g.name)}」에서 이름 고르기</button>` : '<br>아래 「골라서 보기」에서 카테고리와 이름을 골라 보세요.'}</div>`;
    $('useguess')?.addEventListener('click', (e) => { showTab('pick'); pickCategory(e.target.dataset.key, e.target.dataset.name); });
    return;
  }
  out.innerHTML = `<div class="err">${esc(d.message || '잠시 뒤 다시 시도해 주세요.')}${d.code === 'busy' ? '<br><button type="button" class="chip" id="retry">다시 시도</button>' : ''}</div>`;
  $('retry')?.addEventListener('click', () => (retryFn ? retryFn() : null));
}

let retryFn = null;
function loading() { out.innerHTML = '<p class="loading">GenRank.com 숫자를 맞춰 보는 중…</p>'; }

async function runCheck(body) {
  lastText = body.text || '';
  retryFn = () => runCheck(body);
  loading();
  const data = await api('/api/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  render(data);
}

// ---- 복사 ----
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

out.addEventListener('click', async (e) => {
  const t = e.target;
  if (t.matches('.copy')) {
    const r = last.results[Number(t.dataset.i)];
    const ok = await copyText(r.copy);
    t.textContent = ok ? '복사했습니다' : '길게 눌러 직접 복사하세요';
    t.classList.toggle('done', ok);
    const pre = t.nextElementSibling;
    pre.textContent = r.copy;
    pre.hidden = false;
  } else if (t.dataset.alt && last?.entity) {
    runCheck({ entity: last.entity, category: t.dataset.alt, claims: last.claims || [], text: lastText, alternatives: [] });
  } else if (t.dataset.expr && last?.entity) {
    const def = EXPRS.find((x) => x[0] === t.dataset.expr);
    runCheck({ entity: last.entity, category: last.category.key, claims: [{ expr: def[0], phrase: def[1], ...def[2] }], alternatives: last.alternatives || [] });
  }
});

// ---- 문장 붙여넣기 ----
$('go').onclick = () => {
  const text = $('text').value.trim();
  if (!text) { $('text').focus(); return; }
  runCheck({ text });
};
$('text').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('go').click(); });
document.querySelectorAll('.ex').forEach((b) => b.addEventListener('click', () => {
  $('text').value = b.dataset.text;
  runCheck({ text: b.dataset.text });
}));

// ---- 골라서 보기 ----
let seq = 0;
let timer = null;
let picked = { cat: null, entity: null, names: [] };

async function searchCats(q) {
  const my = ++seq;
  $('catlist').innerHTML = '<li class="loading">찾는 중…</li>';
  const d = await api(`/api/categories?q=${encodeURIComponent(q)}`);
  if (my !== seq) return;
  if (!d.ok) { $('catlist').innerHTML = `<li class="err">${esc(d.message)}</li>`; return; }
  $('catlist').innerHTML = d.items.length
    ? d.items.map((c) => `<li><button type="button" data-key="${esc(c.key)}" data-name="${esc(c.name)}"><strong>${esc(c.name)}</strong><span class="rk">${esc(c.parent)}</span>
        <span class="sub">${c.leaders.length ? '지금 상위: ' + esc(c.leaders.join(' · ')) : ''}</span></button></li>`).join('')
    : '<li class="loading">맞는 카테고리가 없습니다. 다른 낱말로 찾아 보세요.</li>';
}
$('catq').addEventListener('input', () => {
  clearTimeout(timer);
  const q = $('catq').value.trim();
  if (q.length < 1) { $('catlist').innerHTML = ''; return; }
  timer = setTimeout(() => searchCats(q), 250);
});
$('catsug').addEventListener('click', (e) => {
  const q = e.target.dataset.q;
  if (!q) return;
  $('catq').value = q;
  searchCats(q);
});
$('catlist').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) pickCategory(b.dataset.key, b.dataset.name);
});

async function pickCategory(key, name) {
  picked = { cat: { key, name }, entity: null, names: [] };
  $('step1').hidden = true;
  $('step2').hidden = false;
  $('step3').hidden = true;
  $('catpicked').textContent = `카테고리: ${name}`;
  $('namelist').innerHTML = '<li class="loading">이름을 불러오는 중…</li>';
  $('nameq').value = '';
  out.innerHTML = '';
  const d = await api(`/api/category?key=${encodeURIComponent(key)}`);
  if (!d.ok) { $('namelist').innerHTML = `<li class="err">${esc(d.message)}</li>`; return; }
  picked.names = d.names;
  drawNames('');
}
function drawNames(f) {
  const q = f.replace(/\s+/g, '').toLowerCase();
  const items = picked.names.filter((n) => !q || n.name.replace(/\s+/g, '').toLowerCase().includes(q));
  $('namelist').innerHTML = items.length
    ? items.map((n) => `<li><button type="button" data-id="${esc(n.id)}" data-name="${esc(n.name)}"><span class="rk">${n.rank}위</span><strong>${esc(n.name)}</strong></button></li>`).join('')
    : `<li class="loading">상위 100위 안에 그 이름이 없습니다.${q.length >= 2 ? `<br><button type="button" class="chip" id="findout">「${esc(f.trim())}」 100위 밖에서 찾기</button>` : ''}</li>`;
}
async function findOutside(q) {
  $('namelist').innerHTML = '<li class="loading">GenRank.com 에서 찾는 중…</li>';
  const d = await api(`/api/names?key=${encodeURIComponent(picked.cat.key)}&q=${encodeURIComponent(q)}`);
  if (!d.ok) { $('namelist').innerHTML = `<li class="err">${esc(d.message)}</li>`; return; }
  $('namelist').innerHTML = d.items.length
    ? d.items.map((n) => `<li><button type="button" data-id="${esc(n.id)}" data-name="${esc(n.name)}"><span class="rk">100위 밖</span><strong>${esc(n.name)}</strong></button></li>`).join('')
    : `<li class="loading">${esc(picked.cat.name)} 분야에서 그 이름을 찾지 못했습니다. 이름을 줄이거나 다르게 적어 보세요.</li>`;
}
$('namelist').addEventListener('click', (e) => {
  if (e.target.id === 'findout') findOutside($('nameq').value.trim());
});
$('nameq').addEventListener('input', () => drawNames($('nameq').value));
$('namelist').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.id === 'findout') return;
  picked.entity = { id: b.dataset.id, name: b.dataset.name };
  $('step2').hidden = true;
  $('step3').hidden = false;
  $('namepicked').textContent = `${picked.cat.name} · ${picked.entity.name}`;
  $('exprs').innerHTML = EXPRS.map(([ex, l]) => `<button type="button" class="chip" data-expr="${ex}">${esc(l)}</button>`).join('');
  out.innerHTML = '';
});
$('exprs').addEventListener('click', (e) => {
  const ex = e.target.dataset.expr;
  if (!ex) return;
  const def = EXPRS.find((x) => x[0] === ex);
  document.querySelectorAll('#exprs .chip').forEach((c) => c.classList.toggle('on', c === e.target));
  runCheck({ entity: picked.entity, category: picked.cat.key, claims: [{ expr: def[0], phrase: def[1], ...def[2] }], alternatives: [] });
});
$('catback').onclick = () => { $('step1').hidden = false; $('step2').hidden = true; $('step3').hidden = true; out.innerHTML = ''; };
$('nameback').onclick = () => { $('step2').hidden = false; $('step3').hidden = true; out.innerHTML = ''; };
