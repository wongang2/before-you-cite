// 2.0: 각주 노트(인용문 뽑기, 글 상태 네 가지, 복사 글), 그 자리에서 만들기의 한도, 각주 화면. 바깥 요청은 모두 가짜.
import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteOf, noteFrom, reduceAnswers, readableTargets, copyOf, matchQuestions } from '../src/notes.js';
import { openArticles, safeTarget, makeNote, noteFor, LIMITS, UA } from '../src/open.js';
import { handlePage, handleApi, _resetQuestions } from '../src/worker.js';
import { notePage } from '../src/notepages.js';
import { buildNotes, pageName } from '../scripts/build-notes.mjs';
import { _resetLedger } from '../src/ledger.js';

const NOTE_LINE = '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';
const SENT = '매트리스는 누웠을 때 허리가 뜨지 않는 단단함과 세탁할 수 있는 겉감을 먼저 살펴보는 편이 좋습니다.';
const WEEK = '2026-12-20';
const result = (cites, { slug = 'q-one', text = '매트리스 추천해 줘', week = WEEK, root = 'products', answer = SENT } = {}) => ({
  week_start: week, root,
  question: { slug, text, categories: ['products-home-mattresses'] },
  models: [{ model_id: 'serpapi/naver-ai-overview', name: 'Naver AI Briefing' }],
  responses: [{ model_id: 'serpapi/naver-ai-overview', status: 'ok', response_text: answer, citations: cites.map((url, i) => ({ url, title: `글 ${i + 1}`, domain: new URL(url).hostname })) }],
});
const page = (body, type = 'text/html; charset=utf-8', status = 200) => new Response(body, { status, headers: { 'content-type': type } });
const AD = `<p>${NOTE_LINE}</p>`;

test('인용문: 마크다운과 표식을 지우고, 되묻기와 40자 미만을 건너뛴 완전한 문장', () => {
  const t = `## 제목\n\n어떤 제품을 찾으시는지 알려 주시면 더 좁혀서 말씀드릴 수 있는데 혹시 예산이 있으신가요?\n\n짧은 말입니다.\n\n- **[강조 표시 시작]${SENT.slice(0, 20)}**${SENT.slice(20)} [1, 2] ([a.com](https://a.com/x_(1)))`;
  assert.equal(quoteOf(t), SENT);
  assert.equal(quoteOf(`| 표 | ${SENT} |`), null);
  assert.equal(quoteOf('가'.repeat(150) + '.'), null, '140자를 넘는 문장은 자르지 않고 건너뛴다');
  assert.equal(quoteOf('마침표 없이 끝나는 줄은 아무리 길어도 완전한 문장이라고 보기 어려워서 인용하지 않는다,'), null);
  assert.equal(quoteOf('예산과 성향에 따라 가장 평이 좋고 검증된 브랜드 및 모델들을 골라 추천해 드립니다.'), null);
  assert.equal(quoteOf(''), null);
});

test('인용문: 고르는 법보다 답이 이름을 댄 상품을 권하는 문장을 먼저', () => {
  const how = '전기면도기를 고를 때는 예산과 피부 상태, 관리 방식까지 종합적으로 고려하는 것이 중요합니다.';
  const label = '특징: 브라운 시리즈 9 프로 플러스는 국내에서 가성비와 품질로 입소문이 가장 많이 난 모델입니다.';
  const pick = '절삭력을 중시한다면 브라운 시리즈 9 프로 플러스를 가장 먼저 추천합니다, 굵은 수염에도 무난합니다.';
  assert.equal(quoteOf(`${how}\n\n${label}\n\n${pick}`, ['브라운 시리즈9 프로 플러스']), pick);
  assert.equal(quoteOf(how, ['브라운']), how, '그런 문장뿐이면 그 문장이라도');
});

