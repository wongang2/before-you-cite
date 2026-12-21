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

// 실측 응답(12/21~22, 키 없음)에서 필요한 칸만 줄인 값. 외식 프랜차이즈 분야, 12/20 에디션.
export const CITATIONS_RAW = {
 "week_start": "2026-12-20",
 "answers": [
  {
   "model_id": "openai/gpt-6-luna",
   "asked": 8,
   "answers": 8,
   "cited_answers": 8
  },
  {
   "model_id": "serpapi/naver-ai-overview",
   "asked": 8,
   "answers": 8,
   "cited_answers": 8
  },
  {
   "model_id": "anthropic/claude-haiku-5.5",
   "asked": 8,
   "answers": 8,
   "cited_answers": 8
  },
  {
   "model_id": "google/gemini-3.5-flash-lite",
   "asked": 8,
   "answers": 8,
   "cited_answers": 8
  },
  {
   "model_id": "serpapi/google-ai-overview",
   "asked": 8,
   "answers": 8,
   "cited_answers": 5
  },
  {
   "model_id": "serpapi/naver-ai-mode",
   "asked": 8,
   "answers": 8,
   "cited_answers": 5
  }
 ],
 "domains": [
  {
   "domain": "blog.naver.com",
   "type": "portal",
   "responses": 15,
   "questions": 8,
   "models": 3,
   "urls": []
  },
  {
   "domain": "genrank.com",
   "type": "other",
   "responses": 7,
   "questions": 7,
   "models": 1,
   "urls": []
  },
  {
   "domain": "a-ha.io",
   "type": "community",
   "responses": 6,
   "questions": 4,
   "models": 4,
   "urls": []
  },
  {
   "domain": "fchamall.com",
   "type": "other",
   "responses": 6,
   "questions": 3,
   "models": 4,
   "urls": []
  }
 ]
};

export const QUESTIONS_RAW = {
 "total": 8,
 "questions": [
  {
   "id": "5057aec4-7b7a-4e2e-a721-2ee0282d6ee7",
   "slug": "restaurant-brands-best-general",
   "text": "치킨 프랜차이즈 순위 알려줘",
   "status": "active",
   "region_id": null
  },
  {
   "id": "6d44acb2-8b4e-4d05-8fb5-ca104e31f0d9",
   "slug": "restaurant-brands-best-general-3",
   "text": "햄버거 프랜차이즈 중에 어디가 제일 맛있어?",
   "status": "active",
   "region_id": null
  },
  {
   "id": "30f1c407-6af3-4f97-980d-5049418b89ce",
   "slug": "restaurant-brands-best-general-4",
   "text": "떡볶이 프랜차이즈 추천해 줘",
   "status": "active",
   "region_id": null
  }
 ]
};

