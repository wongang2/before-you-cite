import test from 'node:test';
import assert from 'node:assert/strict';
import { findExpressions, findEditionDate, mentionsEdition, findEndorsement } from '../src/phrases.js';

const exprs = (t) => findExpressions(t).map((x) => x.expr);

test('다섯 표현을 낱말 규칙으로 찾는다', () => {
  assert.deepEqual(exprs('모든 AI 가 꼽은 1위 치킨 맘스터치'), ['all', 'rank']);
  assert.deepEqual(exprs('샐러디가 순위에서 올랐다'), ['rose']);
  assert.deepEqual(exprs('AI 가 가장 많이 추천한 치과'), ['most']);
  assert.deepEqual(exprs('소비자가 가장 선호하는 곳'), ['popular']);
  assert.deepEqual(exprs('가장 인기 있는 브랜드'), ['popular']);
  assert.deepEqual(exprs('이번 주 급상승한 브랜드'), ['rose']);
  assert.deepEqual(exprs('새로 진입했다'), ['rose']);
});

test('「판매 1위」는 인기 표현 하나로만 잡고 1위를 따로 세지 않는다', () => {
  const r = findExpressions('판매 1위 브랜드');
  assert.equal(r.length, 1);
  assert.equal(r[0].expr, 'popular');
});

test('순위 숫자를 읽는다', () => {
  const r = findExpressions('3위에 올랐다');
  assert.deepEqual(r.map((x) => x.expr), ['rank', 'rose']);
  assert.equal(r[0].rank, 3);
});

test('표현이 없으면 빈 목록, 「위치」「다양한」은 오탐하지 않는다', () => {
  assert.deepEqual(exprs('오늘 날씨가 좋습니다'), []);
  assert.deepEqual(exprs('위치가 좋은 매장'), []);
  assert.deepEqual(exprs('AI 다양한 서비스'), []);
  assert.deepEqual(exprs(''), []);
});

test('에디션 날짜와 추천·인증 표현', () => {
  assert.equal(findEditionDate('2026년 11월 29일 에디션 1위', '2026'), '2026-11-29');
  assert.equal(findEditionDate('11월 29일 에디션', '2026'), '2026-11-29');
  assert.equal(findEditionDate('1위', '2026'), null);
  assert.ok(mentionsEdition('12월 20일 에디션'));
  assert.ok(!mentionsEdition('1위'));
  assert.ok(findEndorsement('GenRank 가 추천한 곳'));
  assert.ok(findEndorsement('GenRank.com 인증 1위'));
  assert.equal(findEndorsement('GenRank 지수 1위'), null);
});
