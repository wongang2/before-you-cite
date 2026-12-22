// 요청 하나를 처리하는 순서: 표현 찾기 -> 이름·카테고리 맞추기 -> 필요한 GenRank 값만 읽기 -> 판정.
// get(path, params, kind) 는 cache.js 의 makeGetter 가 만든 함수(테스트에서는 가짜).

import { findExpressions, findEditionDate, mentionsEdition, findEndorsement, EXPR } from './phrases.js';
import { compactCategories, pickEntityInCategory, findCategoriesInText, findLeaderNames, leaderIndex, norm, candidateNames, pickEntity, chooseCategory, searchCategories, similarRanked } from './names.js';
import { judge, categoryUrl, nextMethodologyNotice, SOURCE_LINE } from './judge.js';
import { ApiError, BusyError } from './genrank.js';
import { isSunday, kstWeekStart, labelDate } from './format.js';
import { regionNotice } from './region.js';
import { loadSources } from './sources.js';
import { toTimeline, recordOf, sentenceStatus } from './timeline.js';

const MAX_TEXT = 300;

/** 같은 표현(같은 순위 숫자)이 문장에 여러 번 나오면 카드 하나로 합친다 */
export function mergeClaims(list) {
  const byKey = new Map();
  for (const c of list) {
    const k = `${c.expr}:${c.rank ?? c.weeks ?? ''}`;
    const cur = byKey.get(k);
    if (cur) {
      if (!cur.phrase.split(' · ').includes(c.phrase)) cur.phrase += ` · ${c.phrase}`;
    } else byKey.set(k, { ...c });
  }
  return [...byKey.values()];
}
const MAX_NAME_SEARCHES = 3;

export async function loadCategories(get) {
  const { data } = await get('/categories', { limit: 1000 }, 'categories');
  return compactCategories(data.categories);
}

export async function listCategories(get, q) {
  const cats = await loadCategories(get);
  return searchCategories(cats, q);
}

async function loadRanking(get, key, week) {
  const params = { limit: 100 };
  if (week) params.week = week;
  const { data, stale } = await get(`/categories/${encodeURIComponent(key)}/rankings`, params);
  return { data, stale };
}

async function loadMatrix(get, key, entityId) {
  const first = await get(`/categories/${encodeURIComponent(key)}/matrix`, { limit: 50 });
  if (first.data.rows.some((r) => r.id === entityId)) return first;
  return get(`/categories/${encodeURIComponent(key)}/matrix`, { limit: 50, pin: entityId });
}

/** 이름 개요에서 고른 분야의 순위. 개요의 에디션이 순위표와 다르거나 분야가 없으면 null */
async function rankFromOverview(get, entity, categoryKey, week, mark) {
  if (!entity?.id) return null;
  let r;
  try {
    r = mark(await get(`/entities/${encodeURIComponent(entity.id)}/overview`, {}, 'entity'));
  } catch (e) {
    if (e instanceof ApiError || e instanceof BusyError) return null;
    throw e;
  }
  const ov = r.data;
  if (ov?.meta?.week_start && week && ov.meta.week_start !== week) return null;
  if (ov?.entity?.id && ov.entity.id !== entity.id) entity.id = ov.entity.id; // 합쳐진 이름은 새 id 를 쓴다
  const c = (ov?.categories || []).find((x) => x.key === categoryKey);
  return c && Number.isInteger(c.rank) && c.rank > 0 ? { rank: c.rank } : null;
}

/** 에디션마다의 1위(26번까지). 저장소에는 줄인 값만 두고 그 주에는 다시 부르지 않는다 */
export async function loadHistory(get, key) {
  const r = await get(`/categories/${encodeURIComponent(key)}/history`, { weeks: 26, top: 3 }, 'sources', { reduce: toTimeline });
  return { ...r, data: toTimeline(r.data) };
}

async function loadMethodology(get) {
  try {
    return (await get('/methodology', {}, 'methodology')).data;
  } catch (e) {
    if (e instanceof BusyError) return null;
    throw e;
  }
}