test('노트 만들기: 글 상태 네 가지, 답 전문은 남기지 않고 같은 글은 한 번', () => {
  const cites = ['https://a.example.com/noted', 'https://b.example.com/clear', 'https://c.example.com/unread', 'https://www.coupang.com/vp/1', 'https://a.example.com/noted#x'];
  const found = new Map([['https://a.example.com/noted', { kind: 'commission', quote: NOTE_LINE }], ['https://b.example.com/clear', null]]);
  const note = noteFrom('q-one', reduceAnswers(result(cites, { answer: `${SENT}\n\n뒤에 붙는 긴 설명은 저장되지 않아야 하는 답의 나머지 부분입니다.` })), (u) => found.get(u));
  assert.deepEqual(note.answers[0].sources.map((s) => s.state), ['noted', 'clear', 'unread', 'skipped']);
  assert.equal(note.answers[0].name, '네이버 AI 브리핑');
  assert.equal(note.answers[0].quote, SENT);
  assert.equal(note.answers[0].sources[0].note, NOTE_LINE);
  assert.ok(!JSON.stringify(note).includes('나머지 부분'));
});

test('묶음으로 만들기: 측정 주가 다른 질문은 빼고, 집계는 root 가 있는 무작위 표본만', () => {
  const rs = [result(['https://a.example.com/1']), result(['https://a.example.com/1'], { slug: 'picked', root: null }), result(['https://a.example.com/1'], { slug: 'old', week: '2026-12-13' })];
  const { notes, index } = buildNotes(rs, WEEK, () => ({ kind: 'commission', quote: NOTE_LINE }));
  assert.deepEqual(notes.map((n) => n.slug), ['picked', 'q-one']);
  assert.equal(index.totals.products.questions, 1);
  assert.deepEqual(index.totals.products.byService, { '네이버 AI 브리핑': { answers: 1, noted: 1, told: 0 } });
  assert.equal(index.totals.services.questions, 0);
  assert.equal(pageName('https://blog.naver.com/abc/123'), pageName('https://m.blog.naver.com/abc/123'));
});

test('복사 글: 글과 서식 함께, 각주는 셋까지, 문구가 없으면 없다고 적는다', () => {
  const cites = [1, 2, 3, 4, 5].map((i) => `https://a.example.com/${i}`);
  const note = noteFrom('q-one', reduceAnswers(result(cites)), () => ({ kind: 'commission', quote: NOTE_LINE }));
  const { text, html } = copyOf(note, note.answers[0]);
  assert.ok(text.startsWith(`「${SENT}」 ¹ ² ³\n네이버 AI 브리핑 · 측정 주 2026년 12월 20일`));
  assert.ok(text.includes(`¹ 이 답이 근거로 든 글 「글 1」에 적힌 말: "${NOTE_LINE}" https://a.example.com/1`));
  assert.ok(text.includes('그 밖에 같은 표시가 있는 글이 2개 더 있습니다.') && !text.includes('a.example.com/4'));
  assert.ok(text.includes('인용한 상품이 협찬받았다는 뜻은 아닙니다') && html.includes('인용한 상품이 협찬받았다는 뜻은 아닙니다'));
  assert.ok(text.endsWith('출처: GenRank.com'));
  assert.equal((html.match(/<li>/g) || []).length, 3);
  const none = noteFrom('q-one', reduceAnswers(result(cites.slice(0, 2))), () => null);
  assert.match(copyOf(none, none.answers[0]).text, /글 2개를 열어 봤지만 수수료나 협찬을 밝힌 문구를 찾지 못했습니다/);
});

test('답이 제휴 글이라고 스스로 알렸으면 화면과 복사 글에 적고 집계에 넣는다', () => {
  const answer = `${SENT}\n\n참고로 위 정보는 쿠팡 파트너스 링크가 포함된 리뷰 기사에서 가져온 것이라 가격은 바뀔 수 있습니다.`;
  const note = noteFrom('q-one', reduceAnswers(result(['https://a.example.com/1'], { answer })), () => ({ kind: 'commission', quote: NOTE_LINE }));
  assert.equal(note.answers[0].told, true);
  assert.match(copyOf(note, note.answers[0]).text, /스스로 알렸습니다/);
  for (const plain of ['제휴카드 할인을 비교해 보세요.', '광고비 없이 성분 함량이 높습니다.', '환전 수수료가 없습니다.']) {
    assert.equal(reduceAnswers(result([], { answer: `${SENT}\n\n${plain}` })).answers[0].told, false, plain);
  }
  const { index } = buildNotes([result(['https://a.example.com/1'], { answer })], WEEK, () => ({ kind: 'commission', quote: NOTE_LINE }));
  assert.equal(index.totals.products.told, 1);
});

