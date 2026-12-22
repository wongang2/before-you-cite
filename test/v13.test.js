// 1.3: 살아 있는 문장(그림), 근소한 1위, 붙이기
import test from 'node:test';
import assert from 'node:assert/strict';
import { toTimeline, gapSurvey, closeAt, holderOf } from '../src/timeline.js';
import { buildLedger, appendEdition, _resetLedger, LEDGER_KEY } from '../src/ledger.js';
import { TRACKED } from '../src/tracked.js';
import { liveState, liveSvg, liveNotes, embedHtml, wrap } from '../src/live.js';
import { handlePage } from '../src/worker.js';
import { addDays } from '../src/format.js';

const N = { a: '가나', b: '다라<b>', c: 'Eve & Co' };
const W = (i) => addDays('2026-10-25', 7 * i);
/** 'a5' 는 a 가 1위이고 2위와 5% 차이 */
function raw(seq, key = TRACKED[0], name = '매트', vers) {
  const other = (x) => (x === 'a' ? 'b' : 'a');
  return {
    category: { key, name_ko: name },
    weeks: seq.map((_, i) => ({ week_start: W(i), methodology_version: vers ? vers[i] : '7.2' })),
    entities: Object.entries(N).map(([id, n]) => ({ id, slug: `${id}-s`, name: n })),
    points: seq.flatMap((x, i) => [{ week_start: W(i), entity_id: x[0], rank: 1, score: 100 }, { week_start: W(i), entity_id: other(x[0]), rank: 2, score: 100 - Number(x.slice(1)) }]),
  };
}

test('근소한 1위: 점수 차와 2위 이름을 남기고, 다음 에디션에 바뀐 횟수를 선마다 센다', () => {
  const tl = toTimeline(raw(['a3', 'b4.9', 'b5', 'b30', 'a1'], undefined, undefined, ['1', '1', '1', '2', '2']));
  assert.deepEqual(tl.holders[0], { id: 'a', slug: 'a-s', name: '가나', gap: 3, second: '다라<b>' });
  assert.deepEqual(gapSurvey([tl], 0, 5), { all: 2, changed: 1 });
  assert.deepEqual(gapSurvey([tl], 5, 101), { all: 2, changed: 1 });
  assert.deepEqual(gapSurvey([tl], 5, 101, true), { all: 1, changed: 1 }, '계산 방법이 바뀐 자리는 뺀다');
  assert.equal(closeAt([tl], 4).length, 1);
  assert.equal(closeAt([tl], 2).length, 0, '정확히 5% 는 근소하지 않다');
});

test('점수나 2위가 없으면 차이를 지어내지 않는다', () => {
  assert.deepEqual(holderOf({ id: 'a', slug: 's', name: 'n' }, 100, null, undefined), { id: 'a', slug: 's', name: 'n' });
  assert.deepEqual(holderOf({ id: 'a', slug: 's', name: 'n' }, 0, { name: 'x' }, 0), { id: 'a', slug: 's', name: 'n' });
  const old = toTimeline({ ...raw(['a3', 'b3']), points: raw(['a3', 'b3']).points.filter((p) => p.rank === 1) });
  assert.deepEqual(gapSurvey([old], 0, 101), { all: 0, changed: 0 });
});

test('새 에디션을 덧붙일 때 분야 목록의 1·2위 점수로 차이를 센다', () => {
  const doc = buildLedger([raw(['a3'])], 1);
  const n = appendEdition(doc, W(1), '7.3', [{ key: TRACKED[0], name_ko: '매트', leaders: [{ id: 'b', slug: 'b-s', name: '나', score: 200 }, { id: 'a', slug: 'a-s', name: '가', score: 190 }] }], 2);
  assert.deepEqual(n.cats[TRACKED[0]].holders[1], { id: 'b', slug: 'b-s', name: '나', gap: 5, second: '가' });
});

test('살아 있는 문장: 바뀌면 옛 이름에 줄, 돌아오면 그대로, 1위인 적 없으면 그리지 않는다', () => {
  const tl = toTimeline(raw(['a3', 'b3', 'a3']));
  assert.equal(liveState(tl, 'a', W(0)).ok, true);
  const mid = liveState(tl, 'a', W(0), W(1));
  assert.deepEqual([mid.ok, mid.now], [false, '다라<b>']);
  assert.deepEqual(liveNotes(mid), ['10월 25일 에디션에는 1위였습니다', '출처: GenRank.com 2026년 11월 1일 에디션']);
  assert.match(liveSvg(mid), /class="cut"/);
  assert.ok(!liveSvg(mid).includes('다라<b>'), '이름 속 꺾쇠는 바꿔 적는다');
  assert.ok(!liveSvg(liveState(tl, 'a', W(0))).includes('class="cut"'));
  assert.equal(liveState(tl, 'c', W(0)), null);
  assert.equal(liveState(tl, 'none', W(0)), null);
  assert.match(liveNotes(liveState(tl, 'a', W(1), W(1)))[0], /1위가 아니었습니다/, '1위가 아니었던 날짜로 1위 표시를 만들 수 없다');
});

test('줄 나눔: 앞뒤 글이 빠지지 않고 줄 끝 빈칸만 없앤다', () => {
  const l = wrap([['「아주 긴 분야 이름 1위 ', ''], ['Very Long Brand Name Here', 'old'], ['」', '']], 10);
  assert.ok(l.length > 2);
  assert.equal(l.flat().map((x) => x[0]).join('').replace(/ /g, ''), '「아주긴분야이름1위VeryLongBrandNameHere」');
});

