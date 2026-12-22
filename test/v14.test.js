// 1.4: 첫 화면에서 분야를 바로 고르기, 고른 1위가 근소한지 알리기, 이름 뒤 조사
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLedger, _resetLedger, LEDGER_KEY } from '../src/ledger.js';
import { TRACKED } from '../src/tracked.js';
import { handlePage } from '../src/worker.js';
import { addDays } from '../src/format.js';

const N = { a: '세차의 요정', b: 'T-Station', c: '루이 비통' };
const W = (i) => addDays('2026-10-25', 7 * i);
/** 'ab3' 은 a 가 1위, b 가 2위, 점수 차 3% */
const raw = (seq, key, name) => ({
  category: { key, name_ko: name },
  weeks: seq.map((_, i) => ({ week_start: W(i), methodology_version: '7.2' })),
  entities: Object.entries(N).map(([id, n]) => ({ id, slug: `${id}-s`, name: n })),
  points: seq.flatMap((x, i) => [{ week_start: W(i), entity_id: x[0], rank: 1, score: 100 }, { week_start: W(i), entity_id: x[1], rank: 2, score: 100 - Number(x.slice(2)) }]),
});
const doc = buildLedger([
  raw(['ab9', 'ba9', 'ab9'], TRACKED[0], '세차'),
  raw(['cb2', 'cb2', 'cb20'], TRACKED[1], '가방'),
  raw(['ab1', 'ab1', 'ba1'], TRACKED[2], '타이어'),
], 1);
const home = async (q = '') => {
  _resetLedger();
  const env = { CACHE: { get: async (k) => (k === LEDGER_KEY ? JSON.stringify(doc) : null), put: async () => {} } };
  const r = await handlePage(new Request(`https://x.test/rank${q}`), env, { get: async () => { throw new Error('GenRank 를 부르면 안 된다'); }, now: () => new Date(`${W(2)}T06:00:00Z`) });
  assert.equal(r.status, 200);
  return r.text();
};
const part = (b, id, next) => b.slice(b.indexOf(`id="${id}"`), b.indexOf(next, b.indexOf(`id="${id}"`)));

test('첫 화면: 고르기와 복사 단추가 견본 글보다 먼저 나오고, 처음에는 바뀌었다 돌아온 분야가 골라져 있다', async () => {
  const b = await home();
  assert.ok(b.indexOf('id="pick"') < b.indexOf('id="copyembed"') && b.indexOf('id="copyembed"') < b.indexOf('id="letter"'));
  assert.match(b, new RegExp(`<option value="${TRACKED[0]}" selected>세차`));
  assert.match(part(b, 'scene', '</section>'), /10월 25일 1위도 11월 8일 1위도 세차의 요정입니다/);
});

test('?c= 로 고른 분야가 붙일 문장·복사할 HTML·견본 글에 함께 나온다. 모르는 열쇠는 처음 화면', async () => {
  const b = await home(`?c=${TRACKED[2]}`);
  const picked = part(b, 'picked', '</div>');
  assert.match(picked, /「타이어 1위 T-Station」/);
  assert.ok(picked.includes(`/live/${TRACKED[2]}/b.png?d=${W(2)}`));
  assert.match(part(b, 'scene', '</section>'), /<del>세차의 요정<\/del> <ins>T-Station<\/ins>/);
  assert.match(b, /<link rel="canonical" href="https:\/\/before-you-cite\.pages\.dev\/rank">/);
  for (const q of ['?c=none', '?c=%3Cscript%3E', '?c=']) assert.match(await home(q), new RegExp(`<option value="${TRACKED[0]}" selected>`));
});

test('고른 1위의 점수 차가 5% 미만이면 근소한 1위라고, 아니면 5% 이상일 때의 횟수를 알린다', async () => {
  assert.match(await home(`?c=${TRACKED[2]}`), /근소한 1위입니다\.<\/strong> 2위 세차의 요정, 점수 차 1\.0%\. 이만큼 근소하던 1위는 4번 중 1번/);
  const far = part(await home(`?c=${TRACKED[1]}`), 'picked', '</div>');
  assert.doesNotMatch(far, /근소한 1위입니다/);
  assert.match(far, /점수 차 20\.0%\. 5% 이상 앞서던 1위는 2번 중 2번/);
});

test('한 번도 안 바뀐 분야는 바뀌지 않았다고 적고 빨간 줄이 없다', async () => {
  const s = part(await home(`?c=${TRACKED[1]}`), 'scene', '</section>');
  assert.match(s, /가방 1위는 한 번도 바뀌지 않았습니다/);
  assert.doesNotMatch(s, /<del>/);
});

test('이름 바로 뒤에 받침을 따지지 않은 조사를 붙이지 않는다', async () => {
  for (const q of ['', `?c=${TRACKED[1]}`, `?c=${TRACKED[2]}`]) {
    const b = (await home(q)).replace(/<[^>]+>/g, '');
    for (const n of ['요정', 'T-Station', '비통']) assert.doesNotMatch(b, new RegExp(`${n}(와|가|를|는|로|였)(?![가-힣])`), `${n} ${q}`);
  }
});
