// 이름·카테고리 찾기(낱말 규칙, LLM 없음). 순수 함수.

export function norm(s) {
  return String(s || '').normalize('NFKC').toLowerCase().replace(/[\s·・.,'"“”‘’`´()[\]{}<>!?~:;\-_/\\|&+*]+/g, '');
}

/** 카테고리 목록 -> 검색에 쓰는 가벼운 꼴 */
export function compactCategories(list) {
  return (list || []).map((c) => ({
    key: c.key,
    name_ko: c.name_ko,
    name_en: c.name_en,
    level: c.level,
    parent_key: c.parent_key || null,
    brands: c.brands || 0,
    leaders: (c.leaders || []).map((l) => ({ id: l.id, name: l.name })),
  }));
}

const indexMemo = new WeakMap();

/** 지수 상위 3 이름 -> 로컬 이름 사전 */
export function leaderIndex(cats) {
  if (indexMemo.has(cats)) return indexMemo.get(cats);
  const idx = new Map(); // normName -> {id,name,leads:Set<categoryKey>}
  for (const c of cats) {
    for (const l of c.leaders) {
      const n = norm(l.name);
      if (n.length < 2) continue;
      const cur = idx.get(n) || { id: l.id, name: l.name, leads: new Set() };
      cur.leads.add(c.key);
      idx.set(n, cur);
    }
  }
  indexMemo.set(cats, idx);
  return idx;
}

/** 문장 속에 들어 있는 상위 3 이름. 긴 이름 우선. */
export function findLeaderNames(text, cats) {
  const t = norm(text);
  const hits = [];
  for (const [n, v] of leaderIndex(cats)) {
    if (t.includes(n)) hits.push({ norm: n, ...v });
  }
  return hits.sort((a, b) => b.norm.length - a.norm.length);
}

/** 문장에 이름이 나오는 카테고리. 긴 이름·깊은 단계 우선. */
export function findCategoriesInText(text, cats) {
  const t = norm(text);
  const out = [];
  for (const c of cats) {
    const n = norm(c.name_ko);
    if (n.length >= 2 && t.includes(n)) out.push(c);
  }
  return out.sort((a, b) => norm(b.name_ko).length - norm(a.name_ko).length || b.level - a.level);
}

/** 카테고리 검색(첫 화면 고르기 흐름): 정확 > 앞부분 > 포함 > 영문 > 키 */
export function searchCategories(cats, q, limit = 12) {
  const n = norm(q);
  if (n.length < 1) return [];
  const byKey = new Map(cats.map((c) => [c.key, c]));
  const scored = [];
  for (const c of cats) {
    const name = norm(c.name_ko);
    const en = norm(c.name_en);
    let s = 0;
    if (name === n) s = 100;
    else if (name.startsWith(n)) s = 80;
    else if (name.includes(n)) s = 60;
    else if (en.startsWith(n)) s = 40;
    else if (en.includes(n) || norm(c.key).includes(n)) s = 30;
    if (!s) continue;
    // 이름 안에 들어 있는 상위 3 이름도 힌트로 삼는다
    scored.push({ c, s: s + Math.min(c.brands, 500) / 1000 });
  }
  // 상위 3 이름으로도 찾는다(예: 「맘스터치」 -> 외식 프랜차이즈)
  for (const c of cats) {
    if (scored.some((x) => x.c.key === c.key)) continue;
    if (c.leaders.some((l) => norm(l.name).includes(n))) scored.push({ c, s: 20 + Math.min(c.brands, 500) / 1000 });
  }
  return scored
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map(({ c }) => ({
      key: c.key,
      name: c.name_ko,
      parent: c.parent_key && byKey.get(c.parent_key) ? byKey.get(c.parent_key).name_ko : '',
      brands: c.brands,
      leaders: c.leaders.map((l) => l.name),
    }));
}

const PARTICLES = /(?:이라는|라는|이라고|라고|으로서|으로써|에서는|에서도|에서|께서|이다|입니다|으로|까지|부터|보다|처럼|만큼|이며|이고|에게|한테|은|는|이|가|을|를|의|도|만|와|과|로|에|랑)$/;

/** 이름이 들어 있을 만한 낱말 후보. 긴 후보부터. 표현·카테고리 낱말은 뺀다. */
export function candidateNames(text, { remove = [], categoryNames = [] } = {}) {
  let src = String(text || '');
  // 표현 자리는 공백으로 가린다(뒤에서부터)
  for (const [s, e] of [...remove].sort((a, b) => b[0] - a[0])) src = src.slice(0, s) + ' '.repeat(e - s) + src.slice(e);
  for (const cn of categoryNames) {
    const chars = [...String(cn).replace(/\s+/g, '')].map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (chars.length >= 2) src = src.replace(new RegExp(chars.join('\\s*'), 'g'), ' ');
  }
  const tokens = src
    .split(/[\s,.!?"“”‘’'()[\]{}<>:;/\\|~]+/)
    .map((w) => w.trim())
    .filter(Boolean)
    .map((w) => {
      const stripped = w.length > 2 ? w.replace(PARTICLES, '') : w;
      return stripped.length >= 2 ? stripped : w;
    });
  const catSet = new Set(categoryNames.map(norm));
  const ok = (w) => norm(w).length >= 2 && !/^\d+$/.test(w) && !catSet.has(norm(w));
  const singles = [];
  const pairs = [];
  for (let i = 0; i < tokens.length; i++) {
    if (ok(tokens[i])) singles.push(tokens[i]);
    if (i + 1 < tokens.length && ok(tokens[i]) && ok(tokens[i + 1])) pairs.push(`${tokens[i]} ${tokens[i + 1]}`);
  }
  const byLen = (a, b) => norm(b).length - norm(a).length;
  // 낱말 하나짜리 이름이 대부분이라 먼저, 띄어 쓴 이름(예: 서울대 치과병원)은 그 뒤
  return [...new Set([...singles.sort(byLen), ...pairs.sort(byLen)])];
}

/** 검색 결과 중 문장 속 이름과 맞는 것. 맞는 것이 없으면 null */
export function pickEntity(results, text) {
  const t = norm(text);
  let best = null;
  for (const e of results || []) {
    if (!e.categories || e.categories.length === 0) continue;
    const kind = e.match?.kind;
    if (!['exact', 'alias', 'name'].includes(kind)) continue;
    const names = [e.name, ...(e.aliases || [])].map(norm).filter((n) => n.length >= 2);
    const hit = names.filter((n) => t.includes(n)).sort((a, b) => b.length - a.length)[0];
    if (!hit) continue;
    if (!best || hit.length > best.len) best = { entity: e, len: hit.length };
  }
  return best ? best.entity : null;
}

/** 이름이 결정된 뒤 카테고리 고르기. 문장 속 카테고리 > 그 이름이 상위 3 에 드는 카테고리 > 첫째 */
export function chooseCategory(entityCategories, textCats, leadKeys) {
  const keys = entityCategories.map((c) => c.key);
  const inText = textCats.find((c) => keys.includes(c.key));
  if (inText) return entityCategories.find((c) => c.key === inText.key);
  const lead = entityCategories.find((c) => leadKeys && leadKeys.has(c.key));
  return lead || entityCategories[0] || null;
}

/**
 * 고른 분야 안에서 검색어와 이름이 맞는 항목만(검색 첫 항목을 그대로 믿지 않는다).
 * 이름·별칭이 검색어를 포함하거나 검색어가 이름·별칭을 포함하고, 그 이름이 그 분야에 속해야 한다.
 */
export function pickEntityInCategory(results, query, categoryKey) {
  const q = norm(query);
  const out = [];
  for (const e of results || []) {
    if (!e?.id || !e.name) continue;
    if (!(e.categories || []).some((c) => c.key === categoryKey)) continue;
    if (!['exact', 'alias', 'name'].includes(e.match?.kind)) continue;
    const names = [e.name, ...(e.aliases || [])].map(norm).filter((n) => n.length >= 2);
    if (!names.some((n) => n.includes(q) || q.includes(n))) continue;
    out.push({ id: String(e.id), name: String(e.name) });
    if (out.length >= 8) break;
  }
  return out;
}

/** 순위표 안의 「비슷한 이름」(GenRank 가 따로 재는 항목). 「대학교」↔「대」, 회사 꼬리만 다른 이름을 찾는다 */
export function nameCore(s) {
  return norm(s).replace(/대학교/g, '대').replace(/주식회사|㈜/g, '');
}
export function similarRanked(rows, entity) {
  const me = nameCore(entity && entity.name);
  if (me.length < 3) return null;
  return (rows || []).find((r) => {
    if (!r || r.id === entity.id) return false;
    const c = nameCore(r.name);
    return c.length >= 3 && (c === me || c.includes(me) || me.includes(c));
  }) || null;
}
