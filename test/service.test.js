import test from 'node:test';
import assert from 'node:assert/strict';
import { check, categoryNames, listCategories } from '../src/service.js';
import { BusyError } from '../src/genrank.js';
import { CATS, rankings, matrix, history, METHOD, ENTITY_E1, CITATIONS_RAW, QUESTIONS_RAW, RESULTS_RAW } from './fixtures.js';
import { reduceCitations, reduceQuestions, reduceResults } from '../src/sources.js';

function fakeGet(overrides = {}) {
  const calls = [];
  const get = async (path, params = {}) => {
    calls.push(path + (params.week ? `?week=${params.week}` : ''));
    if (overrides[path]) return { data: overrides[path](params), stale: false };
    if (path === '/categories') return { data: { categories: CATS }, stale: false };
    if (path === '/entities/search') return { data: { entities: [ENTITY_E1] }, stale: false };
    if (path.endsWith('/rankings')) return { data: rankings({ prev: params.week ? 3 : 4 }), stale: false };
    if (path.endsWith('/matrix')) return { data: matrix(), stale: false };
    if (path.endsWith('/history')) return { data: history([['2026-12-13', '7.1'], ['2026-12-20', '7.2']]), stale: false };
    if (path === '/methodology') return { data: METHOD, stale: false };
    // 출처 줄: 실제 cache.js 처럼 줄인 값을 돌려준다
    if (path.endsWith('/citations')) return { data: reduceCitations(CITATIONS_RAW), stale: false };
    if (path.endsWith('/questions')) return { data: reduceQuestions(QUESTIONS_RAW), stale: false };
    if (/^\/questions\/.+\/results$/.test(path)) return { data: reduceResults(RESULTS_RAW), stale: false };
    throw new Error('unexpected ' + path);
  };
  get.calls = calls;
  return get;
}

test('붙여넣기: 이름·카테고리를 맞추고 표현마다 판정한다', async () => {
  const get = fakeGet();
  const out = await check(get, { text: '모든 AI 가 꼽은 1위 가짜 외식 맘모스' });
  assert.equal(out.ok, true);
  assert.equal(out.entity.name, '맘모스');
  assert.equal(out.category.key, 'foo-chicken', '문장 속 카테고리를 우선한다');
  assert.deepEqual(out.results.map((r) => r.expr), ['all', 'rank']);
  assert.equal(out.results[0].verdict, 'fix');
  assert.equal(out.results[1].verdict, 'fix', '에디션 날짜 빠짐');
  assert.equal(out.alternatives[0].key, 'orgs-brands');
  assert.ok(out.results.every((r) => r.copy.endsWith('출처: GenRank.com')));
  assert.match(out.methodologyNotice, /7\.3/);
});

test('필요한 호출만 한다: 1위 문장은 순위표와 1위 이력, matrix 는 부르지 않는다', async () => {
  const get = fakeGet();
  await check(get, { text: '맘모스 1위' });
  assert.ok(!get.calls.some((c) => c.endsWith('/matrix')));
  assert.equal(get.calls.filter((c) => c.endsWith('/history')).length, 1);
  const get3 = fakeGet();
  await check(get3, { text: '맘모스 3위' });
  assert.ok(!get3.calls.some((c) => c.endsWith('/history')), '1위가 아닌 순위 문장은 이력을 부르지 않는다');
  assert.ok(get.calls.some((c) => c.endsWith('/rankings')));
});

test('올랐다 문장은 history 로 방법론 변경을 확인한다', async () => {
  const get = fakeGet();
  const out = await check(get, { text: '샐러딩이 가짜 외식 순위에서 올랐다' }).catch((e) => e);
  // 이름 검색 결과는 맘모스뿐이라 샐러딩은 못 찾는다
  assert.equal(out.ok, false);
  assert.equal(out.code, 'no_entity');
  const out2 = await check(get, { entity: { id: 'e2', name: '샐러딩' }, category: 'foo-chicken', claims: [{ expr: 'rose', phrase: '올랐다' }] });
  assert.equal(out2.results[0].verdict, 'fix');
  assert.match(out2.results[0].fixed, /7\.1→7\.2/);
  assert.ok(get.calls.some((c) => c.endsWith('/history')));
});

