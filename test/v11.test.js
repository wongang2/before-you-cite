// 1.1: 출처 줄, 주 단위 캐시, 순위 밖 이름, 지역 안내, 오류 문구
import test from 'node:test';
import assert from 'node:assert/strict';
import { check, searchNamesInCategory } from '../src/service.js';
import { reduceCitations, reduceQuestions, reduceResults, excerptOf, loadSources } from '../src/sources.js';
import { makeGetter, _resetForTests } from '../src/cache.js';
import { genrankFetch, BusyError, ApiError } from '../src/genrank.js';
import { findRegionName, regionNotice, REGION_NOTICE } from '../src/region.js';
import { messageForCode, messageForBusy } from '../src/messages.js';
import { pickEntityInCategory } from '../src/names.js';
import { handleApi } from '../src/worker.js';
import { CATS, rankings, matrix, history, METHOD, ENTITY_E1, CITATIONS_RAW, QUESTIONS_RAW, RESULTS_RAW, OVERVIEW_OUTSIDE } from './fixtures.js';

const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------- 1. 출처 줄 ----------
test('출처 줄: 분모 answers 분자 cited_answers, genrank.com 은 도메인에서 뺀다', () => {
  const r = reduceCitations(CITATIONS_RAW);
  const n = CITATIONS_RAW.answers.reduce((a, x) => a + x.answers, 0);
  const m = CITATIONS_RAW.answers.reduce((a, x) => a + x.cited_answers, 0);
  assert.equal(r.answers, n);
  assert.equal(r.cited, m);
  assert.ok(r.cited < r.answers, '실측은 일부만 출처를 댐');
  assert.ok(CITATIONS_RAW.domains.some((d) => d.domain === 'genrank.com'), '픽스처에 genrank.com 이 들어 있어야 시험이 된다');
  assert.ok(!r.domains.some((d) => /genrank\.com$/.test(d.domain)));
  assert.equal(r.domains[0].domain, 'blog.naver.com');
  assert.ok(r.domains.length <= 5);
});

test('출처 줄: 도메인은 최대 5줄', () => {
  const big = clone(CITATIONS_RAW);
  big.domains = Array.from({ length: 12 }, (_, i) => ({ domain: `d${i}.example`, responses: 12 - i }));
  assert.equal(reduceCitations(big).domains.length, 5);
});

test('발췌: 200자 미만(되묻기)과 인용 0개는 후보에서 뺀다', () => {
  const base = clone(RESULTS_RAW);
  const long = base.responses[0];
  const ask = { ...long, model_id: 'x/ask', response_text: '어느 지역에서 찾으세요?', citations: [] };
  const noCite = { ...long, model_id: 'x/nocite', citations: [] };
  const failed = { ...long, model_id: 'x/failed', status: 'failed' };
  base.responses = [ask, noCite, failed, long];
  const r = reduceResults(base);
  assert.ok(r.excerpt, '긴 답이 뽑힌다');
  assert.equal(r.excerpt.citations.length, 3);
  // 되묻기뿐이면 발췌 없음
  base.responses = [ask, noCite, failed];
  assert.equal(reduceResults(base).excerpt, null);
});

