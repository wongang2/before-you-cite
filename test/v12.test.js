// 1.2: 1위 이력(에디션마다 맞았는지), 「내내」 판정, 장부 덧붙이기, 서버 화면, 달력
import test from 'node:test';
import assert from 'node:assert/strict';
import { toTimeline, changesOf, runsOf, recordOf, sentenceStatus, surveyOf, pickHero } from '../src/timeline.js';
import { buildLedger, appendEdition, timelineFrom, loadLedger, _resetLedger } from '../src/ledger.js';
import { TRACKED } from '../src/tracked.js';
import { judge } from '../src/judge.js';
import { findExpressions } from '../src/phrases.js';
import { handlePage } from '../src/worker.js';
import { calendar, parseSaved, fold } from '../src/ics.js';
import { addDays } from '../src/format.js';

const E = { a: { id: 'a', slug: 'a-s', name: '가나' }, b: { id: 'b', slug: 'b-s', name: '다라<b>' }, c: { id: 'c', slug: 'c-s', name: 'Eve' } };
const W0 = '2026-10-25';
/** 'abca' -> history 응답 원본. 버전은 자리마다 vers 로 */
function raw(seq, { key = TRACKED[0], name = '가짜 분야', vers } = {}) {
  const weeks = [...seq].map((_, i) => ({ week_start: addDays(W0, 7 * i), methodology_version: vers ? vers[i] : '7.2' }));
  return {
    category: { key, name_ko: name },
    weeks: [{ week_start: '2026-10-18', methodology_version: null }, ...weeks],
    entities: Object.values(E),
    points: [{ week_start: '2026-10-18', entity_id: 'c', rank: 1 }, ...[...seq].flatMap((x, i) => (x === '-' ? [] : [{ week_start: weeks[i].week_start, entity_id: x, rank: 1 }, { week_start: weeks[i].week_start, entity_id: x === 'a' ? 'b' : 'a', rank: 2 }]))],
  };
}
const T = (seq, o) => toTimeline(raw(seq, o));

test('이력: 버전 없는 옛 에디션은 빼고 에디션마다 1위만 남긴다. 줄인 값을 다시 넣어도 같다', () => {
  const tl = T('aab');
  assert.deepEqual(tl.weeks.map((w) => w.week_start), ['2026-10-25', '2026-11-01', '2026-11-08']);
  assert.deepEqual(tl.holders.map((h) => h.id), ['a', 'a', 'b']);
  assert.equal(toTimeline(tl), tl);
});

test('바뀐 횟수와 구간: 돌아온 1위를 따로 센다, 기록 없는 자리는 바뀐 것으로 세지 않는다', () => {
  assert.equal(changesOf(T('abcabaaaa')).length, 5);
  assert.deepEqual(runsOf(T('abcabaaaa')).map((r) => r.count), [1, 1, 1, 1, 1, 4]);
  assert.equal(changesOf(T('a-a')).length, 0);
  assert.equal(changesOf(T('a-b')).length, 0, '사이가 비면 언제 바뀌었는지 모르므로 세지 않는다');
});

test('문장 상태: 그대로·끝남·돌아옴·그때도 아님·한 번도 아님', () => {
  const w = (i) => addDays(W0, 7 * i);
  assert.equal(sentenceStatus(T('aaa'), 'a', w(0)).state, 'holds');
  const ex = sentenceStatus(T('aab'), 'a', w(1));
  assert.deepEqual([ex.state, ex.brokeAt, ex.replacedBy.id], ['expired', w(2), 'b']);
  assert.equal(sentenceStatus(T('aba'), 'a', w(0)).state, 'returned');
  assert.equal(sentenceStatus(T('aba'), 'a', w(1)).state, 'not_then');
  assert.equal(sentenceStatus(T('aaa'), 'b', w(1)).state, 'never');
  assert.equal(sentenceStatus(T('aab'), 'a', '1999-01-03').citedWeek, w(1), '없는 날짜면 마지막으로 맞았던 에디션');
});

test('모아 세기: 첫 에디션과 마지막 에디션, 계산 방법이 바뀐 자리', () => {
  const s = surveyOf([T('aba', { vers: ['4.0', '4.2', '4.2'] }), T('aab', { vers: ['4.0', '4.2', '4.2'] }), T('aaa', { vers: ['4.0', '4.2', '4.2'] })]);
  assert.deepEqual(s.ends, { all: 3, same: 2, returned: 1 });
  assert.equal(s.never, 1);
  assert.deepEqual(s.method, { changed: 1, steps: 3 });
  assert.deepEqual(s.noMethod, { changed: 2, steps: 3 });
});

