// Cloudflare Worker: /api/* 만 처리하고 나머지는 정적 화면(public/)을 돌려준다.
import { makeGetter, budgetUsed } from './cache.js';
import { BusyError, ApiError } from './genrank.js';
import { check, categoryNames, listCategories } from './service.js';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: JSON_HEADERS });

// 서버 하나 안에서만 세는 가벼운 속도 제한(한 사람이 하루 예산을 다 쓰지 못하게)
const hits = new Map();
function tooFast(ip, now = Date.now()) {
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 2000) hits.clear();
  return arr.length > 24;
}

const BUSY_MESSAGE = {
  budget: '오늘 쓸 수 있는 조회 수를 다 썼습니다. 내일 다시 이용해 주세요.',
  quota: '오늘 쓸 수 있는 조회 수를 다 썼습니다. 내일 다시 이용해 주세요.',
  rate: '요청이 몰렸습니다. 잠시 뒤 다시 시도해 주세요.',
  unavailable: 'GenRank.com 이 잠시 응답하지 않습니다. 잠시 뒤 다시 시도해 주세요.',
  nokey: '서버 설정을 확인하는 중입니다. 잠시 뒤 다시 시도해 주세요.',
};

export async function handleApi(request, env, deps = {}) {
  const url = new URL(request.url);
  const get = deps.get || makeGetter(env);
  try {
    if (url.pathname === '/api/categories' && request.method === 'GET') {
      const q = (url.searchParams.get('q') || '').slice(0, 40);
      return json({ ok: true, items: await listCategories(get, q) });
    }
    if (url.pathname === '/api/category' && request.method === 'GET') {
      const out = await categoryNames(get, (url.searchParams.get('key') || '').slice(0, 120));
      return json(out, out.ok ? 200 : 404);
    }
    if (url.pathname === '/api/check' && request.method === 'POST') {
      const ip = request.headers.get('cf-connecting-ip') || 'local';
      if (!deps.get && tooFast(ip)) return json({ ok: false, code: 'busy', message: BUSY_MESSAGE.rate }, 429);
      let body;
      try { body = await request.json(); } catch { return json({ ok: false, code: 'bad_request', message: '요청을 읽지 못했습니다' }, 400); }
      return json(await check(get, body && typeof body === 'object' ? body : {}));
    }
    if (url.pathname === '/api/health') {
      return json({ ok: true, budget: await budgetUsed(env) });
    }
    return json({ ok: false, code: 'not_found' }, 404);
  } catch (e) {
    if (e instanceof BusyError) return json({ ok: false, code: 'busy', reason: e.reason, message: BUSY_MESSAGE[e.reason] || e.message }, 503);
    if (e instanceof ApiError && e.status === 404) return json({ ok: false, code: 'not_found', message: '그 항목을 찾지 못했습니다' }, 404);
    console.error('api error', e?.name, e?.message);
    return json({ ok: false, code: 'error', message: '처리 중 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.' }, 500);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return handleApi(request, env);
    return env.ASSETS.fetch(request);
  },
};
