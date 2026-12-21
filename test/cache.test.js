import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGetter, _resetForTests } from '../src/cache.js';
import { genrankFetch, BusyError } from '../src/genrank.js';

const mkKv = () => {
  const m = new Map();
  return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, m };
};

function setup({ budget = 5, now = new Date('2026-12-22T03:00:00Z'), fail } = {}) {
  _resetForTests();
  let calls = 0;
  const clock = { t: now };
  const kv = mkKv();
  const env = { CACHE: kv, DAILY_BUDGET: String(budget) };
  const get = makeGetter(env, {
    now: () => clock.t,
    genrankFetch: async (e, path, params) => { calls++; if (fail?.()) throw new BusyError('unavailable'); return { path, params, n: calls }; },
  });
  return { get, clock, kv, calls: () => calls };
}

test('같은 주·같은 요청은 한 번만 부른다', async () => {
  const s = setup();
  const a = await s.get('/categories/x/rankings', { limit: 100 });
  const b = await s.get('/categories/x/rankings', { limit: 100 });
  assert.equal(s.calls(), 1);
  assert.equal(a.data.n, b.data.n);
  assert.equal((await s.get('/categories/x/rankings', { limit: 50 })).data.n, 2, '다른 요청은 따로');
});

test('동시에 같은 요청이 와도 한 번만 부른다', async () => {
  const s = setup();
  await Promise.all([s.get('/m', {}), s.get('/m', {}), s.get('/m', {})]);
  assert.equal(s.calls(), 1);
});

test('하루 예산이 바닥나면 새 호출을 하지 않고 저장된 값만 쓴다', async () => {
  const s = setup({ budget: 2 });
  await s.get('/a');
  await s.get('/b');
  await assert.rejects(() => s.get('/c'), (e) => e instanceof BusyError && e.reason === 'budget');
  assert.equal(s.calls(), 2);
  // 신선 기간이 지난 값은 예산이 없어도 묵은 값으로 응답(stale)
  s.clock.t = new Date(s.clock.t.getTime() + 7 * 3600e3);
  const r = await s.get('/a');
  assert.equal(r.stale, true);
  assert.equal(s.calls(), 2);
});

test('날이 바뀌면(KST 자정) 예산이 새로 시작한다', async () => {
  const s = setup({ budget: 1 });
  await s.get('/a');
  await assert.rejects(() => s.get('/b'), BusyError);
  s.clock.t = new Date('2026-12-23T03:00:00Z');
  await s.get('/b');
  assert.equal(s.calls(), 2);
});

test('일요일은 기본 한도라 예산을 낮춘다', async () => {
  const s = setup({ budget: 800, now: new Date('2026-12-27T03:00:00Z') });
  for (let i = 0; i < 60; i++) await s.get('/p' + i);
  await assert.rejects(() => s.get('/p-over'), BusyError);
});

test('GenRank 가 응답하지 않으면 저장해 둔 묵은 값으로 답한다', async () => {
  let down = false;
  const s = setup({ fail: () => down });
  await s.get('/a');
  s.clock.t = new Date(s.clock.t.getTime() + 7 * 3600e3);
  down = true;
  const r = await s.get('/a');
  assert.equal(r.stale, true);
  await assert.rejects(() => s.get('/never-cached'), BusyError);
});

test('에디션(일요일)이 바뀌면 캐시 키가 바뀌어 다시 부른다', async () => {
  const s = setup({ now: new Date('2026-12-26T03:00:00Z') });
  await s.get('/a');
  s.clock.t = new Date('2026-12-26T04:00:00Z');
  await s.get('/a');
  assert.equal(s.calls(), 1);
  s.clock.t = new Date('2026-12-27T04:00:00Z');
  await s.get('/a');
  assert.equal(s.calls(), 2);
});

// --- genrankFetch: 429 는 기다렸다 한 번만 ---
const res = (status, body, headers = {}) => ({ status, ok: status < 400, headers: new Headers(headers), json: async () => body });

test('429 RATE_LIMITED 는 기다렸다 한 번만 다시 부른다', async () => {
  let n = 0;
  const waits = [];
  const out = await genrankFetch({ GENRANK_API_KEY: 'k' }, '/x', {}, {
    fetchFn: async () => (++n === 1 ? res(429, { code: 'RATE_LIMITED', retry_after_seconds: 3 }) : res(200, { ok: 1 })),
    sleep: async (ms) => waits.push(ms),
  });
  assert.deepEqual(out, { ok: 1 });
  assert.deepEqual(waits, [3000]);
  assert.equal(n, 2);
});

test('429 가 두 번 이어지면 BusyError(rate), 대기가 길면 바로 포기', async () => {
  let n = 0;
  await assert.rejects(
    () => genrankFetch({ GENRANK_API_KEY: 'k' }, '/x', {}, { fetchFn: async () => { n++; return res(429, { code: 'RATE_LIMITED', retry_after_seconds: 1 }); }, sleep: async () => {} }),
    (e) => e instanceof BusyError && e.reason === 'rate',
  );
  assert.equal(n, 2, '한 번만 다시');
  let m = 0;
  await assert.rejects(
    () => genrankFetch({ GENRANK_API_KEY: 'k' }, '/x', {}, { fetchFn: async () => { m++; return res(429, { code: 'RATE_LIMITED', retry_after_seconds: 55 }); }, sleep: async () => {} }),
    BusyError,
  );
  assert.equal(m, 1);
});

test('QUOTA_EXCEEDED·503·키 없음', async () => {
  await assert.rejects(() => genrankFetch({ GENRANK_API_KEY: 'k' }, '/x', {}, { fetchFn: async () => res(429, { code: 'QUOTA_EXCEEDED' }) }), (e) => e.reason === 'quota');
  await assert.rejects(() => genrankFetch({ GENRANK_API_KEY: 'k' }, '/x', {}, { fetchFn: async () => res(503, {}) }), (e) => e.reason === 'unavailable');
  await assert.rejects(() => genrankFetch({}, '/x', {}), (e) => e.reason === 'nokey');
});

test('요청에 language=ko 와 Bearer 헤더가 붙고 키는 URL 에 없다', async () => {
  let seen;
  await genrankFetch({ GENRANK_API_KEY: 'secret-value' }, '/categories', { limit: 5 }, { fetchFn: async (url, init) => { seen = { url, init }; return res(200, {}); } });
  assert.match(seen.url, /language=ko/);
  assert.ok(!seen.url.includes('secret-value'));
  assert.equal(seen.init.headers.Authorization, 'Bearer secret-value');
});
