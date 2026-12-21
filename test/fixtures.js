// 필드 꼴만 맞춘 작은 가짜 값(실제 GenRank 응답이 아님).
export const CATS = [
  { key: 'services', name_ko: '서비스', name_en: 'Services', level: 1, parent_key: null, brands: 9000, leaders: [] },
  { key: 'foo-chicken', name_ko: '가짜 외식', name_en: 'Fake Dining', level: 2, parent_key: 'services', brands: 30, leaders: [{ id: 'e1', name: '맘모스' }, { id: 'e2', name: '샐러딩' }, { id: 'e3', name: '버거왕' }] },
  { key: 'foo-dental', name_ko: '가짜 치과', name_en: 'Fake Dental', level: 3, parent_key: 'services', brands: 20, leaders: [{ id: 'd1', name: '서울가짜치과병원' }] },
];

const mk = (id, name, rank, prev) => ({ id, slug: name, name, rank, score: 100 - rank, previous_rank: prev });

export function rankings({ prev = 3, week = '2026-12-20', pw = '2026-12-13', ver = '7.2' } = {}) {
  return {
    category: { key: 'foo-chicken', name_ko: '가짜 외식' },
    week_start: week,
    previous_week: pw,
    methodology_version: ver,
    total: 3,
    rankings: [mk('e1', '맘모스', 1, 1), mk('e2', '샐러딩', 2, prev), mk('e3', '버거왕', 3, 2)],
  };
}

const cell = (id, trials, mentions) => ({ model_id: id, trials, mentions });
const SURF = [
  { model_id: 'a/one', name: '원', role: 'scored', weight: 25 },
  { model_id: 'a/two', name: '투', role: 'scored', weight: 23 },
  { model_id: 'a/obs', name: '관찰', role: 'observed', weight: 0 },
];
export function matrix({ e1 = [5, 2], e2 = [5, 0], e3 = [5, 9] } = {}) {
  const row = (id, name, rank, [t, m]) => ({
    id, slug: name, name, rank, pinned: false,
    cells: [cell('a/one', t, m), cell('a/two', t, m > 0 ? 1 : 0), cell('a/obs', t, 0)],
    total: { trials: t * 2, mentions: m + (m > 0 ? 1 : 0) },
  });
  return {
    window: { from_week: '2026-11-29', to_week: '2026-12-20' },
    surfaces: SURF,
    rows: [row('e1', '맘모스', 1, e1), row('e2', '샐러딩', 2, e2), row('e3', '버거왕', 3, e3)],
  };
}

export function history(versions) {
  return { weeks: versions.map(([week_start, methodology_version]) => ({ week_start, methodology_version })), entities: [], points: [] };
}

export const METHOD = { current: { version: '7.2', effective_from: '2026-12-20' }, next: { version: '7.3', effective_from: '2026-12-27', announced: '2026-12-19' } };

export const ENTITY_E1 = { id: 'e1', slug: '맘모스', name: '맘모스', aliases: ['맘모스'], categories: [{ key: 'orgs-brands', name_ko: '기업', level: 2 }, { key: 'foo-chicken', name_ko: '가짜 외식', level: 2 }], match: { kind: 'exact', score: 1 } };
