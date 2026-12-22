// 1위 문장의 이력. GenRank /categories/{key}/history 를 에디션마다의 1위로 줄이고, 바뀐 자리와 구간을 센다.
// 순수 함수만 둔다(네트워크·저장소 없음).

/** history 응답(원본 또는 이미 줄인 값)을 { week_start, category, weeks, holders } 로 줄인다.
 *  계산 방법 버전이 기록되지 않은 옛 에디션(2026-10-18 이전)은 비교에 쓰지 않는다. */
export function toTimeline(data) {
  if (!data) return null;
  if (Array.isArray(data.holders)) return data;
  const ents = new Map((data.entities || []).map((e) => [e.id, { id: e.id, slug: e.slug, name: e.name }]));
  const top = new Map();
  for (const p of data.points || []) if (p.rank === 1) top.set(p.week_start, ents.get(p.entity_id) || null);
  const weeks = (data.weeks || []).filter((w) => w.methodology_version).map((w) => ({ week_start: w.week_start, methodology_version: w.methodology_version }));
  return {
    week_start: weeks.length ? weeks[weeks.length - 1].week_start : null,
    category: data.category ? { key: data.category.key, name: data.category.name_ko } : null,
    weeks,
    holders: weeks.map((w) => top.get(w.week_start) || null),
  };
}

const same = (a, b) => !!a && !!b && a.id === b.id;

/** 1위가 바뀐 자리. 한쪽 기록이 없으면 세지 않는다 */
export function changesOf(tl) {
  const out = [];
  for (let i = 1; i < tl.weeks.length; i++) {
    const a = tl.holders[i - 1];
    const b = tl.holders[i];
    if (a && b && !same(a, b)) {
      out.push({ week: tl.weeks[i].week_start, from: a, to: b, methodChanged: tl.weeks[i - 1].methodology_version !== tl.weeks[i].methodology_version });
    }
  }
  return out;
}

/** 같은 1위가 이어진 구간 */
export function runsOf(tl) {
  const out = [];
  tl.weeks.forEach((w, i) => {
    const h = tl.holders[i];
    const last = out[out.length - 1];
    if (last && (same(last.holder, h) || (!last.holder && !h))) { last.to = w.week_start; last.count++; } else out.push({ holder: h, from: w.week_start, to: w.week_start, count: 1 });
  });
  return out;
}

export const methodChangesOf = (tl) => tl.weeks.filter((w, i) => i > 0 && tl.weeks[i - 1].methodology_version !== w.methodology_version).length;

/** 한 이름의 1위 기록: 지금 1위인가, 지금까지 몇 에디션 이어졌나, 에디션마다 맞는가 */
export function recordOf(tl, entityId) {
  const hit = tl.holders.map((h) => (h ? h.id === entityId : null));
  const n = hit.length;
  let streak = 0;
  for (let i = n - 1; i >= 0 && hit[i]; i--) streak++;
  return {
    hit,
    now: n ? hit[n - 1] === true : false,
    first: n ? hit[0] === true : false,
    count: hit.filter(Boolean).length,
    known: hit.filter((x) => x !== null).length,
    streak,
    since: streak ? tl.weeks[n - streak].week_start : null,
    lastHit: hit.lastIndexOf(true) >= 0 ? tl.weeks[hit.lastIndexOf(true)].week_start : null,
  };
}

/** 그 에디션에 적은 「1위」 문장이 지금은 어떤가. cited 는 문장에 적힌 에디션(없으면 마지막으로 1위였던 에디션) */
export function sentenceStatus(tl, entityId, cited) {
  const r = recordOf(tl, entityId);
  if (!r.count) return { state: 'never', record: r };
  const i = tl.weeks.findIndex((w) => w.week_start === cited);
  const at = i >= 0 ? i : tl.weeks.findIndex((w) => w.week_start === r.lastHit);
  const okThen = r.hit[at] === true;
  let brokeAt = null;
  for (let j = at + 1; j < tl.weeks.length; j++) if (r.hit[j] === false) { brokeAt = tl.weeks[j].week_start; break; }
  return {
    state: !okThen ? 'not_then' : r.now ? (brokeAt ? 'returned' : 'holds') : 'expired',
    citedWeek: tl.weeks[at].week_start,
    brokeAt,
    replacedBy: brokeAt ? tl.holders[tl.weeks.findIndex((w) => w.week_start === brokeAt)] : null,
    record: r,
  };
}

/** 여러 분야를 모아 센다: k 에디션 뒤에도 1위 이름이 같은 비율, 바뀐 자리와 계산 방법 */
export function surveyOf(list) {
  const keep = (k) => {
    let same_ = 0;
    let all = 0;
    for (const tl of list) {
      for (let i = 0; i + k < tl.holders.length; i++) {
        const a = tl.holders[i];
        const b = tl.holders[i + k];
        if (!a || !b) continue;
        all++;
        if (same(a, b)) same_++;
      }
    }
    return { k, same: same_, all };
  };
  let changedM = 0; let stepsM = 0; let changedS = 0; let stepsS = 0;
  for (const tl of list) {
    const ch = new Set(changesOf(tl).map((c) => c.week));
    for (let i = 1; i < tl.weeks.length; i++) {
      if (!tl.holders[i - 1] || !tl.holders[i]) continue;
      const m = tl.weeks[i - 1].methodology_version !== tl.weeks[i].methodology_version;
      if (m) { stepsM++; if (ch.has(tl.weeks[i].week_start)) changedM++; } else { stepsS++; if (ch.has(tl.weeks[i].week_start)) changedS++; }
    }
  }
  // 첫 에디션과 마지막 에디션을 견준다(분야마다 한 번)
  const ends = list.filter((tl) => tl.holders[0] && tl.holders[tl.holders.length - 1]);
  const endSame = ends.filter((tl) => same(tl.holders[0], tl.holders[tl.holders.length - 1]));
  return {
    total: list.length,
    never: list.filter((tl) => changesOf(tl).length === 0).length,
    ends: { all: ends.length, same: endSame.length, returned: endSame.filter((tl) => changesOf(tl).length > 0).length },
    next: keep(1),
    four: keep(4),
    method: { changed: changedM, steps: stepsM },
    noMethod: { changed: changedS, steps: stepsS },
  };
}

/** 첫 화면에 세울 분야: 처음과 끝의 1위가 같은데 그사이 가장 많이 바뀐 곳. 없으면 가장 많이 바뀐 곳 */
export function pickHero(list) {
  let best = null;
  for (const tl of list) {
    const n = tl.holders.length;
    if (n < 3 || tl.holders.some((h) => !h)) continue;
    const c = changesOf(tl).length;
    if (!c) continue;
    const back = same(tl.holders[0], tl.holders[n - 1]);
    const score = (back ? 1000 : 0) + c;
    if (!best || score > best.score) best = { score, tl, returned: back, changes: c };
  }
  return best;
}
