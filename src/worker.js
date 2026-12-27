// Cloudflare Worker: /api/* 와 화면(첫 화면, 분야, 문장, 달력)을 만들고 나머지는 정적 파일(public/)을 돌려준다.
import { makeGetter, budgetUsed } from './cache.js';
import { BusyError, ApiError } from './genrank.js';
import { check, categoryNames, listCategories, searchNamesInCategory, loadCategories, loadHistory } from './service.js';
import { loadLedger, timelineFrom } from './ledger.js';
import { TRACKED } from './tracked.js';
import { homePage, categoryPage, sentencePage, indexPage, methodPage, notFoundPage, sitemap, layout, inputBlock, ORIGIN } from './pages.js';
import { liveState, liveSvg } from './live.js';
import { livePng, parseAtlas } from './png.js';
import { calendar, parseSaved } from './ics.js';
import { sentenceStatus } from './timeline.js';
import { messageForBusy, messageForCode } from './messages.js';
import { noteHome, notePage, noteMethod } from './notepages.js';
import { matchQuestions, keyOf } from './notes.js';
import { noteFor, loadAnswers } from './open.js';
import { kstWeekStart } from './format.js';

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
    if (url.pathname === '/api/names' && request.method === 'GET') {
      const ip = request.headers.get('cf-connecting-ip') || 'local';
      if (!deps.get && tooFast(ip)) return json({ ok: false, code: 'busy', reason: 'rate', message: messageForBusy('rate', { retryAfter: 30 }) }, 429);
      const out = await searchNamesInCategory(get, (url.searchParams.get('key') || '').slice(0, 120), url.searchParams.get('q') || '');
      return json(out, out.ok ? 200 : 404);
    }
    if (url.pathname === '/api/check' && request.method === 'POST') {
      const ip = request.headers.get('cf-connecting-ip') || 'local';
      if (!deps.get && tooFast(ip)) return json({ ok: false, code: 'busy', reason: 'rate', message: messageForBusy('rate', { retryAfter: 30 }) }, 429);
      let body;
      try { body = await request.json(); } catch { return json({ ok: false, code: 'bad_request', message: '요청을 읽지 못했습니다' }, 400); }
      return json(await check(get, body && typeof body === 'object' ? body : {}));
    }
    if (url.pathname === '/api/saved' && request.method === 'GET') {
      return json(await savedStatus(url, env, get, new Date()));
    }
    if (url.pathname === '/api/questions' && request.method === 'GET') {
      const index = await asset(env, request, '/notes/index.json');
      const list = await questionList(env, index);
      if (!list) return json({ ok: false, code: 'error', message: '질문 목록을 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요.' }, 503);
      return json({ ok: true, items: matchQuestions(list, (url.searchParams.get('q') || '').slice(0, 60), new Set((index?.questions || []).map((q) => q.slug))) });
    }
    if (url.pathname === '/api/cites' && request.method === 'GET') {
      const ip = request.headers.get('cf-connecting-ip') || 'local';
      if (!deps.get && tooFast(ip)) return json({ ok: false, code: 'busy', reason: 'rate', message: messageForBusy('rate', { retryAfter: 30 }) }, 429);
      return citesOf(url.searchParams.get('q') || '', request, env, get, deps.now ? deps.now() : new Date());
    }
    if (url.pathname === '/api/health') {
      return json({ ok: true, budget: await budgetUsed(env) });
    }
    return json({ ok: false, code: 'not_found' }, 404);
  } catch (e) {
    if (e instanceof BusyError) return json({ ok: false, code: 'busy', reason: e.reason, message: messageForBusy(e.reason, { retryAfter: e.retryAfter }) }, 503);
    // GenRank 의 응답 code 로 한국어 문구를 고른다(영어 원문은 내보내지 않는다)
    if (e instanceof ApiError) return json({ ok: false, code: e.status === 404 ? 'not_found' : 'upstream', upstream: e.code || null, message: messageForCode(e.code) }, e.status === 404 ? 404 : 502);
    console.error('api error', e?.name, e?.message);
    return json({ ok: false, code: 'error', message: '처리 중 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.' }, 500);
  }
}