/** 고르기 흐름: 순위표(상위 100) 밖 이름 찾기. 분야를 먼저 정하고, 검색 결과 중 이름·분야가 모두 맞는 것만 돌려준다 */
export async function searchNamesInCategory(get, key, q) {
  const cats = await loadCategories(get);
  const cat = cats.find((c) => c.key === key);
  if (!cat) return { ok: false, code: 'not_found', message: '그 카테고리를 찾지 못했습니다' };
  const query = String(q || '').trim().slice(0, 40);
  if (norm(query).length < 2) return { ok: true, items: [], category: { key: cat.key, name: cat.name_ko } };
  const { data } = await get('/entities/search', { q: query, limit: 20 }, 'entity');
  return { ok: true, category: { key: cat.key, name: cat.name_ko }, items: pickEntityInCategory(data.entities, query, key) };
}

/** 고르기 흐름: 카테고리의 이름 목록(순위 상위 100) */
export async function categoryNames(get, key) {
  const cats = await loadCategories(get);
  const cat = cats.find((c) => c.key === key);
  if (!cat) return { ok: false, code: 'not_found', message: '그 카테고리를 찾지 못했습니다' };
  const { data, stale } = await loadRanking(get, key);
  return {
    ok: true,
    stale,
    category: { key: cat.key, name: cat.name_ko, url: categoryUrl(cat.key) },
    edition: { week_start: data.week_start, label: labelDate(data.week_start) },
    names: data.rankings.map((r) => ({ id: r.id, name: r.name, rank: r.rank })),
  };
}

async function resolveFromText(get, cats, text, spans) {
  const textCats = findCategoriesInText(text, cats);
  const leaders = findLeaderNames(text, cats);
  const names = [];
  let searches = 0;
  const searched = new Set();
  const tryQuery = async (q) => {
    const k = norm(q);
    if (searched.has(k) || searches >= MAX_NAME_SEARCHES) return null;
    searched.add(k);
    searches++;
    const { data } = await get('/entities/search', { q, limit: 10 }, 'entity');
    return pickEntity(data.entities, text);
  };
  let entity = null;
  let leadKeys = null;
  for (const l of leaders.slice(0, 1)) {
    entity = await tryQuery(l.name);
    if (entity) leadKeys = l.leads;
  }
  if (!entity) {
    const cands = candidateNames(text, { remove: spans.map((s) => [s.start, s.end]), categoryNames: textCats.map((c) => c.name_ko) });
    for (const q of cands) {
      if (searches >= MAX_NAME_SEARCHES) break;
      entity = await tryQuery(q);
      if (entity) {
        const li = leaderIndex(cats).get(norm(entity.name));
        leadKeys = li ? li.leads : null;
        break;
      }
    }
  }
  return { entity, textCats, leadKeys, searches, names };
}

function sentenceFlags(text, category) {
  return {
    hasCategory: !!category && norm(text).includes(norm(category.name_ko)),
    hasEdition: mentionsEdition(text),
  };
}

/**
 * 입력 두 가지:
 *  - { text }                       문장 붙여넣기
 *  - { entity:{id,name}, category, claims:[{expr,phrase?,rank?}], text? }  고르기·카테고리 바꾸기
 */