test('발췌: 300자 안팎, 인용 3개, http 가 아닌 주소는 버린다', () => {
  const r = clone(RESULTS_RAW);
  r.responses[0].response_text = '가나다라마바사. '.repeat(120);
  r.responses[0].citations = [
    { url: 'javascript:alert(1)', domain: 'evil', title: 'x' },
    { url: 'https://a.example/1', domain: 'a.example', title: 'a.example' },
    { url: 'https://b.example/2', domain: 'b.example', title: '글 제목 둘' },
    { url: 'https://c.example/3', domain: 'c.example', title: '글 제목 셋' },
    { url: 'https://d.example/4', domain: 'd.example', title: '넷째' },
  ];
  const out = reduceResults(r).excerpt;
  assert.ok(out.text.length <= 340 && out.text.length >= 150, `길이 ${out.text.length}`);
  assert.deepEqual(out.citations.map((c) => c.domain), ['a.example', 'b.example', 'c.example']);
  assert.equal(out.citations[0].title, '', '제목이 도메인 그대로면 비운다');
  assert.equal(excerptOf('짧은 글'), '짧은 글');
  const list = '목록 설명이 먼저 나옵니다. ' + '가나다라마바사아자차카타파하 '.repeat(14) + '5. 다음 항목은 길게 이어집니다 ' + '더 '.repeat(60);
  assert.ok(!/\d\.$/.test(excerptOf(list)), '번호 매기기 점에서 끊지 않는다');
});

test('출처 줄: 답변이 빈 에디션은 줄을 숨기고, 다른 에디션 발췌는 섞지 않는다', async () => {
  const mk = (cit, res = RESULTS_RAW) => async (path) => {
    if (path.endsWith('/citations')) return { data: reduceCitations(cit) };
    if (path.endsWith('/questions')) return { data: reduceQuestions(QUESTIONS_RAW) };
    return { data: reduceResults(res) };
  };
  const empty = clone(CITATIONS_RAW); empty.answers = []; // 10/18 이전 에디션
  assert.equal(await loadSources(mk(empty), 'foo'), null);
  const other = clone(RESULTS_RAW); other.week_start = '2026-12-13';
  const s = await loadSources(mk(CITATIONS_RAW, other), 'foo');
  assert.ok(s && s.answers > 0);
  assert.equal(s.example, null, '에디션이 다르면 발췌를 빼고 수치만');
  const ok = await loadSources(mk(CITATIONS_RAW), 'foo');
  assert.ok(ok.example.excerpt.length > 50);
  assert.equal(ok.edition.label, '2026년 12월 20일');
});

test('출처 줄: 조회가 막히거나 오류여도 카드는 나간다(출처 줄만 빠짐)', async () => {
  for (const err of [new BusyError('budget'), new ApiError(404, 'NOT_FOUND', 'x')]) {
    const get = async (path) => { if (path.endsWith('/citations')) throw err; throw new Error('unexpected'); };
    assert.equal(await loadSources(get, 'foo'), null);
  }
});

test('결과에 출처 줄이 붙는다(사실 칸만, 추천·보증 말투 없음)', async () => {
  const get = async (path, params = {}) => {
    if (path === '/categories') return { data: { categories: CATS } };
    if (path === '/entities/search') return { data: { entities: [ENTITY_E1] } };
    if (path.endsWith('/rankings')) return { data: rankings() };
    if (path === '/methodology') return { data: METHOD };
    if (path.endsWith('/citations')) return { data: reduceCitations(CITATIONS_RAW) };
    if (path.endsWith('/questions')) return { data: reduceQuestions(QUESTIONS_RAW) };
    return { data: reduceResults(RESULTS_RAW) };
  };
  const out = await check(get, { text: '가짜 외식 1위 맘모스' });
  assert.equal(out.sources.answers, 48);
  assert.equal(out.sources.cited, 42);
  assert.ok(out.sources.example.citations.length === 3);
  assert.ok(!JSON.stringify(out.sources).includes('추천'));
});

// ---------- 2. 캐시 ----------
function cacheSetup({ budget = 50, now = new Date('2026-12-23T03:00:00Z'), fetcher } = {}) {
  _resetForTests();
  const m = new Map();
  const kv = { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } };
  const clock = { t: now };
  let calls = 0;
  const get = makeGetter({ CACHE: kv, DAILY_BUDGET: String(budget), MONTHLY_BUDGET: '5000' }, {
    now: () => clock.t,
    genrankFetch: async (e, path, params) => { calls++; if (fetcher) return fetcher(path, params); return path.endsWith('/citations') ? CITATIONS_RAW : path.endsWith('/questions') ? QUESTIONS_RAW : RESULTS_RAW; },
  });
  return { get, kv, m, clock, calls: () => calls };
}

