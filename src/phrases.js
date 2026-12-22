// 낱말 규칙으로 여섯 표현을 찾는다(LLM 없음). 겹치면 앞선 표현이 이긴다.

export const EXPR = {
  rank: { label: '1위', chip: '1위' },
  most: { label: '가장 많이 추천', chip: '가장 많이 추천' },
  all: { label: '모든 AI 가', chip: '모든 AI 가' },
  rose: { label: '올랐다', chip: '올랐다' },
  popular: { label: '가장 인기', chip: '가장 인기' },
  streak: { label: '내내', chip: '내내' },
};

// 우선순위 순서. 앞의 것이 먼저 자리를 차지한다.
const DEFS = [
  {
    // 「8주 연속」「두 달 내내」「줄곧」: 숫자가 있으면 그 주 수를 함께 읽는다
    expr: 'streak',
    re: /(?:(\d+)\s*(주|회|개\s*에디션|에디션|달|개월)\s*(?:째\s*)?(?:동안\s*)?(?:연속|내내|줄곧|계속)|(\d+)\s*(주|달|개월)\s*째|(?:한|두|세|몇)\s*달\s*(?:동안\s*)?(?:내내|연속|줄곧|계속)|줄곧|내내|연속(?:으로)?|계속해서|계속|한\s*번도\s*(?:안\s*바뀐|바뀌지\s*않은|놓치지\s*않은|내려오지\s*않은)|부동의)/g,
  },
  {
    expr: 'popular',
    re: /(?:판매|매출|인기|선호도?|만족도|구매)\s*(?:순위\s*)?(?:\d+\s*위|1\s*등)|가장\s*인기(?:\s*(?:있는|많은))?|제일\s*인기|인기\s*(?:최고|짱)|소비자(?:가|들이)?\s*(?:가장\s*)?선호|가장\s*(?:좋은|뛰어난|훌륭한|맛있는)|제일\s*(?:좋은|맛있는|뛰어난)|최고의|가장\s*많이\s*(?:팔린|팔리는|판매)/g,
  },
  {
    expr: 'all',
    re: /모든\s*(?:AI|A\.I\.|에이아이|인공지능)(?:\s*서비스)?(?:\s*(?:가|들이|들은|는|도|에서))?|(?:AI|에이아이|인공지능)\s*(?:들|서비스들?)?\s*(?:이|가|은|는)?\s*(?:모두|전부|다(?![가-힣]))|(?:AI|인공지능)\s*들?(?:이|가)?\s*(?:한결같이|만장일치로?|입을\s*모아)/giu,
  },
  {
    expr: 'most',
    re: /(?:가장|제일|최다)\s*많이\s*(?:추천|언급|꼽|뽑|선택|거론|인용)[가-힣]*|(?:추천|언급)\s*(?:횟수\s*)?최다/g,
  },
  {
    expr: 'rose',
    re: /(?:급\s*)?상승(?:했|하|세)?[가-힣]*|급부상[가-힣]*|껑충[가-힣]*|올랐[가-힣]*|오른|뛰어\s*올랐[가-힣]*|새로\s*(?:진입|입성|등장)[가-힣]*|신규\s*진입[가-힣]*|진입했[가-힣]*/g,
  },
  {
    expr: 'rank',
    re: /(\d+)\s*위(?![치험기원해생대탁장반안엄력세])|(\d+)\s*등(?![가-힣]*급)|톱\s*(\d+)/g,
  },
];

/** 「8주」「2달」을 에디션(주) 수로. 한 달은 네 에디션으로 본다 */
function streakWeeks(num, unit) {
  const n = Number(num);
  if (!Number.isInteger(n) || n < 1) return null;
  return /달|개월/.test(unit || '') ? n * 4 : n;
}

/**
 * @returns {{expr:string, phrase:string, start:number, end:number, rank?:number}[]} 문장 속 위치 순
 */
export function findExpressions(text) {
  const src = String(text || '');
  const taken = [];
  const out = [];
  for (const def of DEFS) {
    const re = new RegExp(def.re.source, def.re.flags.includes('g') ? def.re.flags : def.re.flags + 'g');
    let m;
    while ((m = re.exec(src))) {
      if (!m[0]) { re.lastIndex++; continue; }
      const start = m.index;
      const end = start + m[0].length;
      if (taken.some(([s, e]) => start < e && end > s)) continue;
      taken.push([start, end]);
      const item = { expr: def.expr, phrase: m[0].trim(), start, end };
      if (def.expr === 'rank') {
        const n = m[1] ?? m[2] ?? m[3];
        item.rank = Number(n);
      }
      if (def.expr === 'streak') {
        const w = streakWeeks(m[1] ?? m[3], m[2] ?? m[4]);
        if (w) item.weeks = w;
      }
      out.push(item);
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** 문장에 에디션 날짜가 적혀 있는가, 있으면 YYYY-MM-DD(연도 없으면 기본 연도) */
export function findEditionDate(text, defaultYear) {
  const src = String(text || '');
  let m = /(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(src);
  if (m) return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
  m = /(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(?:자\s*)?에디션/.exec(src);
  if (m && defaultYear) return `${defaultYear}-${String(m[1]).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}`;
  return null;
}

export function mentionsEdition(text) {
  return /에디션|\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일/.test(String(text || ''));
}

/** GenRank 가 추천·인증·보증·선정했다는 뜻의 표현 */
export function findEndorsement(text) {
  const m = /(?:GenRank(?:\.com)?|젠랭크)\s*(?:이|가|은|는|의)?\s*(?:공식\s*)?(?:추천|인증|보증|선정|공인)[가-힣]*/i.exec(String(text || ''));
  return m ? m[0] : null;
}