test('지난 주에 잰 답이면 언제 잰 답인지 따로 알린다', () => {
  const note = noteFrom('q-one', reduceAnswers(result(['https://a.example.com/1'], { week: '2026-10-25' })), () => null);
  assert.match(notePage({ week: WEEK, questions: [], featured: [] }, note, WEEK), /매주 재지 않습니다\. 가장 최근 답은 2026년 10월 25일 주/);
  assert.ok(!notePage({ week: WEEK, questions: [], featured: [] }, { ...note, week: WEEK }, WEEK).includes('매주 재지 않습니다'));
});

test('질문 찾기: 두 글자부터, 노트가 있는 것을 앞에, 12개까지', () => {
  const list = Array.from({ length: 20 }, (_, i) => [`q${i}`, `매트리스 추천 ${i}`]);
  assert.deepEqual(matchQuestions(list, '매', new Set()), []);
  const r = matchQuestions(list, '추천 매트리스', new Set(['q15']));
  assert.equal(r.length, 12);
  assert.deepEqual([r[0].slug, r[0].noted], ['q15', true]);
});

test('즉석 열기: 사설 주소로 옮겨 가면 그 주소는 부르지 않고 열지 못한 글', async () => {
  for (const bad of ['http://127.0.0.1/a', 'http://[::1]/a', 'http://localhost/a', 'http://intra.local/a', 'https://a.internal/x', 'https://a.example.com:8080/x', 'file:///etc/passwd']) assert.equal(safeTarget(bad), null, bad);
  const calls = [];
  const fetchFn = async (url, opt) => {
    calls.push(url);
    assert.equal(opt.redirect, 'manual');
    assert.equal(opt.headers['User-Agent'], UA);
    return new Response(null, { status: 302, headers: { location: url.endsWith('/1') ? 'http://169.254.169.254/latest' : 'http://db.internal/' } });
  };
  const r = await openArticles(['https://a.example.com/1', 'https://a.example.com/2'], { fetchFn });
  assert.equal(r.size, 0);
  assert.deepEqual(calls.sort(), ['https://a.example.com/1', 'https://a.example.com/2']);
});

test('즉석 열기: 403, HTML 이 아닌 글, 오류는 열지 못함. 큰 본문은 1.5MB 까지만', async () => {
  const fetchFn = async (url) => {
    if (url.endsWith('/403')) return page(AD, 'text/html', 403);
    if (url.endsWith('/pdf')) return page(AD, 'application/pdf');
    if (url.endsWith('/err')) throw new TypeError('net');
    if (url.endsWith('/big')) return page('가'.repeat(600_000) + AD); // 한글 3바이트: 문구가 1.5MB 뒤에 있다
    if (url.endsWith('/front')) return page(AD + 'x'.repeat(2_000_000));
    if (url.endsWith('/charset')) return page(AD, 'text/html; charset=no-such');
    return page('<p>값 이야기가 없는 글</p>');
  };
  const u = (p) => `https://a.example.com/${p}`;
  const r = await openArticles(['403', 'pdf', 'err', 'big', 'front', 'charset', 'ok'].map(u), { fetchFn });
  assert.deepEqual([...r.keys()].sort(), [u('front'), u('ok')]);
  assert.equal(r.get(u('front')).kind, 'commission');
  assert.equal(r.get(u('ok')), null);
});

test('즉석 열기: 시간이 넘으면 신호를 끊고 못 연 글은 열지 못함. 동시에 6개', async () => {
  let waiting = 0; let peak = 0; const signals = [];
  const fetchFn = async (url, { signal }) => {
    signals.push(signal);
    if (url.endsWith('/fast')) return page(AD);
    peak = Math.max(peak, ++waiting);
    return new Promise(() => {}); // 신호를 무시하는 느린 서버
  };
  const urls = ['https://a.example.com/fast', ...Array.from({ length: 20 }, (_, i) => `https://a.example.com/s${i}`)];
  const t = Date.now();
  const r = await openArticles(urls, { fetchFn, limits: { ...LIMITS, ms: 60 } });
  assert.ok(Date.now() - t < 1000);
  assert.deepEqual([...r.keys()], ['https://a.example.com/fast']);
  assert.equal(peak, 6);
  assert.ok(signals.every((s) => s.aborted));
});