export async function check(get, input, deps = {}) {
  const now = deps.now ? deps.now() : new Date();
  const text = String(input.text || '').slice(0, MAX_TEXT);
  const cats = await loadCategories(get);
  let entity = input.entity && typeof input.entity.id === 'string' && typeof input.entity.name === 'string'
    ? { id: input.entity.id.slice(0, 80), name: input.entity.name.slice(0, 80) }
    : null;
  let category = null;
  let alternatives = [];
  let claims = Array.isArray(input.claims)
    ? input.claims.filter((c) => c && EXPR[c.expr]).slice(0, 5).map((c) => ({
        expr: c.expr,
        phrase: String(c.phrase || EXPR[c.expr].label).slice(0, 40),
        ...(Number.isInteger(c.rank) && c.rank > 0 && c.rank <= 1000 ? { rank: c.rank } : {}),
        ...(Number.isInteger(c.weeks) && c.weeks > 0 && c.weeks <= 200 ? { weeks: c.weeks } : {}),
      }))
    : null;
  let textCats = findCategoriesInText(text, cats);
  let endorsement = null;
  const notices = [];

  if (!entity) {
    if (text.trim().length < 2) return { ok: false, code: 'empty', message: '문장을 붙여 넣어 주세요' };
    const spans = findExpressions(text);
    claims = mergeClaims(spans.map((s) => ({ expr: s.expr, phrase: s.phrase, ...(s.rank != null ? { rank: s.rank } : {}), ...(s.weeks ? { weeks: s.weeks } : {}) })));
    endorsement = findEndorsement(text);
    const r = await resolveFromText(get, cats, text, spans);
    if (!r.entity) {
      const guess = r.textCats[0] || null;
      return {
        ok: false,
        code: 'no_entity',
        message: '문장에서 GenRank 에 있는 이름을 찾지 못했습니다',
        notices: regionNotice(text, claims) ? [regionNotice(text, claims)] : [],
        categoryGuess: guess ? { key: guess.key, name: guess.name_ko } : null,
        claims,
      };
    }
    entity = { id: r.entity.id, name: r.entity.name };
    textCats = r.textCats;
    const picked = chooseCategory(r.entity.categories, r.textCats, r.leadKeys);
    category = picked ? { key: picked.key, name_ko: picked.name_ko } : null;
    alternatives = r.entity.categories.filter((c) => !picked || c.key !== picked.key).slice(0, 5).map((c) => ({ key: c.key, name: c.name_ko }));
  } else {
    const c = cats.find((x) => x.key === input.category);
    if (!c) return { ok: false, code: 'not_found', message: '그 카테고리를 찾지 못했습니다' };
    category = { key: c.key, name_ko: c.name_ko };
    if (input.alternatives) alternatives = input.alternatives;
  }
  if (!category) return { ok: false, code: 'no_category', message: '이 이름이 순위에 오른 카테고리를 찾지 못했습니다' };
  if (!claims || claims.length === 0) {
    return { ok: true, needExpression: true, entity, category: { key: category.key, name: category.name_ko, url: categoryUrl(category.key) }, alternatives, results: [], notices };
  }

  const needs = new Set(claims.map((c) => c.expr));
  const facts = { entity, category, sentence: { hasCategory: true, hasEdition: true } };
  let stale = false;
  const mark = (r) => { if (r?.stale) stale = true; return r; };

  // 순위가 필요한 표현: 1위·올랐다·가장 인기(순위 문장)
  const rankingNeeded = ['rank', 'rose', 'popular', 'most', 'streak'].some((x) => needs.has(x));
  let latest = null;
  if (rankingNeeded) {
    const r = mark(await loadRanking(get, category.key));
    latest = r.data;
  }
  const rowOf = (data) => (data?.rankings || []).find((x) => x.id === entity.id) || null;
  let rk = rowOf(latest);
  // 순위표(상위 100)에 없으면 이름 개요의 「그 분야」 순위를 쓴다. 분야가 다르면 쓰지 않는다.
  let outside = null;
  if (rankingNeeded && latest && !rk) outside = await rankFromOverview(get, entity, category.key, latest.week_start, mark);
  if (outside) rk = { rank: outside.rank, previous_rank: null };
  facts.ranking = latest ? { week_start: latest.week_start, previous_week: latest.previous_week, methodology_version: latest.methodology_version, rank: rk ? rk.rank : null, previous_rank: rk ? rk.previous_rank : null } : null;
  if (outside) notices.push(`${category.name_ko} 순위표 상위 100위 밖의 이름이라 이름 개요(GenRank.com)의 ${category.name_ko} 순위를 썼습니다. 올랐는지 비교할 지난 순위는 없습니다.`);
  if (outside) {
    const sim = similarRanked(latest && latest.rankings, entity);
    if (sim) notices.push(`${category.name_ko} 순위표에 비슷한 이름 「${sim.name}」(${sim.rank}위)이 따로 있습니다. GenRank 는 두 이름을 다른 항목으로 잽니다. 그 이름을 뜻했다면 「${sim.name}」으로 다시 넣어 주세요.`);
  }

  // 문장에 적힌 에디션 날짜가 최신이 아니면 그날 순위를 읽어 과거형으로 고친다
  const wanted = input.edition || findEditionDate(text, latest ? latest.week_start.slice(0, 4) : String(now.getFullYear()));
  if (needs.has('rank') && wanted && latest && wanted !== latest.week_start) {
    if (!isSunday(wanted)) {
      notices.push(`${labelDate(wanted)} 은(는) 에디션 날짜(일요일)가 아니라 최신 에디션 기준으로 봤습니다.`);
    } else {
      try {
        const past = mark(await loadRanking(get, category.key, wanted)).data;
        const pr = rowOf(past);
        facts.latest = { week_start: latest.week_start, rank: rk ? rk.rank : null };
        facts.ranking = { week_start: past.week_start, previous_week: past.previous_week, methodology_version: past.methodology_version, rank: pr ? pr.rank : null, previous_rank: pr ? pr.previous_rank : null };
      } catch (e) {
        if (!(e instanceof ApiError)) throw e;
        notices.push(`${labelDate(wanted)} 에디션을 찾지 못해 최신 에디션 기준으로 봤습니다.`);
      }
    }
  }

  if (['most', 'all', 'popular'].some((x) => needs.has(x))) {
    const m = mark(await loadMatrix(get, category.key, entity.id));
    facts.matrix = m.data;
    if (facts.ranking && facts.ranking.rank == null) {
      const row = m.data.rows.find((x) => x.id === entity.id);
      if (row && Number.isFinite(row.rank)) facts.ranking.rank = row.rank;
    }
  }
  // 1위 이력: 「올랐다」의 방법론 버전, 「내내」 판정, 그리고 「1위」 문장이 언제부터 맞았는지의 띠
  const topClaim = needs.has('streak') || claims.some((c) => c.expr === 'rank' && (c.rank ?? 1) === 1);
  if ((needs.has('rose') && facts.ranking) || topClaim) {
    try {
      facts.history = mark(await loadHistory(get, category.key)).data;
      facts.timeline = facts.history;
    } catch (e) {
      if (!(e instanceof ApiError || e instanceof BusyError)) throw e;
      facts.history = null;
    }
  }
  const methodology = await loadMethodology(get);
  facts.methodology = methodology ? { current: methodology.current, next: methodology.next } : null;

  const flags = sentenceFlags(text, category);
  const results = claims.map((c) => {
    const f = { ...facts, sentence: text ? flags : { none: true, hasCategory: true, hasEdition: true } };
    return judge(c, f);
  });
  if (endorsement) {
    notices.push(`「${endorsement}」: GenRank.com 이 추천·인증·보증·선정했다는 뜻으로 쓰면 안 됩니다. 「GenRank.com 지수 기준」으로 고쳐 쓰세요.`);
  }
  const rn = text ? regionNotice(text, claims) : null;
  if (rn) notices.push(rn);
  const tl = topClaim && facts.timeline && facts.timeline.weeks.length ? facts.timeline : null;
  const everTop = tl ? recordOf(tl, entity.id).count > 0 : false;
  const cited = facts.ranking?.week_start || tl?.week_start;
  const sources = await loadSources(get, category.key);
  const nm = nextMethodologyNotice(facts.methodology, facts.ranking?.week_start);
  const edition = facts.ranking
    ? { week_start: facts.ranking.week_start, label: labelDate(facts.ranking.week_start), methodology_version: facts.ranking.methodology_version }
    : facts.matrix ? { week_start: facts.matrix.window?.to_week, label: labelDate(facts.matrix.window?.to_week) } : null;
  if (stale) notices.push('GenRank 조회를 아끼느라 조금 전 저장해 둔 값을 썼습니다. 이 값도 같은 에디션의 GenRank.com 숫자입니다.');
  return {
    ok: true,
    entity,
    category: { key: category.key, name: category.name_ko, url: categoryUrl(category.key) },
    alternatives,
    edition,
    methodologyNotice: nm,
    results,
    notices,
    timeline: tl ? { ...tl, category: { key: category.key, name: category.name_ko } } : null,
    status: everTop ? sentenceStatus(tl, entity.id, cited).state : null,
    page: everTop ? `/s/${encodeURIComponent(category.key)}/${encodeURIComponent(entity.id)}${cited ? `?d=${cited}` : ''}` : `/c/${encodeURIComponent(category.key)}`,
    sources,
    source: SOURCE_LINE,
    claims,
    thisWeek: kstWeekStart(now),
  };
}