test('캐시: 분야·에디션 키로 줄인 값만 저장하고, 같은 주에는 다시 부르지 않는다', async () => {
  const s = cacheSetup(); // 2026-12-23(수)
  await loadSources(s.get, 'services-restaurant-brands');
  assert.equal(s.calls(), 3, '출처·질문·답변 각 1건');
  const keys = [...s.m.keys()].filter((k) => k.startsWith('v3:'));
  assert.ok(keys.every((k) => k.startsWith('v3:2026-12-20:')), '키에 그 주(일요일)가 들어간다');
  assert.ok(keys.some((k) => k.includes('/categories/services-restaurant-brands/citations')), '키에 분야가 들어간다');
  const stored = keys.map((k) => s.m.get(k));
  assert.ok(stored.every((v) => v.length < 4000), `수 KB 이하: ${stored.map((v) => v.length)}`);
  assert.ok(!stored.some((v) => v.includes('cells_4w') || v.includes('"by_model"')));
  s.clock.t = new Date('2026-12-25T10:00:00Z'); // 이틀 뒤, 같은 주
  _resetForTests(); // 서버(isolate)가 바뀐 것처럼 메모리 층을 비운다
  await loadSources(s.get, 'services-restaurant-brands');
  assert.equal(s.calls(), 3, '같은 주에는 KV 값으로 답한다');
  s.clock.t = new Date('2026-12-27T20:00:00Z'); // 일요일(KST 12/28 아님: 12/28 05시) 새 주
  await loadSources(s.get, 'services-restaurant-brands');
  assert.ok(s.calls() > 3, '새 에디션 주에는 다시 부른다');
});

test('캐시: 새 주인데 응답 에디션이 아직 옛것이면 오래 붙들지 않는다', async () => {
  const s = cacheSetup({ now: new Date('2026-12-26T21:00:00Z') }); // KST 일요일 12/27 06시, 새 에디션 전
  await loadSources(s.get, 'x');
  const first = s.calls();
  s.clock.t = new Date(s.clock.t.getTime() + 3600e3);
  await loadSources(s.get, 'x');
  assert.ok(s.calls() > first, '30분이 지나면 다시 확인');
});

test('예산 장부: 오류 응답도 1건으로 센다', async () => {
  const s = cacheSetup({ fetcher: () => { throw new ApiError(404, 'NOT_FOUND', 'Category not found'); } });
  await assert.rejects(() => s.get('/categories/x/citations', {}, 'sources'), ApiError);
  const day = [...s.m.entries()].find(([k]) => k.startsWith('bud:d:'));
  assert.equal(day[1], '1');
  assert.equal(s.calls(), 1);
});

test('예산 장부: 하루 예산이 바닥나면 출처 줄은 조용히 빠진다', async () => {
  const s = cacheSetup({ budget: 1 });
  const first = await loadSources(s.get, 'x'); // 출처 1건만 부를 수 있어 수치만 나온다
  assert.ok(first.answers > 0);
  assert.equal(first.example, null);
  assert.equal(s.calls(), 1);
  assert.equal(await loadSources(s.get, 'y'), null, '예산이 없고 저장된 값도 없으면 줄을 뺀다');
  assert.equal(s.calls(), 1, '예산이 바닥나면 더 부르지 않는다');
});