test('즉석 열기: 글 36개, 옮겨 감까지 합쳐 바깥 요청 38번을 넘지 않는다', async () => {
  const urls = Array.from({ length: 60 }, (_, i) => `https://a.example.com/${i}`);
  let n = 0;
  const all = await openArticles(urls, { fetchFn: async () => { n++; return page('x'); } });
  assert.deepEqual([n, all.size], [36, 36]);
  n = 0;
  await openArticles(urls, { fetchFn: async (u) => { n++; return new Response(null, { status: 301, headers: { location: `${u}x` } }); } });
  assert.equal(n, LIMITS.fetches);
  assert.ok(LIMITS.fetches + 1 < 50);
});

test('열 글은 답마다 돌아가며 골라 뒤쪽 답이 밀리지 않는다', () => {
  const a = { cites: [1, 2, 3].map((i) => ({ url: `https://a.example.com/${i}` })) };
  const b = { cites: [{ url: 'https://b.example.com/1' }, { url: 'https://a.example.com/1' }] };
  assert.deepEqual(readableTargets([a, b]).slice(0, 2), ['https://a.example.com/1', 'https://b.example.com/1']);
  assert.equal(readableTargets([a, b]).length, 4);
});

const kv = (init = {}) => { const m = new Map(Object.entries(init)); return { m, get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } }; };
const getOf = (data, calls = []) => async (path, params, kind, opt) => { calls.push(path); return { data: opt?.reduce ? opt.reduce(data) : data }; };

test('만든 노트는 주·질문 열쇠로 저장하고 다시 부르지 않는다. 만들지 못하면 지난 노트', async () => {
  const env = { CACHE: kv() };
  const calls = [];
  const get = getOf(result(['https://a.example.com/1'], { slug: 'new-q' }), calls);
  const opt = { env, get, slug: 'new-q', week: WEEK, fetchFn: async () => page(AD) };
  const n = await noteFor(opt);
  assert.equal(n.answers[0].sources[0].state, 'noted');
  assert.ok(env.CACHE.m.has(`note:v2:${WEEK}:new-q`));
  await noteFor(opt);
  assert.equal(calls.length, 1);
  const old = { slug: 'x', week: '2026-12-13', answers: [] };
  const fail = async () => { throw new Error('budget'); };
  assert.equal(await noteFor({ env, get: fail, slug: 'x', week: WEEK, fixed: old }), old);
  await assert.rejects(noteFor({ env, get: fail, slug: 'y', week: WEEK }));
  assert.equal((await makeNote(get, 'new-q', { fetchFn: async () => page('x') })).answers[0].sources[0].state, 'clear');
});

const EVIL = '매트리스 <script>alert(1)</script> 추천';
const built = buildNotes([result(['https://a.example.com/1', 'https://b.example.com/2'], { text: EVIL })], WEEK,
  (u) => (u.includes('a.example') ? { kind: 'commission', quote: NOTE_LINE } : undefined));
const files = {
  '/notes/index.json': built.index,
  '/notes/q-one.json': built.notes[0],
};
const LIST = [['q-one', EVIL], ['no-note', '강아지 사료 추천해 줘']];
const listed = (list = LIST) => { _resetQuestions(); const c = kv(); if (list) c.m.set('questions:v1', JSON.stringify(list)); return c; };
const env = (list) => ({ CACHE: listed(list), ASSETS: { fetch: async (req) => { const f = files[new URL(req.url).pathname]; return f ? Response.json(f) : new Response('', { status: 404 }); } } });
const deps = (extra = {}) => ({ get: async () => { throw new Error('GenRank 를 부르면 안 된다'); }, now: () => new Date('2026-12-23T03:00:00Z'), ...extra });
const open = async (path, extra, e = env()) => { _resetLedger(); return handlePage(new Request(`https://x.test${path}`), e, deps(extra)); };

