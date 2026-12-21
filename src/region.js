// 지역 이름 찾기. 판정에 쓰는 GenRank API 의 순위·언급 표(rankings·matrix·history)는 전국 기준이라, 지역 순위 문장은 판정하지 않고 안내만 한다(실측 12/22 실험 13).

export const REGION_NOTICE = '이 도구는 지역 순위 문장을 판정하지 않습니다. 판정에 쓰는 GenRank API 의 순위·언급 표가 전국 기준이라, 아래 결과도 전국 기준입니다.';

const WIDE = '서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|충청|전라|경상';
const CITIES = '수원|성남|용인|고양|부천|안산|안양|남양주|화성|평택|의정부|파주|김포|광명|광주|하남|천안|청주|전주|포항|창원|김해|진주|춘천|원주|강릉|목포|여수|순천|서귀포|구미|경주|양산|거제|시흥|군포|오산|이천|아산|익산|군산';
const SEOUL_GU = '강남|강동|강북|강서|관악|광진|구로|금천|노원|도봉|동대문|동작|마포|서대문|서초|성동|성북|송파|양천|영등포|용산|은평|종로|중랑|중구';
const PLACES = '홍대|판교|성수|해운대|잠실|여의도|이태원|명동|분당|일산|광교|송도|서면|광안리|동탄|건대|신촌|압구정|청담|강남역|역삼|삼성동|대치|목동|상암|한남|합정|연남|망원|광화문|종로|동성로|서면|제주도';

const NAMES = [...new Set(`${WIDE}|${CITIES}|${SEOUL_GU}|${PLACES}`.split('|'))].sort((a, b) => b.length - a.length);
// 조사나 끝, 띄어쓰기, 부호가 뒤따라야 지역 이름으로 본다(「강남구」「강남에서」「강남 치과」)
const AFTER = '(?:특별시|광역시|특별자치시|특별자치도|시|도|구|군|동|역|권|쪽|지역)?(?=$|[\\s,.!?·()「」"\'~]|에서|에|의|은|는|이|가|을|를|도|만|로|과|와|처럼|보다|부터)';
const NAME_RE = new RegExp(`(?<![가-힣])(?:${NAMES.join('|')})${AFTER}`, 'u');
// 이름 목록에 없는 동·구·시·군(예: 역삼동, 반포동): 두 글자 이상 + 접미
const SUFFIX_RE = /(?<![가-힣])([가-힣]{2,4})(동|구|시|군)(?=$|[\s,.!?·()「」"'~]|에서|에|의|은|는|이|가|을|를|도|만|로)/u;
const NOT_REGION = new Set(['고객군', '환자군', '연령군', '사용자군', '대상군', '비교군', '대조군', '실험군', '소비자군', '증후군', '지구', '세계', '지역구', '시장', '개발구', '전체구', '합계구', '공공구', '자동구', '경제구', '서비스군', '브랜드군', '상품군', '제품군', '기업군', '보험군']);

/** 문장 속 지역 이름 하나(없으면 null) */
export function findRegionName(text) {
  const t = String(text || '');
  const m = NAME_RE.exec(t);
  if (m) return m[0];
  const s = SUFFIX_RE.exec(t);
  if (s && !NOT_REGION.has(s[0])) return s[0];
  return null;
}

/** 지역 이름이 있고 순위 표현도 있으면 안내 문구, 아니면 null */
export function regionNotice(text, claims) {
  const hasRankTalk = (claims && claims.length > 0) || /순위|\d+\s*위|톱\s*\d+|\d+\s*등/.test(String(text || ''));
  if (!hasRankTalk) return null;
  return findRegionName(text) ? REGION_NOTICE : null;
}
