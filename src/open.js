// 노트가 없는 질문을 그 자리에서 만든다: 답이 근거로 든 글을 정해진 수와 시간 안에서 열어 문구를 찾는다.
import { findDisclosure, readableUrl } from './disclosure.js';
import { readableTargets, noteFrom, reduceAnswers } from './notes.js';

export const UA = 'before-you-cite/2.0 (+https://before-you-cite.pages.dev/method)';
export const LIMITS = { articles: 36, fetches: 38, parallel: 6, ms: 9000, bytes: 1_500_000, hops: 3 };
const INSIDE = /(?:\.|^)(?:localhost|local|internal|lan|home\.arpa)\.?$/i;

/** 열어도 되는 바깥 글 주소인지. 옮겨 가는(redirect) 주소도 같은 잣대로 본다 */
export function safeTarget(url) {
  const t = readableUrl(url);
  return t && !INSIDE.test(new URL(t).hostname) ? t : null;
}

async function readLimited(res, max) {
  const chunks = [];
  let size = 0;
  let cut = false;
  const reader = res.body?.getReader();
  if (!reader) return { bytes: new Uint8Array(0), cut };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value.subarray(0, max - size));
    size += chunks.at(-1).length;
    if (size >= max) { cut = true; reader.cancel().catch(() => {}); break; }
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { bytes.set(c, at); at += c.length; }
  return { bytes, cut };
}

export function decodeHtml(bytes, type = '') {
  const head = new TextDecoder().decode(bytes.subarray(0, 3000));
  const cs = (/charset=["']?([\w-]+)/i.exec(type) || /charset=["']?([\w-]+)/i.exec(head))?.[1] || 'utf-8';
  return new TextDecoder(cs).decode(bytes); // 모르는 글자 집합이면 던진다(열지 못한 글)
}

/** 글 하나. 돌려주는 값: undefined 열지 못함 · null 문구 없음 · {kind, quote} */
async function openOne(url, { fetchFn, signal, budget, limits }) {
  let target = safeTarget(url);
  for (let hop = 0; target && hop <= limits.hops; hop++) {
    if (budget.fetches >= limits.fetches || signal.aborted) return undefined;
    budget.fetches++;
    const res = await fetchFn(target, { redirect: 'manual', signal, headers: { 'User-Agent': UA, Accept: 'text/html', 'Accept-Language': 'ko' } });
    if (res.status >= 300 && res.status < 400) {
      const to = res.headers.get('location');
      res.body?.cancel().catch(() => {});
      target = to ? safeTarget(new URL(to, target).href) : null;
      continue;
    }
    const type = res.headers.get('content-type') || '';
    if (res.status !== 200 || (type && !/html|text\/plain/i.test(type))) return undefined;
    const { bytes, cut } = await readLimited(res, limits.bytes);
    const found = findDisclosure(decodeHtml(bytes, type));
    return found || (cut ? undefined : null); // 끝까지 못 읽은 글은 「문구 없음」이라 하지 않는다
  }
  return undefined;
}

/** 여러 글을 동시에 6개씩, 전체 제한 시간 안에서. 열지 못한 글은 결과에 없다 */
export async function openArticles(urls, { fetchFn = fetch, limits = LIMITS } = {}) {
  const found = new Map();
  const ctl = new AbortController();
  let timer;
  const over = new Promise((done) => { timer = setTimeout(() => { ctl.abort(); done(); }, limits.ms); });
  const queue = urls.slice(0, limits.articles);
  const budget = { fetches: 0 };
  const worker = async () => {
    while (queue.length && !ctl.signal.aborted) {
      const url = queue.shift();
      try {
        const d = await openOne(url, { fetchFn, signal: ctl.signal, budget, limits });
        if (d !== undefined && !ctl.signal.aborted) found.set(url, d);
      } catch { /* 열지 못한 글 */ }
    }
  };
  await Promise.race([Promise.all(Array.from({ length: limits.parallel }, worker)), over]);
  clearTimeout(timer);
  ctl.abort();
  return new Map(found);
}

/** 질문 하나의 답(줄인 값). GenRank 한 번, 같은 주에는 저장해 둔 값 */
export async function loadAnswers(get, slug) {
  const { data } = await get(`/questions/${encodeURIComponent(slug)}/results`, {}, 'default', { reduce: reduceAnswers, tag: 'note2' });
  return data;
}

export async function makeNote(get, slug, opt = {}) {
  const reduced = await loadAnswers(get, slug);
  const found = await openArticles(readableTargets(reduced.answers), opt);
  return noteFrom(slug, reduced, (target) => found.get(target));
}

const pending = new Map();
const KEEP = 30 * 86400;

/** 보여 줄 노트: 최신 주의 정적 노트 → 저장해 둔 노트 → 그 자리에서 만들기. 만들지 못하면 지난 노트라도.
 * later(약속)를 주면 지난 노트가 있을 때 기다리지 않는다: 지난 노트를 renewing 표시와 함께 바로 돌려주고 새 노트는 응답 뒤에 만든다 */
export async function noteFor({ env, get, slug, week, fixed, fetchFn, limits, later }) {
  if (fixed && fixed.week >= week) return fixed;
  const key = `note:v2:${week}:${slug}`;
  try { const kept = JSON.parse(await env.CACHE.get(key)); if (kept?.answers) return kept; } catch { /* 저장한 값이 없거나 깨짐 */ }
  if (!pending.has(key)) {
    pending.set(key, (async () => {
      const note = await makeNote(get, slug, { fetchFn, limits });
      const opened = note.answers.some((a) => a.sources.some((s) => s.state === 'noted' || s.state === 'clear'));
      // 글을 하나도 못 열었으면 한 시간 뒤에 다시 열어 본다
      try { await env.CACHE.put(key, JSON.stringify(note), { expirationTtl: opened ? KEEP : 3600 }); } catch { /* 저장 없이 계속 */ }
      return note;
    })().finally(() => pending.delete(key)));
  }
  if (fixed && later) {
    later(pending.get(key).catch((e) => console.error('note renew', slug, e?.name, e?.message)));
    return { ...fixed, renewing: true };
  }
  try {
    return await pending.get(key);
  } catch (e) {
    if (fixed) return fixed;
    throw e;
  }
}