// ---------- 3. 순위 밖 이름 ----------
function outsideGet({ overview = OVERVIEW_OUTSIDE, calls = [] } = {}) {
  const get = async (path, params = {}) => {
    calls.push(path);
    if (path === '/categories') return { data: { categories: CATS } };
    if (path === '/entities/search') return { data: { entities: [{ id: 'e9', slug: '밖치과', name: '밖치과', aliases: [], categories: [{ key: 'foo-dental', name_ko: '가짜 치과' }, { key: 'foo-chicken', name_ko: '가짜 외식' }], match: { kind: 'exact', score: 1 } }] } };
    if (path.endsWith('/rankings')) return { data: { ...rankings(), category: { key: 'foo-dental', name_ko: '가짜 치과' } } };
    if (path === '/entities/e9/overview') return { data: overview };
    if (path === '/methodology') return { data: METHOD };
    if (path.endsWith('/citations')) return { data: { week_start: null, answers: 0, cited: 0, domains: [] } };
    if (path.endsWith('/history')) return { data: history([['2026-12-13', '7.1'], ['2026-12-20', '7.2']]), stale: false };
    throw new Error('unexpected ' + path);
  };
  get.calls = calls;
  return get;
}

test('순위 밖 이름: 순위표에 없으면 이름 개요의 그 분야 순위를 쓰고 분야 이름을 적는다', async () => {
  const get = outsideGet();
  const out = await check(get, { text: '밖치과는 가짜 치과 분야 1위' });
  assert.equal(out.ok, true);
  assert.equal(out.category.key, 'foo-dental');
  const r = out.results[0];
  assert.equal(r.verdict, 'wrong');
  assert.match(r.headline, /168위/);
  assert.ok(r.numbers.some((n) => n.includes('가짜 치과') && n.includes('168위')), '분야 이름과 순위가 함께');
  assert.ok(get.calls.includes('/entities/e9/overview'));
  assert.ok(out.notices.some((n) => /상위 100위 밖/.test(n)));
});

test('순위 밖 이름: 개요에 그 분야가 없거나 에디션이 다르면 순위를 만들지 않는다', async () => {
  const noCat = clone(OVERVIEW_OUTSIDE); noCat.categories = noCat.categories.filter((c) => c.key !== 'foo-dental');
  const a = await check(outsideGet({ overview: noCat }), { text: '밖치과는 가짜 치과 분야 1위' });
  assert.equal(a.results[0].verdict, 'na');
  const oldWeek = clone(OVERVIEW_OUTSIDE); oldWeek.meta.week_start = '2026-12-13';
  const b = await check(outsideGet({ overview: oldWeek }), { text: '밖치과는 가짜 치과 분야 1위' });
  assert.equal(b.results[0].verdict, 'na');
});

test('순위 밖 이름: 개요 호출이 막혀도 판정 불가로 나간다', async () => {
  const get = outsideGet();
  const inner = get;
  const wrapped = async (path, p) => { if (path.endsWith('/overview')) throw new BusyError('budget'); return inner(path, p); };
  const out = await check(wrapped, { text: '밖치과는 가짜 치과 분야 1위' });
  assert.equal(out.results[0].verdict, 'na');
});

test('순위 밖 이름 찾기: 분야 안에서 이름이 맞는 것만 고른다(첫 항목을 믿지 않음)', () => {
  const list = [
    { id: 'a', name: 'Mousetrap (Netflix series)', aliases: [], categories: [{ key: 'ent' }], match: { kind: 'name' } },
    { id: 'b', name: '넷플릭스 광고형 스탠다드', aliases: [], categories: [{ key: 'foo-dental' }], match: { kind: 'name' } },
    { id: 'c', name: '넷플릭스', aliases: ['Netflix'], categories: [{ key: 'ent' }], match: { kind: 'exact' } },
    { id: 'd', name: '넷플릭스 팝콘', aliases: [], categories: [{ key: 'ent' }], match: { kind: 'semantic' } },
    { id: 'e', name: '밖치과', aliases: [], categories: [{ key: 'foo-dental' }], match: { kind: 'exact' } },
  ];
  assert.deepEqual(pickEntityInCategory(list, '넷플릭스', 'ent').map((x) => x.id), ['c']);
  assert.deepEqual(pickEntityInCategory(list, 'Netflix', 'ent').map((x) => x.id), ['a', 'c'], '이름이 맞는 후보만(의미 일치·다른 분야는 뺌), 고르는 것은 사용자');
  assert.deepEqual(pickEntityInCategory(list, '밖치과', 'ent'), [], '다른 분야 이름은 뺀다');
  assert.deepEqual(pickEntityInCategory(list, '밖치과', 'foo-dental').map((x) => x.id), ['e']);
  assert.deepEqual(pickEntityInCategory(list, '무관한이름', 'foo-dental'), []);
});