test('첫 화면 분야: 처음과 끝이 같고 가장 많이 바뀐 곳, 없으면 가장 많이 바뀐 곳, 모두 그대로면 없음', () => {
  assert.equal(pickHero([T('abcb'), T('abaa'), T('ababa')]).changes, 4);
  assert.equal(pickHero([T('abcb'), T('aaab')]).returned, false);
  assert.equal(pickHero([T('aaaa')]), null);
});

test('「내내」 찾기: 숫자와 단위를 읽고, 1위와 겹치지 않는다', () => {
  const f = (t) => findExpressions(t).map((x) => [x.expr, x.weeks ?? x.rank ?? null]);
  assert.deepEqual(f('템퍼는 8주 연속 매트리스 1위'), [['streak', 8], ['rank', 1]]);
  assert.deepEqual(f('두 달 내내 1위'), [['streak', null], ['rank', 1]]);
  assert.deepEqual(f('2개월 내내 1위'), [['streak', 8], ['rank', 1]]);
  assert.deepEqual(f('줄곧 1위'), [['streak', null], ['rank', 1]]);
});

const facts = (tl, id) => ({ entity: E[id], category: { key: 'k', name_ko: '가짜 분야' }, timeline: tl, ranking: { week_start: tl.week_start } });
test('「내내」 판정: 처음과 끝만 1위면 사실과 다르다, 이어진 만큼만 고쳐 준다', () => {
  const r = judge({ expr: 'streak', phrase: '내내' }, facts(T('abcabaaaa'), 'a'));
  assert.equal(r.verdict, 'wrong');
  assert.match(r.headline, /5번 바뀌었/);
  assert.match(r.fixed, /4회 연속/);
  assert.equal(judge({ expr: 'streak', phrase: '4주 연속', weeks: 4 }, facts(T('abcabaaaa'), 'a')).verdict, 'ok');
  assert.equal(judge({ expr: 'streak', phrase: '5주 연속', weeks: 5 }, facts(T('abcabaaaa'), 'a')).verdict, 'wrong');
  assert.equal(judge({ expr: 'streak', phrase: '30주 연속', weeks: 30 }, facts(T('aaaa'), 'a')).verdict, 'na', '기록보다 긴 기간은 맞다고 하지 않는다');
  assert.equal(judge({ expr: 'streak', phrase: '내내' }, facts(T('bbbb'), 'a')).verdict, 'wrong');
  assert.equal(judge({ expr: 'streak', phrase: '내내' }, { ...facts(T('aaaa'), 'a'), timeline: null }).verdict, 'na');
});

const LED = () => buildLedger([raw('abcabaaaa', { name: '매트' }), raw('aaaaaaaab', { key: TRACKED[1], name: '가구' })], 1);
test('장부: 새 에디션을 한 번만 덧붙이고, 빠진 주와 없는 분야는 기록 없음으로 둔다', () => {
  const doc = LED();
  const last = doc.weeks.at(-1).week_start;
  assert.equal(appendEdition(doc, last, '7.2', [], 2), doc, '같은 에디션이면 그대로');
  const cats = [{ key: TRACKED[0], name_ko: '매트', leaders: [E.b] }];
  const n = appendEdition(doc, addDays(last, 14), '7.3', cats, 2);
  assert.equal(n.weeks.length, 11);
  assert.deepEqual(n.cats[TRACKED[0]].holders.slice(-2).map((h) => h && h.id), [null, 'b']);
  assert.deepEqual(n.cats[TRACKED[1]].holders.slice(-2), [null, null]);
  assert.equal(doc.weeks.length, 9, '옛 장부는 바꾸지 않는다');
});

