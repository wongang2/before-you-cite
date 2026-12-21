import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, methodologyChange, nextMethodologyNotice, SOURCE_LINE } from '../src/judge.js';
import { matrix, history, METHOD } from './fixtures.js';

const entity = (id, name) => ({ id, name });
const category = { key: 'foo-chicken', name_ko: '가짜 외식' };
const ranking = (rank, previous_rank, extra = {}) => ({ week_start: '2026-12-20', previous_week: '2026-12-13', methodology_version: '7.2', rank, previous_rank, ...extra });
const facts = (o = {}) => ({ entity: entity('e1', '맘모스'), category, ranking: ranking(1, 1), matrix: matrix(), history: history([['2026-12-13', '7.2'], ['2026-12-20', '7.2']]), methodology: METHOD, sentence: { hasCategory: false, hasEdition: false }, ...o });

// --- 1위 ---
test('1위: 같음(카테고리·에디션 빠짐) -> 고침, 고친 문장은 판정표 꼴', () => {
  const r = judge({ expr: 'rank', phrase: '1위', rank: 1 }, facts());
  assert.equal(r.verdict, 'fix');
  assert.match(r.fixed, /맘모스는 가짜 외식 GenRank\.com 1위\(2026년 12월 20일 에디션\)/);
  assert.ok(r.copy.endsWith(SOURCE_LINE));
  assert.match(r.copy, /https:\/\/www\.genrank\.com\/ko-kr\/c\/foo-chicken/);
});
test('1위: 같음 + 카테고리·에디션 다 적음 -> 그대로 써도 됨', () => {
  const r = judge({ expr: 'rank', phrase: '1위', rank: 1 }, facts({ sentence: { hasCategory: true, hasEdition: true } }));
  assert.equal(r.verdict, 'ok');
});
test('1위: 다름 -> 사실과 다름, 실측 순위로 고침', () => {
  const r = judge({ expr: 'rank', phrase: '1위', rank: 1 }, facts({ entity: entity('e2', '샐러딩'), ranking: ranking(2, 3) }));
  assert.equal(r.verdict, 'wrong');
  assert.match(r.headline, /2위/);
  assert.match(r.fixed, /2위/);
});
test('1위: 순위표에 없음(null) -> 확인 불가, 고친 문장 없음', () => {
  const r = judge({ expr: 'rank', phrase: '1위', rank: 1 }, facts({ ranking: ranking(null, null) }));
  assert.equal(r.verdict, 'na');
  assert.equal(r.fixed, '');
  assert.equal(r.copy, '');
});
test('1위: 지난 에디션이면 과거형, 최신 순위를 따로 알림', () => {
  const r = judge({ expr: 'rank', phrase: '1위', rank: 1 }, facts({ ranking: ranking(1, 1, { week_start: '2026-11-29' }), latest: { week_start: '2026-12-20', rank: 4 }, sentence: { hasCategory: true, hasEdition: true } }));
  assert.match(r.fixed, /1위였습니다\(2026년 11월 29일 에디션 기준\)/);
  assert.ok(r.notes.some((n) => /지금도 1위인 것처럼 쓰지 않습니다/.test(n) && /4위/.test(n)));
});
test('1위: 고르기 흐름(문장 없음)에서 맞으면 ok', () => {
  const r = judge({ expr: 'rank', phrase: '1위', rank: 1 }, facts({ sentence: { none: true } }));
  assert.equal(r.verdict, 'ok');
});

// --- 가장 많이 추천 ---
test('가장 많이: 언급 최다 같음 -> 숫자를 붙여 살림', () => {
  const r = judge({ expr: 'most', phrase: '가장 많이 추천' }, facts({ matrix: matrix({ e1: [5, 9], e3: [5, 2] }) }));
  assert.equal(r.verdict, 'fix');
  assert.match(r.fixed, /최근 4주\(11월 29일 주~12월 20일 주\) AI 답변 10건 중 10건에서 언급/);
  assert.match(r.fixed, /최다/);
});
test('가장 많이: 다름 -> 지수 순위로 고치고 더 많은 이름을 댄다', () => {
  const r = judge({ expr: 'most', phrase: '가장 많이 추천' }, facts());
  assert.equal(r.verdict, 'wrong');
  assert.match(r.fixed, /가짜 외식 GenRank\.com 1위\(2026년 12월 20일 에디션, 언급 횟수는 버거왕 이\(가\) 더 많음\)/);
});
test('가장 많이: 표에 없음(null) -> 확인 불가', () => {
  const r = judge({ expr: 'most', phrase: '가장 많이 추천' }, facts({ entity: entity('zz', '없는곳') }));
  assert.equal(r.verdict, 'na');
});
test('가장 많이: 동률은 단독 최다로 쓰지 않는다', () => {
  const r = judge({ expr: 'most', phrase: '가장 많이 추천' }, facts({ matrix: matrix({ e1: [5, 9], e3: [5, 9] }) }));
  assert.match(r.headline, /같아/);
  assert.match(r.fixed, /공동/);
});