const page = async (path, doc) => {
  _resetLedger();
  const env = { CACHE: { get: async (k) => (k === LEDGER_KEY && doc ? JSON.stringify(doc) : null), put: async () => {} }, ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
  return handlePage(new Request(`https://x.test${path}`), env, { get: async (p) => { if (p === '/categories') return { data: { categories: [] } }; throw new Error(p); }, now: () => new Date(`${doc.weeks.at(-1).week_start}T03:00:00Z`) });
};
test('첫 화면: 붙일 분야, 근소한 1위, 넘겨 보는 90칸이 첫 HTML 에 있다. 그림 주소는 이름이 없으면 404', async () => {
  const doc = buildLedger([raw(['a3', 'b3', 'a3']), raw(['b2', 'b2', 'a4'], TRACKED[1], '가구')], 1);
  const r = await page('/rank', doc);
  const b = await r.text();
  assert.match(b, /근소한 1위는 4번 중 3번/);
  assert.match(b, /<option value="/);
  assert.match(b, /live\/[^"&]+\.png\?d=2026-11-08/);
  assert.match(b, /data-b="001"/);
  assert.ok(!/undefined|NaN|\[object|<b>다|다라<b>/.test(b));
  const s = await page(`/live/${TRACKED[0]}/a.svg?d=2026-10-25`, doc);
  assert.equal(s.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
  assert.equal((await page(`/live/${TRACKED[0]}/c.svg`, doc)).status, 404);
  assert.equal((await page('/live/no-such/a.png', doc)).status, 404);
});

test('붙일 HTML: 대체 글은 날짜가 들어 언제 읽어도 맞고, 이름 속 따옴표가 속성을 깨지 않는다', () => {
  const tl = toTimeline(raw(['a3']));
  const h = embedHtml('https://x.test', tl, { id: 'q', name: 'A"B' }, W(0));
  assert.match(h, /1위\(2026년 10월 25일 에디션\)/);
  assert.match(h, /A&quot;B/);
});

test('아무도 화면을 열지 않은 주에도 그림 요청 하나가 새 에디션을 덧붙이고, 고쳐진 그림을 돌려준다', async () => {
  _resetLedger();
  const doc = buildLedger([raw(['a3', 'a3'])], 1); // 마지막 에디션 11월 1일
  const saved = {};
  const calls = [];
  const env = { CACHE: { get: async (k) => saved[k] ?? (k === LEDGER_KEY ? JSON.stringify(doc) : null), put: async (k, v) => { saved[k] = v; } } };
  const get = async (p) => {
    calls.push(p);
    return { data: p === '/categories' ? { categories: [{ key: TRACKED[0], name_ko: '매트', leaders: [{ id: 'c', slug: 'c-s', name: 'Eve & Co', score: 200 }, { id: 'a', slug: 'a-s', name: '가나', score: 198 }] }] } : { week_start: W(2), methodology_version: '7.3' } };
  };
  const r = await handlePage(new Request(`https://x.test/live/${TRACKED[0]}/a.svg?d=2026-10-25`), env, { get, now: () => new Date(`${W(2)}T06:00:00Z`) });
  const b = await r.text();
  assert.match(b, /class="cut"/);
  assert.match(b, /Eve &amp; Co/);
  assert.match(b, /2026년 11월 8일 에디션/);
  assert.deepEqual(calls, [`/categories/${TRACKED[0]}/rankings`, '/categories']);
  assert.equal(JSON.parse(saved[LEDGER_KEY]).cats[TRACKED[0]].holders[2].gap, 1, '2위와의 점수 차도 같은 호출로 채운다');
});

test('이름이 나온 줄마다 GenRank.com 분야 쪽 링크가 있고, 다시 온 사람에게 보일 숫자가 첫 HTML 에 있다', async () => {
  const doc = buildLedger([raw(['a3', 'b3', 'a3']), raw(['b2', 'b2', 'a4'], TRACKED[1], '가구')], 1);
  const b = await (await page('/rank', doc)).text();
  const rows = b.match(/<li><a href="\/c\/[^]*?<\/li>/g);
  assert.ok(rows.length >= 3);
  for (const r of rows) assert.match(r, /class="src" href="https:\/\/www\.genrank\.com\//);
  assert.match(b, /id="picked"[^]*?출처: <a href="https:\/\/www\.genrank\.com\/ko-kr\/c\//);
  const since = JSON.parse(b.match(/data-since="([^"]+)"/)[1].replace(/&quot;/g, '"'));
  assert.deepEqual(since.map((x) => x[2]), [1, 2, 0]);
});

test('조사: 받침·ㄹ받침·숫자·영문 뒤의 「으로/로」', async () => {
  const { toward } = await import('../src/format.js');
  assert.deepEqual(['시몬스', '한샘', '서울', '4.2', '7.3', '5.0', 'IKEA'].map(toward), ['시몬스로', '한샘으로', '서울로', '4.2로', '7.3으로', '5.0으로', 'IKEA(으)로']);
});

test('GenRank.com 링크는 실제로 있는 꼴만 쓴다(분야·브랜드·질문·지수·규칙·방법론)', async () => {
  const doc = buildLedger([raw(['a3', 'b3', 'a3']), raw(['b2', 'b2', 'a4'], TRACKED[1], '가구')], 1);
  for (const p of ['/rank', '/c/', '/method']) {
    const b = await (await page(p, doc)).text();
    for (const [u] of b.matchAll(/https:\/\/www\.genrank\.com[^"' <&]*/g)) assert.match(u, /^https:\/\/www\.genrank\.com(\/ko-kr(\/[ceq]\/[^/]+)?|\/mark|\/methodology|\/)?$/, `${p} ${u}`);
  }
});