export const RESULTS_RAW = {
 "week_start": "2026-12-20",
 "question": {
  "slug": "restaurant-brands-best-general",
  "text": "치킨 프랜차이즈 순위 알려줘"
 },
 "models": [
  {
   "model_id": "anthropic/claude-haiku-5.5",
   "name": "Claude Haiku 5.5"
  },
  {
   "model_id": "google/gemini-3.5-flash-lite",
   "name": "Gemini 3.5 Flash-Lite"
  },
  {
   "model_id": "openai/gpt-6-luna",
   "name": "GPT-6 Luna"
  },
  {
   "model_id": "serpapi/google-ai-overview",
   "name": "Google AI Overviews"
  },
  {
   "model_id": "serpapi/naver-ai-mode",
   "name": "Naver AI Tab"
  },
  {
   "model_id": "serpapi/naver-ai-overview",
   "name": "Naver AI Briefing"
  }
 ],
 "responses": [
  {
   "model_id": "anthropic/claude-haiku-5.5",
   "week_start": "2026-12-20",
   "response_text": "치킨 프랜차이즈 순위는 **가맹점 수**와 **브랜드 평판**으로 나뉘는데, 기준에 따라 결과가 꽤 다릅니다.\n\n**1. 가맹점 수 순위 (2024년 말 기준, 가장 많이 인용되는 자료)**\n\n1. BBQ: 2,316개. 공정거래위원회 가맹사업정보제공시스템에 따르면 지난해 기준 BBQ 가맹점 수는 2316개로 전년보다 67개 늘어 bhc를 제치고 1년 만에 1위 자리를 되찾았다.\n2. bhc: 2,228개 (지난 2023년보다 48개 줄어 두 번째로 많다)\n3. 교촌치킨: 1,361개\n4. 처갓집양념치킨: 1,254개\n5. 굽네치킨: 1,154개\n\n이후 순위로는 4처갓집양념치킨1,246개점, 5굽네치킨1,154개점 등이 있습니다. 다만 다른 집계 사이트는 bhc를 2,250개로 적는 등 출처마다 수치가 약간 다릅니다. 참고로 국내 치킨 프랜차이즈 가맹점 수가 사상 처음으로 3만 개를 넘어섰다.\n\n**2. 브랜드 평판 순위 (2026년 11월, 빅데이터 분석)**\n\n한국기업평판연구소 분석에서는 BHC, 교촌치킨, 굽네치킨, 60계치킨, 맘스터치, 자담치킨, 노랑통닭, 깐부치킨, BBQ, 처갓집양념치킨 순으로 나타났습니다. 2026년 9월 조사에서도 BHC가 1위였고 교촌치킨이 2위였습니다.\n\n**3. 참고: 매출 기준**\n\n2023년 자료에서는 가맹점 수 400개 이상으로 좁혀 평균 매출액을 계산했을 때의 1위는 교촌치킨(6억9430만",
   "citations": [
    {
     "url": "https://news.nate.com/view/20251228n03283",
     "domain": "news.nate.com",
     "title": "치킨 프랜차이즈 가맹점 3만개 돌파…전년보다 5.3% ↑ : 네이트 뉴스",
     "type": "portal"
    },
    {
     "url": "https://fchamall.com/franchise/%EC%B9%98%ED%82%A8",
     "domain": "fchamall.com",
     "title": "2026 치킨 프랜차이즈 순위 TOP 10 — BBQ·BHC 가맹점 수·매출 비교 · 프차몰",
     "type": "other"
    },
    {
     "url": "https://www.etoday.co.kr/news/view/2540156",
     "domain": "etoday.co.kr",
     "title": "치킨 프랜차이즈 가맹점 3만 개 시대…내수 포화에 점당 매출 정체 - 이투데이",
     "type": "media"
    },
    {
     "url": "https://www.energy-news.co.kr/news/articleView.html?idxno=229642",
     "domain": "energy-news.co.kr",
     "title": "치킨 전문점 2026년 11월 브랜드평판... BHC, 교촌치킨, 굽네치킨 順 < 산업·일반 < 뉴스 < 기사본문 - 에너지신문",
     "type": "other"
    },
    {
     "url": "https://news.nate.com/view/20250506n03744",
     "domain": "news.nate.com",
     "title": "가맹점주 매출 최대 치킨 프랜차이즈는 어디? : 네이트 뉴스",
     "type": "portal"
    }
   ],
   "status": "ok"
  },
  {
   "model_id": "google/gemini-3.5-flash-lite",
   "week_start": "2026-12-20",
   "response_text": "국내 치킨 프랜차이즈 순위는 기준(매출액, 가맹점 수, 소비자 선호도 등)에 따라 조금씩 다르게 나타납니다. 공정거래위원회 정보공개서 및 업계 통계를 바탕으로 한 주요 기준별 순위는 다음과 같습니다.\n\n---\n\n### 1. 가맹점 수 기준 순위 (매장 개수)\n전국에 가장 많은 가맹점을 보유하고 있는 브랜드 순위입니다. (주요 빅3 브랜드가 매장 수에서도 최상위권을 차지하고 있습니다)\n\n1. **제너시스BBQ (BBQ)** (약 2,300여 개)\n2. **bhc치킨** (약 2,200~2,250여 개)\n3. **교촌치킨** (약 1,360여 개)\n4. **처갓집양념치킨**\n5. **굽네치킨**\n*(그 뒤로 노랑통닭, 가마치통닭, 네네치킨, 자담치킨 등이 상위권에 위치해 있습니다.)*\n\n---\n\n### 2. 가맹점당 평균 매출액 기준 순위\n'점포당 돈을 얼마나 잘 버는가'를 보여주는 지표로, 공정거래위원회 정보공개서 기준 매장당 연평균 매출이 높은 브랜드들입니다.\n\n1. **교촌치킨** (가맹점당 평균 매출액 최상위권, 약 7억 원대)\n2. **청년치킨**\n3. **bhc치킨**\n4. **다사랑**\n5. **후라이드 참 잘하는집**\n*(교촌치킨은 전체 매장 수는 빅3 중 가장 적지만, 단위 매장당 매출액과 회전율이 매우 높은 편입니다.)*\n\n---\n\n### 3. 브랜드 평판 및 소비자 선호도 순위\n한국기업평판연구소 등에서 매월 발표하는 ",
   "citations": [
    {
     "url": "https://jeongyukheon.com/data/franchise/",
     "domain": "jeongyukheon.com",
     "title": "jeongyukheon.com",
     "type": "other"
    },
    {
     "url": "https://www.energy-news.co.kr/news/articleView.html?idxno=227365",
     "domain": "energy-news.co.kr",
     "title": "energy-news.co.kr",
     "type": "other"
    },
    {
     "url": "https://fchamall.com/franchise/%EC%B9%98%ED%82%A8",
     "domain": "fchamall.com",
     "title": "fchamall.com",
     "type": "other"
    },
    {
     "url": "https://www.ceomagazine.co.kr/ko-kr/articles/33853",
     "domain": "ceomagazine.co.kr",
     "title": "ceomagazine.co.kr",
     "type": "other"
    }
   ],
   "status": "ok"
  },
  {
   "model_id": "openai/gpt-6-luna",
   "week_start": "2026-12-20",
   "response_text": "치킨 프랜차이즈를 **가맹점 수, 즉 브랜드 규모 기준**으로 보면 아래 순서예요. **2026년 12월 19일 기준으로 확인되는 공정위 정보공개서 공시 자료**를 집계한 순위입니다. 브랜드마다 최신 공시 연도는 다를 수 있어요. ([jumpo.shop](https://jumpo.shop/franchise-ranking/chicken/))\n\n| 순위 | 브랜드 | 가맹점 수 |\n|---:|---|---:|\n| 1 | BBQ | 2,387개 |\n| 2 | BHC | 2,262개 |\n| 3 | 교촌치킨 | 1,362개 |\n| 4 | 처갓집양념치킨 | 1,246개 |\n| 5 | 굽네치킨 | 1,154개 |\n| 6 | 페리카나 | 971개 |\n| 7 | 네네치킨 | 869개 |\n| 8 | 노랑통닭 | 862개 |\n| 9 | 가마치통닭 | 832개 |\n| 10 | 지코바양념치킨 | 731개 |\n\n**가맹점 평균 매출 순위**로 보면 결과가 달라져요. 공시 자료 기준으로는 교촌치킨이 1위이고, 가맹점 수가 많다고 점포당 매출이나 수익성도 반드시 높은 건 아닙니다. ([jumpo.shop](https://jumpo.shop/franchise-ranking/chicken/))\n\n원하시면 **매출 순위**, **브랜드 인지도·인기 순위**, 또는 **창업 관점 순위**로도 정리해드릴게요.",
   "citations": [
    {
     "url": "https://jumpo.shop/franchise-ranking/chicken/",
     "domain": "jumpo.shop",
     "title": "2026년 치킨 프랜차이즈 순위 · 치킨 브랜드 순위·치킨 순위 비교 | 공정위 공시 데이터 기준",
     "type": "other"
    }
   ],
   "status": "ok"
  }
 ]
};

// 이름 개요(서울대치과병원, 치과 168위 등. 실측 12/21)
export const OVERVIEW_OUTSIDE = {
  meta: { week_start: '2026-12-20' },
  entity: { id: 'e9', name: '밖치과' },
  categories: [{ key: 'foo-dental', name_ko: '가짜 치과', rank: 168 }, { key: 'foo-chicken', name_ko: '가짜 외식', rank: 55 }, { key: 'services', name_ko: '서비스', rank: 1664 }],
};
