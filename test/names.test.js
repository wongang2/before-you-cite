import test from 'node:test';
import assert from 'node:assert/strict';
import { candidateNames, pickEntity, searchCategories, findLeaderNames, findCategoriesInText, chooseCategory, norm } from '../src/names.js';
import { findExpressions } from '../src/phrases.js';
import { CATS, ENTITY_E1 } from './fixtures.js';

test('이름 후보: 표현·카테고리 낱말을 빼고 긴 것부터', () => {
  const text = '모든 AI 가 꼽은 1위 가짜 외식 맘모스';
  const spans = findExpressions(text).map((s) => [s.start, s.end]);
  const c = candidateNames(text, { remove: spans, categoryNames: ['가짜 외식'] });
  assert.equal(c[0], '맘모스');
  assert.ok(!c.includes('AI'));
});
test('이름 후보: 조사를 떼어 낸다', () => {
  assert.ok(candidateNames('샐러딩이 올랐다').includes('샐러딩'));
});
test('상위 3 이름을 문장에서 로컬로 찾는다(API 호출 없음)', () => {
  const hits = findLeaderNames('모든 AI 가 꼽은 1위 맘모스', CATS);
  assert.equal(hits[0].id, 'e1');
  assert.deepEqual([...hits[0].leads], ['foo-chicken']);
});
test('문장 속 카테고리 이름 찾기(띄어쓰기 무시)', () => {
  assert.equal(findCategoriesInText('가짜외식 1위', CATS)[0].key, 'foo-chicken');
});
test('pickEntity: 이름이 문장에 있는 정확·별칭 결과만 고른다', () => {
  const ok = pickEntity([ENTITY_E1], '1위 맘모스');
  assert.equal(ok.id, 'e1');
  assert.equal(pickEntity([ENTITY_E1], '1위 다른곳'), null);
  const loose = { ...ENTITY_E1, match: { kind: 'semantic', score: 0.5 } };
  assert.equal(pickEntity([loose], '맘모스'), null, '의미 유사 결과는 받지 않는다');
  assert.equal(pickEntity([{ ...ENTITY_E1, categories: [] }], '맘모스'), null);
  assert.equal(pickEntity([], '맘모스'), null);
});
test('카테고리 고르기: 문장 > 상위 3 > 첫째', () => {
  const ec = ENTITY_E1.categories;
  assert.equal(chooseCategory(ec, [{ key: 'orgs-brands' }], null).key, 'orgs-brands');
  assert.equal(chooseCategory(ec, [], new Set(['foo-chicken'])).key, 'foo-chicken');
  assert.equal(chooseCategory(ec, [], null).key, 'orgs-brands');
  assert.equal(chooseCategory([], [], null), null);
});
test('카테고리 검색: 이름 정확>앞부분>포함, 상위 3 이름으로도 찾는다', () => {
  assert.equal(searchCategories(CATS, '가짜 치과')[0].key, 'foo-dental');
  assert.equal(searchCategories(CATS, '치과')[0].key, 'foo-dental');
  assert.equal(searchCategories(CATS, '버거왕')[0].key, 'foo-chicken');
  assert.deepEqual(searchCategories(CATS, ''), []);
  assert.equal(norm('맘 스터치!'), '맘스터치');
});