// --- 모든 AI 가 ---
test('모든 AI 가: 전부 언급이어도 고침(건수·서비스별 숫자)', () => {
  const r = judge({ expr: 'all', phrase: '모든 AI 가' }, facts());
  assert.equal(r.verdict, 'fix');
  assert.match(r.fixed, /최근 4주\(11월 29일 주~12월 20일 주\) 동안 측정한 AI 서비스 2곳 모두에서 한 번 이상 언급됐습니다\(답변 10건 중 3건\)/);
  assert.equal(r.numbers.length, 2, 'observed 서비스는 세지 않는다');
});
test('모든 AI 가: 일부만 언급 -> 사실과 다름', () => {
  const m = matrix();
  m.rows[0].cells[1].mentions = 0;
  const r = judge({ expr: 'all', phrase: '모든 AI 가' }, facts({ matrix: m }));
  assert.equal(r.verdict, 'wrong');
  assert.match(r.fixed, /2곳 중 1곳/);
});
test('모든 AI 가: 어디서도 언급 없음', () => {
  const r = judge({ expr: 'all', phrase: '모든 AI 가' }, facts({ entity: entity('e2', '샐러딩') }));
  assert.equal(r.verdict, 'wrong');
  assert.match(r.headline, /어디에서도/);
});
test('모든 AI 가: matrix 행이 없으면(null) 확인 불가', () => {
  const r = judge({ expr: 'all', phrase: '모든 AI 가' }, facts({ matrix: null }));
  assert.equal(r.verdict, 'na');
});

// --- 올랐다 ---
test('올랐다: 올랐고 방법론 같음 -> 맞음', () => {
  const r = judge({ expr: 'rose', phrase: '올랐다' }, facts({ entity: entity('e2', '샐러딩'), ranking: ranking(2, 4) }));
  assert.equal(r.verdict, 'ok');
  assert.match(r.fixed, /지난 에디션 가짜 외식 4위에서 이번 에디션 2위로 올랐습니다$/);
});
test('올랐다: 방법론 변경(작은 버전)이 끼면 변경 사실을 붙인다', () => {
  const r = judge({ expr: 'rose', phrase: '올랐다' }, facts({ ranking: ranking(2, 4), history: history([['2026-12-13', '7.1'], ['2026-12-20', '7.2']]) }));
  assert.equal(r.verdict, 'fix');
  assert.match(r.fixed, /\(그 사이 계산 방법 7\.1→7\.2 변경\)/);
  assert.ok(r.notes.some((n) => /계산 방법이 바뀌었습니다\(7\.1→7\.2\)/.test(n)));
});
test('올랐다: 큰 버전이 다르면 비교할 수 없다고 알린다', () => {
  const r = judge({ expr: 'rose', phrase: '올랐다' }, facts({ ranking: ranking(2, 4), history: history([['2026-12-13', '4.3'], ['2026-12-20', '7.2']]) }));
  assert.ok(r.notes.some((n) => /큰 버전/.test(n)));
});
test('올랐다: previous_rank null -> 비교 문장을 주지 않음', () => {
  const r = judge({ expr: 'rose', phrase: '올랐다' }, facts({ ranking: ranking(2, null) }));
  assert.equal(r.verdict, 'fix');
  assert.doesNotMatch(r.fixed, /올랐|에서 이번/);
  assert.match(r.fixed, /2위\(2026년 12월 20일 에디션\)/);
});
test('올랐다: 같은 순위·내려간 경우는 사실과 다름', () => {
  assert.equal(judge({ expr: 'rose', phrase: '올랐다' }, facts({ ranking: ranking(2, 2) })).verdict, 'wrong');
  const r = judge({ expr: 'rose', phrase: '올랐다' }, facts({ ranking: ranking(3, 2) }));
  assert.equal(r.verdict, 'wrong');
  assert.match(r.fixed, /내려갔습니다/);
});
test('올랐다: history 에 지난 주 버전이 없으면 알 수 없음 안내', () => {
  const r = judge({ expr: 'rose', phrase: '올랐다' }, facts({ ranking: ranking(2, 4), history: null }));
  assert.ok(r.notes.some((n) => /확인하지 못했습니다/.test(n)));
});
test('다음 방법론 예고(7.3, 값은 API 에서)', () => {
  assert.match(nextMethodologyNotice(METHOD, '2026-12-20'), /7\.3 이 2026년 12월 27일 에디션부터 적용/);
  const none = nextMethodologyNotice({ current: { version: '7.3' }, next: null }, '2026-12-27');
  assert.equal(none, null);
  assert.equal(nextMethodologyNotice(METHOD, '2026-12-27'), null, '적용일 이후 에디션에는 예고를 붙이지 않는다');
});

// --- 가장 인기 ---
test('가장 인기: 항상 고침(뒷받침 필드 없음), 최다면 언급 숫자로', () => {
  const r = judge({ expr: 'popular', phrase: '가장 인기' }, facts({ matrix: matrix({ e1: [5, 9], e3: [5, 2] }) }));
  assert.equal(r.verdict, 'fix');
  assert.match(r.fixed, /AI 답변에서 가장 자주 언급된/);
  assert.match(r.fixed, /판매·품질 순위가 아닙니다/);
});
test('가장 인기: 최다가 아니면 순위 문장으로', () => {
  const r = judge({ expr: 'popular', phrase: '판매 1위' }, facts());
  assert.equal(r.verdict, 'fix');
  assert.match(r.fixed, /가짜 외식 GenRank\.com 1위\(2026년 12월 20일 에디션\)/);
  assert.match(r.fixed, /판매·품질 순위가 아닙니다/);
});
test('가장 인기: 순위표에도 없으면(null) 확인 불가', () => {
  const r = judge({ expr: 'popular', phrase: '가장 인기' }, facts({ entity: entity('zz', '없는곳'), ranking: ranking(null, null) }));
  assert.equal(r.verdict, 'na');
});

test('methodologyChange: 같음/작은 변경/큰 변경/모름', () => {
  const w = history([['a', '7.1'], ['b', '7.1'], ['c', '7.2'], ['d', '4.3']]).weeks;
  assert.equal(methodologyChange(w, 'a', 'b'), null);
  assert.deepEqual(methodologyChange(w, 'b', 'c'), { from: '7.1', to: '7.2', major: false });
  assert.equal(methodologyChange(w, 'c', 'd').major, true);
  assert.equal(methodologyChange(w, 'zz', 'd').unknown, true);
});