const kv = (doc) => { const m = new Map([['ledger:v2', JSON.stringify(doc)]]); return { m, get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } }; };
test('장부 읽기: 새 에디션이 아직 안 열렸으면 두지 않고, 열렸으면 두 번만 불러 저장한다', async () => {
  _resetLedger();
  const doc = LED();
  const last = doc.weeks.at(-1).week_start; // 2026-12-20
  const env = { CACHE: kv(doc) };
  const calls = [];
  let open = false;
  const get = async (p) => { calls.push(p); return { data: p === '/categories' ? { categories: [{ key: TRACKED[0], name_ko: '매트', leaders: [E.c] }, { key: TRACKED[1], name_ko: '가구', leaders: [E.a] }] } : { week_start: open ? addDays(last, 7) : last, methodology_version: '7.3' } }; };
  const sun = new Date('2026-12-27T00:30:00+09:00');
  assert.equal((await loadLedger(env, get, sun)).weeks.length, 9);
  assert.equal(calls.length, 1);
  await loadLedger(env, get, new Date(sun.getTime() + 60e3));
  assert.equal(calls.length, 1, '30분 안에는 다시 묻지 않는다');
  open = true;
  const n = await loadLedger(env, get, new Date(sun.getTime() + 40 * 60e3));
  assert.equal(n.weeks.at(-1).methodology_version, '7.3');
  assert.equal(calls.length, 3);
  assert.equal(JSON.parse(env.CACHE.m.get('ledger:v2')).weeks.length, 10);
});

async function page(path, doc = LED(), opt = {}) {
  _resetLedger();
  const get = opt.get || (async (p) => { if (p === '/categories') return { data: { categories: [{ key: 'other', name_ko: '다른 분야', level: 3, leaders: [] }] } }; if (p.endsWith('/history')) return { data: raw('ab', { key: 'other' }) }; throw new Error('unexpected ' + p); });
  const res = await handlePage(new Request(`https://x.test${path}`), { CACHE: doc ? kv(doc) : { get: async () => null, put: async () => {} } }, { get, now: () => new Date('2026-12-22T00:00:00Z') });
  return res && { status: res.status, type: res.headers.get('content-type'), body: await res.text() };
}

test('첫 화면: 결과가 첫 HTML 에 들어 있고 이름은 이스케이프된다', async () => {
  const r = await page('/rank');
  assert.equal(r.status, 200);
  assert.match(r.body, /그사이 매트 1위는 다섯 번 바뀌었습니다/);
  assert.match(r.body, /<meta property="og:image"/);
  assert.match(r.body, /https:\/\/www\.genrank\.com\/ko-kr\/e\/a-s/);
  assert.match(r.body, /출처: GenRank\.com/);
  assert.ok(!r.body.includes('다라<b>'), '이름 속 꺾쇠가 그대로 나가지 않는다');
  assert.ok(!/undefined|NaN|\[object/.test(r.body));
});

test('분야·문장·목록·세는 법·사이트맵 주소가 열린다', async () => {
  for (const p of [`/c/${TRACKED[0]}`, `/s/${TRACKED[0]}/a?d=2026-10-25`, `/s/${TRACKED[1]}/a`, '/c/', '/method', '/sitemap.xml', '/robots.txt', '/c/other']) {
    const r = await page(p);
    assert.equal(r.status, 200, p);
    assert.ok(!/undefined|NaN|\[object/.test(r.body), p);
  }
  assert.match((await page(`/s/${TRACKED[1]}/a?d=2026-11-01`)).body, /12월 20일 에디션부터 1위는 다라&lt;b&gt;입니다/);
});

test('없는 분야·없는 이름·이상한 주소는 404, 장부가 없어도 첫 화면은 열린다', async () => {
  assert.equal((await page('/c/no-such')).status, 404);
  assert.equal((await page(`/s/${TRACKED[0]}/nobody`)).status, 404);
  assert.equal((await page('/c/%E0%A4%A')).status, 404);
  assert.equal(await page('/style.css'), null);
  assert.equal((await page('/', null)).status, 200);
});

test('달력: 넣어 둔 문장의 상태가 적히고, 줄은 75바이트를 넘지 않는다', () => {
  const doc = LED();
  const saved = parseSaved([`${TRACKED[1]}/a/2026-11-01`, 'x/y/z', '<script>'], doc);
  assert.equal(saved.length, 1);
  const ics = calendar(doc, saved, new Date('2026-12-22T00:00:00Z'));
  assert.match(ics, /SUMMARY:고칠 1위 문장 1개: 가구/);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 9);
  for (const l of ics.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.equal(fold('가'.repeat(60)).replace(/\r\n /g, ''), '가'.repeat(60));
});