test('첫 화면과 질문 쪽: 스크립트 없는 HTML 에 인용문과 각주가 있고, 제목의 <script> 는 글자 그대로', async () => {
  for (const path of ['/', '/q/q-one']) {
    const r = await open(path);
    assert.equal(r.status, 200, path);
    const b = await r.text();
    assert.ok(b.includes(`「${SENT}」\u2060<sup`), path);
    assert.match(b, /이 답이 근거로 든 글에 적힌 말<\/p><ol class="notes"><li[^>]*><b>¹<\/b> <q>[^<]+<\/q> <a href="https:\/\/a\.example\.com\/1"/);
    assert.ok(b.includes(`<q>${NOTE_LINE}</q>`) && b.includes('<p class="rest">열지 못한 글 1개</p>'), path);
    assert.ok(!b.includes('<script>alert(1)') && b.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), path);
    assert.match(b, /href="https:\/\/www\.genrank\.com\/ko-kr\/q\/q-one"/);
    assert.ok(!/undefined|NaN|\[object/.test(b), path);
  }
  assert.match(await (await open('/q/q-one')).text(), /<link rel="canonical" href="https:\/\/before-you-cite\.pages\.dev\/q\/q-one">/);
});

test('질문 목록은 서버 저장소에서만 읽고 찾은 것 12개까지만 내보낸다. 목록이 없으면 미리 만든 질문만 찾는다', async () => {
  const find = async (q, e) => (await (await handleApi(new Request(`https://x.test/api/questions?q=${encodeURIComponent(q)}`), e, deps())).json()).items;
  const many = Array.from({ length: 40 }, (_, i) => [`dog-${i}`, `강아지 사료 ${i}`]);
  assert.equal((await find('사료', env(many))).length, 12);
  assert.deepEqual((await find('사료', env(null))).length, 0);
  assert.deepEqual((await find('매트리스', env(null))).map((x) => x.slug), ['q-one']);
  assert.equal((await open('/notes/questions.json')), null, '목록 파일은 공개 주소에 없다');
});

test('옛 주소 302, /q 양식, 목록에 없는 질문은 GenRank 를 부르지 않고 404', async () => {
  const to = async (p) => { const r = await open(p); return [r.status, r.headers.get('location')]; };
  assert.deepEqual(await to('/?c=products-home-mattresses'), [302, 'https://x.test/rank?c=products-home-mattresses']);
  assert.deepEqual(await to('/?t=abc'), [302, 'https://x.test/rank?t=abc']);
  assert.deepEqual(await to('/q?q=q-one'), [302, 'https://x.test/q/q-one']);
  assert.deepEqual(await to('/q?q=//evil.com'), [302, 'https://x.test/']);
  for (const p of ['/q/zzz', '/q/index', '/q/questions', '/q/..%2Fnotes', '/q/%E0%A4%A']) assert.equal((await open(p)).status, 404, p);
});

test('노트가 없는 질문은 그 자리에서 만들고, 새 주가 나오면 정적 노트 대신 다시 만든다', async () => {
  const calls = [];
  const r = await open('/q/no-note', { get: getOf(result(['https://a.example.com/9'], { slug: 'no-note', text: '강아지 사료 추천해 줘' }), calls), fetch: async () => page(AD) });
  assert.equal(r.status, 200);
  assert.ok((await r.text()).includes(`<q>${NOTE_LINE}</q>`));
  assert.deepEqual(calls, ['/questions/no-note/results']);
  const e = env();
  await e.CACHE.put('ledger:v2', JSON.stringify({ weeks: [{ week_start: '2026-12-27', methodology_version: '7.2' }], cats: {} }));
  calls.length = 0;
  const later = await open('/q/q-one', { get: getOf(result(['https://a.example.com/1'], { week: '2026-12-27' }), calls), fetch: async () => page('x'), now: () => new Date('2026-12-28T03:00:00Z') }, e);
  assert.match(await later.text(), /측정 주 2026년 12월 27일/);
  assert.deepEqual(calls, ['/questions/q-one/results']);
});