test('순위 밖 이름 찾기: 서비스 흐름은 분야를 먼저 확인한다', async () => {
  const get = async (path) => {
    if (path === '/categories') return { data: { categories: CATS } };
    return { data: { entities: [{ id: 'e', name: '밖치과', aliases: [], categories: [{ key: 'foo-dental' }], match: { kind: 'exact' } }] } };
  };
  assert.equal((await searchNamesInCategory(get, 'nope', '밖치과')).ok, false);
  assert.deepEqual((await searchNamesInCategory(get, 'foo-dental', '밖치과')).items, [{ id: 'e', name: '밖치과' }]);
  assert.deepEqual((await searchNamesInCategory(get, 'foo-chicken', '밖치과')).items, []);
  assert.deepEqual((await searchNamesInCategory(get, 'foo-dental', '밖')).items, [], '한 글자는 찾지 않는다');
});

function mockFetch(responses) {
  const urls = [];
  const fn = async (url, init) => {
    urls.push({ url, init });
    const r = responses.shift();
    return new Response(r.body == null ? null : JSON.stringify(r.body), { status: r.status, headers: r.headers || {} });
  };
  fn.urls = urls;
  return fn;
}

test('합쳐진 이름(301): redirected_to 의 새 id 로 한 번 다시 부른다', async () => {
  const f = mockFetch([
    { status: 301, body: { redirected_to: { id: 'new-id', slug: 'n' } }, headers: { Location: 'https://www.genrank.com/api/v2/entities/new-id/overview' } },
    { status: 200, body: { entity: { id: 'new-id' }, categories: [] } },
  ]);
  const data = await genrankFetch({ GENRANK_API_KEY: 'k' }, '/entities/old-id/overview', {}, { fetchFn: f });
  assert.equal(data.entity.id, 'new-id');
  assert.equal(f.urls.length, 2);
  assert.ok(f.urls[0].url.includes('/entities/old-id/overview'));
  assert.ok(f.urls[1].url.includes('/entities/new-id/overview'));
  assert.equal(f.urls[0].init.redirect, 'manual');
});

test('합쳐진 이름(301): 두 번 이어지거나 새 id 가 없으면 따라가지 않는다', async () => {
  const twice = mockFetch([
    { status: 301, body: { redirected_to: { id: 'b' } } },
    { status: 301, body: { redirected_to: { id: 'c' } } },
  ]);
  await assert.rejects(() => genrankFetch({ GENRANK_API_KEY: 'k' }, '/entities/a/overview', {}, { fetchFn: twice }), (e) => e instanceof ApiError && e.status === 301);
  assert.equal(twice.urls.length, 2);
  const none = mockFetch([{ status: 301, body: {} }]);
  await assert.rejects(() => genrankFetch({ GENRANK_API_KEY: 'k' }, '/entities/a/overview', {}, { fetchFn: none }), ApiError);
  const notEntity = mockFetch([{ status: 301, body: { redirected_to: { id: 'z' } } }]);
  await assert.rejects(() => genrankFetch({ GENRANK_API_KEY: 'k' }, '/categories/a/rankings', {}, { fetchFn: notEntity }), ApiError);
});

test('합쳐진 이름(301): 서비스가 새 id 를 받아 쓴다', async () => {
  const get = outsideGet({ overview: { ...OVERVIEW_OUTSIDE, entity: { id: 'e9-new', name: '밖치과' } } });
  const out = await check(get, { text: '밖치과는 가짜 치과 분야 1위' });
  assert.equal(out.entity.id, 'e9-new');
});

