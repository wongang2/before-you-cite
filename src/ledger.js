// 매주 다시 맞춰 보는 분야(TRACKED)의 1위 이력 장부. KV 에 한 벌로 두고, 새 에디션이 나오면
// GenRank 두 번(순위표 한 분야로 에디션 확인, 분야 목록 한 번)으로 모든 분야의 새 1위를 덧붙인다.
import { TRACKED } from './tracked.js';
import { toTimeline, holderOf } from './timeline.js';
import { addDays, kstWeekStart } from './format.js';

export const LEDGER_KEY = 'ledger:v2';
const MEM_MS = 10 * 60e3;
const RETRY_MS = 30 * 60e3;
let mem = null; // { at, doc }
let triedAt = 0;

export function _resetLedger() { mem = null; triedAt = 0; }

/** history 응답 여러 개로 장부를 만든다(처음 한 번, scripts/seed-ledger.mjs) */
export function buildLedger(histories, at) {
  const cats = {};
  let weeks = [];
  for (const h of histories) {
    const tl = toTimeline(h);
    if (tl.weeks.length > weeks.length) weeks = tl.weeks;
    cats[tl.category.key] = tl;
  }
  const out = { at, weeks, cats: {} };
  for (const [key, tl] of Object.entries(cats)) {
    const by = new Map(tl.weeks.map((w, i) => [w.week_start, tl.holders[i]]));
    out.cats[key] = { name: tl.category.name, holders: weeks.map((w) => by.get(w.week_start) || null) };
  }
  return out;
}

export function timelineFrom(doc, key) {
  const c = doc?.cats?.[key];
  if (!c) return null;
  return { week_start: doc.weeks[doc.weeks.length - 1].week_start, category: { key, name: c.name }, weeks: doc.weeks, holders: c.holders };
}

export const allTimelines = (doc) => TRACKED.map((k) => timelineFrom(doc, k)).filter(Boolean);

/** 새 에디션의 1위를 덧붙인 새 장부. 같은 에디션이면 그대로, 사이가 비면 그 자리는 「기록 없음」(null) */
export function appendEdition(doc, week, version, categories, at) {
  const last = doc.weeks[doc.weeks.length - 1].week_start;
  if (!week || !version || week <= last) return doc;
  const weeks = [...doc.weeks];
  let gaps = 0;
  for (let w = addDays(last, 7); w < week; w = addDays(w, 7)) { weeks.push({ week_start: w, methodology_version: version }); gaps++; }
  weeks.push({ week_start: week, methodology_version: version });
  const byKey = new Map((categories || []).map((c) => [c.key, c]));
  const cats = {};
  for (const [key, c] of Object.entries(doc.cats)) {
    const [l, l2] = byKey.get(key)?.leaders || [];
    cats[key] = { name: byKey.get(key)?.name_ko || c.name, holders: [...c.holders, ...Array(gaps).fill(null), l ? holderOf(l, l.score, l2, l2?.score) : null] };
  }
  return { at, weeks, cats };
}

/** 장부를 읽는다. 새 에디션 때가 됐으면 덧붙여 저장한다. 덧붙이지 못해도 가진 장부로 답한다 */
export async function loadLedger(env, get, now = new Date()) {
  const t = now.getTime();
  if (!mem || t - mem.at > MEM_MS) {
    let doc = null;
    try { doc = JSON.parse(await env.CACHE.get(LEDGER_KEY)); } catch { doc = null; }
    if (doc?.weeks?.length) mem = { at: t, doc };
    else if (!mem) return null;
  }
  const last = mem.doc.weeks[mem.doc.weeks.length - 1].week_start;
  if (kstWeekStart(now) > last && t - triedAt > RETRY_MS) {
    triedAt = t;
    try {
      const { data } = await get(`/categories/${TRACKED[0]}/rankings`, { limit: 100 });
      if (data.week_start > last) {
        // limit 999: 새 에디션이 열리기 전에 저장된 분야 목록(limit 1000)을 다시 쓰지 않으려고 다른 요청으로 부른다
        const all = await get('/categories', { limit: 999 }, 'categories');
        const next = appendEdition(mem.doc, data.week_start, data.methodology_version, all.data.categories, t);
        mem = { at: t, doc: next };
        await env.CACHE.put(LEDGER_KEY, JSON.stringify(next));
      }
    } catch (e) { console.error('ledger update', e?.name); }
  }
  return mem.doc;
}