test('새 주의 첫 방문: 지난 노트를 기다림 없이 보여 주고 새 노트는 응답 뒤에 만들어 다음 방문에 보여 준다', async () => {
  const e = env();
  await e.CACHE.put('ledger:v2', JSON.stringify({ weeks: [{ week_start: '2026-12-27', methodology_version: '7.3' }], cats: {} }));
  const calls = [];
  const jobs = [];
  let free;
  const gate = new Promise((r) => { free = r; });
  const extra = {
    get: getOf(result(['https://a.example.com/1'], { week: '2026-12-27' }), calls), later: (p) => jobs.push(p),
    fetch: async () => { await gate; return page(AD); }, now: () => new Date('2026-12-28T03:00:00Z'),
  };
  for (const path of ['/', '/q/q-one']) { // 글이 하나도 안 열린 동안에도 화면이 나온다
    const r = await open(path, extra, e);
    const b = await r.text();
    assert.match(b, /측정 주 2026년 12월 20일/, path);
    assert.equal(b.includes('각주를 새로 만듭니다'), path !== '/', path);
    assert.ok(!b.includes('매주 재지 않습니다'), path);
    if (path !== '/') assert.equal(r.headers.get('cache-control'), 'no-store');
  }
  assert.equal(calls.length, 1, '두 화면이 같은 작업 하나를 쓴다');
  free();
  await Promise.all(jobs);
  for (const path of ['/', '/q/q-one']) {
    const b = await (await open(path, extra, e)).text();
    assert.match(b, /측정 주 2026년 12월 27일/, path);
    assert.ok(!b.includes('각주를 새로 만듭니다'), path);
  }
  assert.equal(calls.length, 1);
});

test('새 주 노트를 못 만들거나 각주가 없으면 첫 화면은 미리 만든 노트를 그대로 쓴다', async () => {
  const ledger = JSON.stringify({ weeks: [{ week_start: '2026-12-27', methodology_version: '7.3' }], cats: {} });
  const now = () => new Date('2026-12-28T03:00:00Z');
  const jobs = [];
  const later = (p) => jobs.push(p);
  const broken = env();
  await broken.CACHE.put('ledger:v2', ledger);
  assert.match(await (await open('/', { later, now }, broken)).text(), /측정 주 2026년 12월 20일/);
  await Promise.all(jobs); // 뒤에서 난 오류가 밖으로 새지 않는다
  const bare = env();
  await bare.CACHE.put('ledger:v2', ledger);
  const get = getOf(result(['https://a.example.com/1'], { week: '2026-12-27' }));
  for (let i = 0; i < 2; i++) {
    const b = await (await open('/', { later, now, get, fetch: async () => page('x') }, bare)).text();
    assert.ok(b.includes(`<q>${NOTE_LINE}</q>`));
    await Promise.all(jobs);
  }
  assert.ok(bare.CACHE.m.has('note:v2:2026-12-27:q-one'));
});

test('/api/questions 와 /api/cites', async () => {
  const api = async (p) => (await handleApi(new Request(`https://x.test${p}`), env(), deps())).json();
  _resetLedger();
  assert.deepEqual((await api('/api/questions?q=%EA%B0%95%EC%95%84%EC%A7%80')).items, [{ slug: 'no-note', text: '강아지 사료 추천해 줘', noted: false }]);
  assert.deepEqual(await api('/api/cites?q=q-one'), { ok: true, week: WEEK, urls: ['https://a.example.com/1', 'https://b.example.com/2'] });
  assert.equal((await api('/api/cites?q=zzz')).code, 'not_found');
});

test('세는 법 앞에 각주, 사이트맵에 /rank 와 /q/', async () => {
  const e = env();
  await e.CACHE.put('ledger:v2', JSON.stringify({ weeks: [{ week_start: WEEK, methodology_version: '7.2' }], cats: {} }));
  const m = await (await open('/method', {}, e)).text();
  assert.ok(m.indexOf('각주를 세는 법') > 0 && m.indexOf('각주를 세는 법') < m.indexOf('무엇을 셌나'));
  const s = await (await open('/sitemap.xml', {}, e)).text();
  assert.ok(s.includes('/q/q-one</loc>') && s.includes('/rank</loc>'));
});