// ---------- 4. 지역 ----------
test('지역 안내: 지역 이름과 순위 표현이 함께 있을 때만', () => {
  const yes = ['강남 치과 1위', '부산 치과 순위 알려줘', '역삼동 치과 1위', '해운대구에서 가장 인기', '서울에서 올랐다', '경기도 1위 병원', '홍대 맛집 1등', '수원시 치과 3위'];
  for (const t of yes) assert.equal(regionNotice(t, [{ expr: 'rank' }]), REGION_NOTICE, t);
  const no = ['맘스터치 외식 프랜차이즈 1위', '모든 AI 가 꼽은 1위 맘스터치', '서울대치과병원은 치과 1위', '고객군 1위', '운동 1위 앱', '성동구청 소식'];
  for (const t of no) assert.equal(regionNotice(t, [{ expr: 'rank' }]), null, t);
  assert.equal(regionNotice('강남에서 먹었다', []), null, '순위 표현이 없으면 안내하지 않음');
  assert.equal(findRegionName('역삼동'), '역삼동');
  assert.match(REGION_NOTICE, /지역 순위 문장을 판정하지 않습니다/);
  assert.doesNotMatch(REGION_NOTICE, /전국 기준만 공개/);
});

test('지역 안내: 전국 기준 판정은 그대로 하고 안내 한 줄만 더한다', async () => {
  const get = outsideGet();
  const out = await check(get, { text: '강남 가짜 치과 1위 밖치과' });
  assert.ok(out.notices.includes(REGION_NOTICE));
  assert.equal(out.results[0].verdict, 'wrong');
  const none = await check(outsideGet(), { text: '밖치과는 가짜 치과 분야 1위' });
  assert.ok(!none.notices.includes(REGION_NOTICE));
});

// ---------- 5. 오류 문구 ----------
test('오류 문구: code 로 한국어 문구를 고른다', () => {
  assert.match(messageForCode('WEEK_NOT_MEASURED'), /측정되지 않았습니다/);
  assert.match(messageForCode('NOT_FOUND'), /찾지 못했습니다/);
  assert.equal(messageForCode('RATE_LIMITED', { retryAfter: 12 }), '요청이 몰렸습니다. 12초 뒤 다시 시도해 주세요.');
  assert.match(messageForCode('RATE_LIMITED', { retryAfter: 2.2 }), /3초 뒤/);
  assert.match(messageForCode('RATE_LIMITED'), /잠시 뒤/);
  assert.match(messageForCode('QUOTA_EXCEEDED'), /오늘 조회 한도를 다 써서 자정\(한국 시간\) 뒤 다시/);
  for (const c of ['VALIDATION_ERROR', 'INTERNAL_ERROR', 'UNAVAILABLE', undefined, 'SOMETHING_NEW']) assert.match(messageForCode(c), /잠시 뒤 다시/);
  assert.match(messageForBusy('quota'), /자정\(한국 시간\)/);
  assert.match(messageForBusy('budget'), /자정\(한국 시간\)/);
  assert.match(messageForBusy('rate', { retryAfter: 9 }), /9초 뒤/);
});

const reqOf = (path, init) => new Request(`https://x.test${path}`, init);

