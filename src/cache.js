// 주 단위 캐시와 하루 호출 예산. 저장소는 Cloudflare KV(CACHE 바인딩), 없으면 메모리만 쓴다.
// 같은 요청은 같은 주 안에서 GenRank 를 다시 부르지 않는다. 예산이 바닥나면 저장해 둔 값만 쓴다.

import { genrankFetch, BusyError } from './genrank.js';
import { kstDate, kstWeekStart } from './format.js';

const FRESH_SECONDS = { default: 6 * 3600, entity: 24 * 3600, categories: 24 * 3600, methodology: 6 * 3600, sources: 8 * 86400 };
// sources(출처 줄)는 분야·에디션 키에 줄인 값만 저장하고, 키의 주가 끝날 때까지 다시 부르지 않는다.
// 단, 저장된 값의 에디션이 키의 주보다 옛것이면(새 에디션이 아직 안 열린 때) 짧게 쓴다.
const SUNDAY_SECONDS = 1800; // 에디션이 바뀌는 날은 짧게
const HARD_TTL = 10 * 86400; // KV 보관 기간(예산이 바닥났을 때 쓰는 묵은 값)

export class Memory {
  constructor() { this.m = new Map(); }
  async get(k) { return this.m.get(k) ?? null; }
  async put(k, v) { this.m.set(k, v); }
}

function kvOf(env) {
  const kv = env?.CACHE;
  if (!kv) return null;
  return {
    async get(k) { try { return await kv.get(k); } catch { return null; } },
    async put(k, v, ttl) { try { await kv.put(k, v, { expirationTtl: ttl }); } catch { /* 무료 쓰기 한도 등: 캐시 없이 계속 */ } },
  };
}

// 한 서버(isolate) 안 메모리 층과 진행 중 요청 합치기
const mem = new Map();
const inflight = new Map();
let lowQuotaUntil = 0;

export function _resetForTests() { mem.clear(); inflight.clear(); lowQuotaUntil = 0; }

function dailyLimit(env, now) {
  const base = Number(env?.DAILY_BUDGET) || 800;
  const dow = new Date(now.getTime() + 9 * 3600e3).getUTCDay();
  return dow === 0 ? Math.min(base, 60) : base; // 일요일은 기본 한도라 낮춘다
}

async function takeBudget(env, store, now) {
  const dayKey = `bud:d:${kstDate(now)}`;
  const monKey = `bud:m:${kstDate(now).slice(0, 7)}`;
  const day = Number((await store.get(dayKey)) || 0);
  const mon = Number((await store.get(monKey)) || 0);
  if (day >= dailyLimit(env, now) || mon >= (Number(env?.MONTHLY_BUDGET) || 8000) || now.getTime() < lowQuotaUntil) return false;
  await store.put(dayKey, String(day + 1), 3 * 86400);
  await store.put(monKey, String(mon + 1), 40 * 86400);
  return true;
}

/** 오늘 쓴 호출 수(진단용) */
export async function budgetUsed(env, now = new Date()) {
  const store = kvOf(env) || { get: async () => null };
  return { day: Number((await store.get(`bud:d:${kstDate(now)}`)) || 0), limit: dailyLimit(env, now) };
}

/**
 * @returns {(path:string, params?:object, kind?:string, opt?:{reduce?:(data:any)=>any})=>Promise<{data:any, stale:boolean, at:number}>}
 * opt.reduce: 저장하기 전에 값을 줄이는 함수(KV 에는 줄인 값만 들어간다)
 */
export function makeGetter(env, deps = {}) {
  const store = kvOf(env) || new Memory();
  const nowFn = deps.now || (() => new Date());
  const fetcher = deps.genrankFetch || genrankFetch;
  const stats = { calls: 0, hits: 0, stale: false, staleAt: null };

  async function cached(path, params = {}, kind = 'default', opt = {}) {
    const now = nowFn();
    const sorted = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
    // v3: 1.2 에서 history 가 줄인 값(에디션마다의 1위)으로 바뀜. v2: 1.1 에서 저장 값의 꼴이 바뀜(줄인 값). 저장 꼴을 바꾸면 이 접두를 올린다.
    const key = `v3:${kstWeekStart(now)}:${path}?${sorted}${opt.tag ? `#${opt.tag}` : ''}`; // tag: 같은 주소를 다른 꼴로 줄여 저장할 때
    const isSunday = new Date(now.getTime() + 9 * 3600e3).getUTCDay() === 0;
    let fresh = kind === 'sources' ? FRESH_SECONDS.sources : isSunday ? SUNDAY_SECONDS : FRESH_SECONDS[kind] || FRESH_SECONDS.default;

    let entry = mem.get(key);
    if (!entry) {
      const raw = await store.get(key);
      if (raw) { try { entry = JSON.parse(raw); mem.set(key, entry); } catch { /* 깨진 값 무시 */ } }
    }
    if (kind === 'sources' && entry?.d?.week_start && entry.d.week_start !== kstWeekStart(now)) fresh = SUNDAY_SECONDS;
    if (entry && now.getTime() - entry.at < fresh * 1000) { stats.hits++; return { data: entry.d, stale: false, at: entry.at }; }

    const pending = inflight.get(key);
    if (pending) return pending;
    const p = (async () => {
      try {
        const ok = await takeBudget(env, store, now);
        if (!ok) {
          if (entry) { stats.stale = true; stats.staleAt = entry.at; return { data: entry.d, stale: true, at: entry.at }; }
          throw new BusyError('budget', '오늘 쓸 수 있는 GenRank 조회 수를 다 썼습니다. 내일 다시 이용해 주세요');
        }
        stats.calls++;
        let data;
        try {
          data = await fetcher(env, path, params, {
            onHeaders: (h) => {
              const rem = Number(h.get('X-Quota-Remaining'));
              if (Number.isFinite(rem) && h.get('X-Quota-Remaining') !== null && rem < 25) lowQuotaUntil = now.getTime() + 3600e3;
            },
          });
        } catch (e) {
          if (entry && e instanceof BusyError) { stats.stale = true; stats.staleAt = entry.at; return { data: entry.d, stale: true, at: entry.at }; }
          throw e;
        }
        const rec = { at: now.getTime(), d: opt.reduce ? opt.reduce(data) : data };
        mem.set(key, rec);
        await store.put(key, JSON.stringify(rec), HARD_TTL);
        return { data: rec.d, stale: false, at: rec.at };
      } finally {
        inflight.delete(key);
      }
    })();
    inflight.set(key, p);
    return p;
  }
  cached.stats = stats;
  return cached;
}