const HTML = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' };
const html = (body, status = 200) => new Response(body, { status, headers: status === 200 ? HTML : { ...HTML, 'cache-control': 'no-store' } });
// 살아 있는 문장 그림은 다른 사이트의 글과 메일에 붙는다. 짧게만 저장해 새 에디션이 그날 안에 보이게 한다
const LIVE = { 'cache-control': 'public, max-age=600', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' };
let atlas = null;
/** PNG 에 찍을 글자 모음(정적 파일). 서버 하나가 한 번만 읽는다 */
async function glyphs(env, request) {
  if (!atlas) {
    const r = await env.ASSETS.fetch(new Request(new URL('/glyphs/atlas.bin', request.url)));
    if (!r.ok) throw new Error('glyphs');
    atlas = parseAtlas(await r.arrayBuffer());
  }
  return atlas;
}
/** 같은 그림을 다시 그리지 않는다. 저장 열쇠에 에디션을 넣어 새 에디션이 나오면 새로 그린다 */
async function pngOf(s, env, request, url) {
  const store = globalThis.caches?.default;
  const key = new Request(`${url.origin}${url.pathname}?c=${s.citedWeek}&w=${s.week}&n=${encodeURIComponent(s.now || '')}`);
  const hit = store && await store.match(key).catch(() => null);
  if (hit) return hit;
  const res = new Response(await livePng(s, await glyphs(env, request)), { headers: { ...LIVE, 'content-type': 'image/png' } });
  if (store) await store.put(key, res.clone()).catch(() => {});
  return res;
}
const TRACKED_SET = new Set(TRACKED);
const ogOf = (key) => (TRACKED_SET.has(key) ? `/og/${key}.jpg` : '/og/default.jpg');

/** 한 분야의 1위 이력: 장부에 있으면 GenRank 를 부르지 않는다. 없으면 분야 목록에 있는 열쇠만 한 번 읽는다 */
async function timelineOf(doc, get, key) {
  const t = timelineFrom(doc, key);
  if (t) return t;
  const cat = (await loadCategories(get)).find((c) => c.key === key);
  if (!cat) return null;
  const { data } = await loadHistory(get, key);
  if (!data.weeks.length || !data.holders.some(Boolean)) return null;
  return { ...data, category: { key, name: cat.name_ko } };
}

/** 정적 JSON 파일. 없거나 못 읽으면 null */
async function asset(env, request, path) {
  try {
    const r = await env.ASSETS.fetch(new Request(new URL(path, request.url)));
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
const SLUG = /^[\w-]{1,120}$/;
let kept = { at: 0, list: null };
/** 질문 찾기 목록(KV questions:v1). 목록 전체는 공개 파일로 두지 않는다. 없으면 미리 만든 질문만 */
async function questionList(env, index = null) {
  if (kept.list && Date.now() - kept.at < 600e3) return kept.list;
  try {
    const list = JSON.parse(await env.CACHE.get('questions:v1'));
    if (list?.length) { kept = { at: Date.now(), list }; return list; }
  } catch { /* 저장한 목록이 없거나 깨짐 */ }
  return index?.questions.map((q) => [q.slug, q.text]) || null;
}
export const _resetQuestions = () => { kept = { at: 0, list: null }; };
/** 목록에 있는 질문만 GenRank 를 부른다. 정적 노트가 있으면 목록을 읽지 않아도 된다 */
async function questionOf(slug, env, request) {
  if (!SLUG.test(slug)) return { fixed: null, known: false };
  const fixed = await asset(env, request, `/notes/${slug}.json`);
  if (fixed?.answers) return { fixed, known: true };
  const list = await questionList(env, await asset(env, request, '/notes/index.json'));
  return { fixed: null, known: !!list?.some(([s]) => s === slug) };
}
const latestWeek = (doc, now) => doc?.weeks?.at(-1)?.week_start || kstWeekStart(now);

/** 답이 근거로 든 글 주소(글은 열지 않는다). 문장함의 「새로 든 글」과 기다리는 동안의 글 수에 쓴다 */
async function citesOf(slug, request, env, get, now) {
  const { fixed, known } = await questionOf(slug, env, request);
  if (!known) return json({ ok: false, code: 'not_found', message: '그 질문을 찾지 못했습니다' }, 404);
  const week = latestWeek(await loadLedger(env, get, now), now);
  const answers = fixed && fixed.week >= week
    ? { week_start: fixed.week, urls: fixed.answers.flatMap((a) => a.sources.map((s) => s.url)) }
    : await loadAnswers(get, slug).then((r) => ({ week_start: r.week_start, urls: r.answers.flatMap((a) => a.cites.map((c) => c.url)) }));
  return json({ ok: true, week: answers.week_start, urls: [...new Map(answers.urls.map((u) => [keyOf(u), u])).values()] });
}

async function questionPage(slug, request, env, get, now, deps) {
  const { fixed, known } = await questionOf(slug, env, request);
  if (!known) return html(notFoundPage('이 주소의 질문을 찾지 못했습니다.'), 404);
  if (request.method === 'HEAD') return new Response(null, { headers: HTML });
  const week = latestWeek(await loadLedger(env, get, now), now);
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  if (!deps.get && !fixed && tooFast(ip)) return html(notFoundPage(messageForBusy('rate', { retryAfter: 30 })), 429);
  const [note, index] = await Promise.all([
    noteFor({ env, get, slug, week, fixed, fetchFn: deps.fetch, limits: deps.limits, later: deps.later }),
    asset(env, request, '/notes/index.json'),
  ]);
  const res = html(notePage(index, note, week));
  if (note.renewing) res.headers.set('cache-control', 'no-store'); // 다시 열면 새 노트가 보이게
  return res;
}

/** 첫 화면에 펼칠 노트: 새 주 노트가 저장돼 있고 각주가 있으면 그것, 아니면 미리 만든 노트. 기다리지 않는다 */
async function firstNote(slug, request, env, get, now, deps) {
  const fixed = slug ? await asset(env, request, `/notes/${slug}.json`) : null;
  if (!fixed || !deps.later) return fixed;
  try {
    const week = latestWeek(await loadLedger(env, get, now), now);
    const note = await noteFor({ env, get, slug, week, fixed, fetchFn: deps.fetch, limits: deps.limits, later: deps.later });
    return note.answers.some((a) => a.quote && a.sources.some((s) => s.state === 'noted')) ? note : fixed;
  } catch (e) {
    console.error('first note', e?.name, e?.message);
    return fixed;
  }
}

const decode = (x) => { try { return decodeURIComponent(x); } catch { return ''; } };

/** 화면 주소. 해당 없으면 null(정적 파일로 넘긴다) */
export async function handlePage(request, env, deps = {}) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const url = new URL(request.url);
  const path = url.pathname;
  const m = /^\/(?:$|c\/?$|method\/?$|sitemap\.xml$|calendar\.ics$|robots\.txt$|c\/([^/]{1,120})\/?$|s\/([^/]{1,120})\/([^/]{1,80})\/?$|live\/([^/]{1,120})\/([^/]{1,80})\.(svg|png)$|rank\/?$|q\/?$|q\/([^/]{1,120})\/?$)/.exec(path);
  if (!m) return null;
  if (path === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${ORIGIN}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const get = deps.get || makeGetter(env);
  const now = deps.now ? deps.now() : new Date();
  if (path === '/') {
    // 옛 첫 화면 주소(?c=분야, ?t=문장)는 순위 문장 쪽으로
    if (url.searchParams.has('c') || url.searchParams.has('t')) return Response.redirect(`${url.origin}/rank${url.search}`, 302);
    const index = await asset(env, request, '/notes/index.json');
    return html(noteHome(index, await firstNote(index?.featured?.[0], request, env, get, now, deps)));
  }
  if (/^\/q\/?$/.test(path)) {
    const q = url.searchParams.get('q') || '';
    return Response.redirect(`${url.origin}${SLUG.test(q) ? `/q/${q}` : '/'}`, 302);
  }
  if (m[7]) {
    try { return await questionPage(decode(m[7]), request, env, get, now, deps); } catch (e) {
      if (e instanceof BusyError) return html(notFoundPage(messageForBusy(e.reason, { retryAfter: e.retryAfter })), 503);
      if (e instanceof ApiError) return html(notFoundPage(messageForCode(e.code)), e.status === 404 ? 404 : 502);
      console.error('note error', e?.name, e?.message);
      return html(notFoundPage('화면을 만드는 중 문제가 생겼습니다. 잠시 뒤 다시 열어 주세요.'), 500);
    }
  }
  const doc = await loadLedger(env, get, now);
  if (!doc) return html(layout({ title: '인용 전에', description: 'AI 추천 순위를 인용하는 문장을 GenRank.com 숫자와 맞춰 봅니다.', path: '/', body: `<section class="proof sub"><h1>인용 전에</h1><p class="say">지난 기록을 잠시 읽지 못했습니다. 문장은 지금 바로 맞춰 볼 수 있습니다.</p></section>${inputBlock()}` }), 200);
  if (/^\/rank\/?$/.test(path)) return html(homePage(doc, (url.searchParams.get('c') || '').slice(0, 120)));
  if (/^\/c\/?$/.test(path)) return html(indexPage(doc));
  if (/^\/method\/?$/.test(path)) return html(methodPage(doc, noteMethod(await asset(env, request, '/notes/index.json'))));
  if (path === '/sitemap.xml') return new Response(sitemap(doc, ((await asset(env, request, '/notes/index.json'))?.questions || []).map((q) => q.slug)), { headers: { 'content-type': 'application/xml; charset=utf-8' } });
  if (path === '/calendar.ics') return new Response(calendar(doc, parseSaved(url.searchParams.getAll('s'), doc), now), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  try {
    const key = decode(m[1] || m[2] || m[4]);
    const tl = key ? await timelineOf(doc, get, key) : null;
    if (!tl) return html(notFoundPage(), 404);
    if (m[1]) return html(categoryPage(tl, { og: ogOf(key) }));
    const d = url.searchParams.get('d');
    if (m[4]) {
      const s = liveState(tl, decode(m[5]), /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : undefined);
      if (s && m[6] === 'png') return pngOf(s, env, request, url);
      return s ? new Response(liveSvg(s), { headers: { ...LIVE, 'content-type': 'image/svg+xml; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" } }) : html(notFoundPage(`${tl.category.name} 1위 기록에 그 이름이 없습니다.`), 404);
    }
    const page = sentencePage(tl, decode(m[3]), /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : undefined, { og: ogOf(key) });
    return page ? html(page) : html(notFoundPage(`${tl.category.name} 1위 기록에 그 이름이 없습니다.`), 404);
  } catch (e) {
    if (e instanceof BusyError) return html(notFoundPage(messageForBusy(e.reason, { retryAfter: e.retryAfter })), 503);
    if (e instanceof ApiError) return html(notFoundPage(messageForCode(e.code)), e.status === 404 ? 404 : 502);
    console.error('page error', e?.name, e?.message);
    return html(notFoundPage('화면을 만드는 중 문제가 생겼습니다. 잠시 뒤 다시 열어 주세요.'), 500);
  }
}

/** 문장함: 넣어 둔 문장(장부에 있는 분야)을 한 번에 다시 맞춘다. GenRank 를 부르지 않는다 */
async function savedStatus(url, env, get, now) {
  const doc = await loadLedger(env, get, now);
  if (!doc) return { ok: false, message: '지난 기록을 읽지 못했습니다. 잠시 뒤 다시 열어 주세요.' };
  const week = doc.weeks[doc.weeks.length - 1].week_start;
  const items = [];
  for (const raw of url.searchParams.getAll('s').slice(0, 20)) {
    const [key, id, d] = String(raw).split('/');
    const tl = await timelineOf(doc, get, key).catch(() => null);
    const e = tl && tl.holders.find((h) => h && h.id === id);
    const st = e ? sentenceStatus(tl, id, /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : undefined) : null;
    items.push(st ? { s: raw, state: st.state, brokeAt: st.brokeAt, now: tl.holders[tl.holders.length - 1]?.name || null } : { s: raw, state: 'unknown' });
  }
  return { ok: true, week, items };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return handleApi(request, env);
    const page = await handlePage(request, env, ctx?.waitUntil ? { later: (p) => ctx.waitUntil(p) } : {});
    return page || env.ASSETS.fetch(request);
  },
};