test('오류 문구: 서버 응답에 영어 원문이 나가지 않는다', async () => {
  const cases = [
    [new ApiError(404, 'WEEK_NOT_MEASURED', 'This question was not measured in that week'), 404, /측정되지 않았습니다/],
    [new ApiError(404, 'NOT_FOUND', 'Category not found'), 404, /찾지 못했습니다/],
    [new ApiError(400, 'VALIDATION_ERROR', 'Invalid week parameter'), 502, /잠시 뒤 다시/],
    [new ApiError(500, 'INTERNAL_ERROR', 'Internal error'), 502, /잠시 뒤 다시/],
    [new BusyError('quota'), 503, /자정\(한국 시간\) 뒤 다시/],
    [new BusyError('rate', undefined, 17), 503, /17초 뒤 다시/],
    [new BusyError('unavailable'), 503, /잠시 뒤 다시/],
  ];
  for (const [err, status, re] of cases) {
    const res = await handleApi(reqOf('/api/check', { method: 'POST', body: '{"text":"맘모스 1위"}' }), {}, { get: async () => { throw err; } });
    assert.equal(res.status, status);
    const body = await res.json();
    assert.match(body.message, re);
    assert.ok(!/[A-Za-z]{4,} [a-z]{3,}/.test(body.message), `영어 문장이 보이면 안 됨: ${body.message}`);
  }
});

test('오류 문구: 429 RATE_LIMITED 는 기다려야 할 초를 담아 알린다', async () => {
  const f = mockFetch([
    { status: 429, body: { code: 'RATE_LIMITED', error: 'Too many', retry_after_seconds: 42 } },
  ]);
  await assert.rejects(() => genrankFetch({ GENRANK_API_KEY: 'k' }, '/x', {}, { fetchFn: f, sleep: async () => {} }), (e) => e instanceof BusyError && e.reason === 'rate' && e.retryAfter === 42);
  const q = mockFetch([{ status: 429, body: { code: 'QUOTA_EXCEEDED', error: 'Daily quota' }, headers: { 'Retry-After': '3600' } }]);
  await assert.rejects(() => genrankFetch({ GENRANK_API_KEY: 'k' }, '/x', {}, { fetchFn: q }), (e) => e instanceof BusyError && e.reason === 'quota');
  // Retry-After 머리글만 있는 429
  const h = mockFetch([{ status: 429, body: { code: 'RATE_LIMITED' }, headers: { 'Retry-After': '30' } }]);
  await assert.rejects(() => genrankFetch({ GENRANK_API_KEY: 'k' }, '/x', {}, { fetchFn: h, sleep: async () => {} }), (e) => e.retryAfter === 30);
});

test('하위 호환: 출처 줄이 없는 응답은 sources 가 null', async () => {
  const out = await check(outsideGet(), { text: '밖치과는 가짜 치과 분야 1위' });
  assert.equal(out.sources, null);
});

// 12/22 2회차 결함 검사: 「서울대치과병원」(중복 항목 168위)을 1위 「서울대학교치과병원」과 헷갈리지 않게 비슷한 이름을 알린다
import { similarRanked, nameCore } from '../src/names.js';
test('비슷한 이름: 대학교↔대 줄임, 회사 꼬리, 같은 id·짧은 이름·다른 이름은 안 잡음', () => {
  const rows = [{ id: 'a', name: '서울대학교치과병원', rank: 1 }, { id: 'b', name: '유디치과', rank: 2 }, { id: 'c', name: '연세대학교 치과병원', rank: 3 }];
  assert.equal(similarRanked(rows, { id: 'x', name: '서울대치과병원' })?.name, '서울대학교치과병원');
  assert.equal(similarRanked(rows, { id: 'y', name: '연세대 치과병원' })?.rank, 3);
  assert.equal(similarRanked(rows, { id: 'a', name: '서울대학교치과병원' }), null, '같은 id 는 빼고');
  assert.equal(similarRanked(rows, { id: 'z', name: '부산대치과병원' }), null, '다른 이름');
  assert.equal(similarRanked(rows, { id: 'q', name: '치과' }), null, '짧은 이름');
  assert.equal(similarRanked([{ id: 'm', name: '(주)맘스터치', rank: 1 }], { id: 'n', name: '맘스터치 주식회사' })?.rank, 1);
  assert.equal(nameCore('서울대학교 치과병원'), nameCore('서울대치과병원'));
});