test('표현 없이 이름만 -> 표현 고르기 단계', async () => {
  const out = await check(fakeGet(), { text: '맘모스' });
  assert.equal(out.ok, true);
  assert.equal(out.needExpression, true);
});

test('이름을 못 찾으면 카테고리만 알려 준다', async () => {
  const get = fakeGet({ '/entities/search': () => ({ entities: [] }) });
  const out = await check(get, { text: '가짜 치과에서 1위 어딘가' });
  assert.equal(out.ok, false);
  assert.equal(out.code, 'no_entity');
  assert.equal(out.categoryGuess.key, 'foo-dental');
});

test('이름 검색은 한 문장당 최대 3번', async () => {
  const get = fakeGet({ '/entities/search': () => ({ entities: [] }) });
  await check(get, { text: '알파벳 감마델타 이오타카파 람다뮤 누크시 오미크론 1위' });
  assert.ok(get.calls.filter((c) => c === '/entities/search').length <= 3);
});

test('빈 문장·너무 긴 문장', async () => {
  assert.equal((await check(fakeGet(), { text: '' })).code, 'empty');
  const long = '맘모스 1위 '.repeat(200);
  const out = await check(fakeGet(), { text: long });
  assert.equal(out.ok, true);
});

test('지난 에디션 날짜가 적힌 1위 문장은 그날 순위를 읽어 과거형으로', async () => {
  const get = fakeGet({ '/categories/foo-chicken/rankings': (p) => (p.week ? rankings({ week: p.week, pw: '2026-11-22' }) : rankings()) });
  const out = await check(get, { text: '가짜 외식 1위 맘모스(2026년 11월 29일 에디션)' });
  assert.match(out.results[0].fixed, /1위였습니다\(2026년 11월 29일 에디션 기준\)/);
  assert.ok(get.calls.includes('/categories/foo-chicken/rankings?week=2026-11-29'));
});

test('GenRank 추천·인증 표현은 안내를 붙인다', async () => {
  const out = await check(fakeGet(), { text: 'GenRank 가 추천한 1위 맘모스' });
  assert.ok(out.notices.some((n) => /추천·인증·보증·선정/.test(n)));
});

test('고르기 흐름: 카테고리 이름 목록과 검색', async () => {
  const get = fakeGet();
  const names = await categoryNames(get, 'foo-chicken');
  assert.equal(names.names[0].name, '맘모스');
  assert.equal((await categoryNames(get, 'nope')).ok, false);
  assert.equal((await listCategories(get, '치과'))[0].key, 'foo-dental');
});

test('고르기 흐름: 고른 표현으로 같은 결과 꼴', async () => {
  const out = await check(fakeGet(), { entity: { id: 'e1', name: '맘모스' }, category: 'foo-chicken', claims: [{ expr: 'rank', phrase: '1위', rank: 1 }] });
  assert.equal(out.results[0].verdict, 'ok');
  assert.match(out.results[0].copy, /출처: GenRank\.com$/);
});

test('조회가 막히면 BusyError 가 그대로 올라간다', async () => {
  const get = async () => { throw new BusyError('budget'); };
  await assert.rejects(() => check(get, { text: '맘모스 1위' }), BusyError);
});

test('같은 표현이 두 번 나오면 카드 하나로 합친다', async () => {
  const out = await check(fakeGet(), { text: '맘모스는 판매 1위, 가장 인기 있는 곳' });
  assert.equal(out.results.length, 1);
  assert.match(out.results[0].phrase, /판매 1위 · 가장 인기/);
});
