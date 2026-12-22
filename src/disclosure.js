// 글쓴이가 자기 글에 직접 적은 수수료·협찬 표시를 찾는다. 표시가 없다고 광고가 아니라는 뜻은 아니고, 있다고 거짓 글이라는 뜻도 아니다.
// 규칙은 한 줄(문장) 안에서만 본다: 「무엇을 받았는지」와 「받았다는 말」이 같은 줄에 있어야 하고, 「받지 않았다」는 줄은 뺀다.

const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };
const decodeEntities = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') {
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
  }
  return ENTITY[e.toLowerCase()] ?? m;
});

/** HTML 에서 사람이 읽는 글만 줄 단위로 */
export function textLines(html) {
  const t = String(html || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/?(p|div|li|ul|ol|br|hr|h[1-6]|td|th|tr|table|section|article|header|footer|blockquote|figcaption|dd|dt)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return decodeEntities(t)
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
    .split(/\n+|(?<=[.!?。])\s+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

const PROGRAM = /파트너스|쇼핑\s*커넥트|제휴\s*(?:링크|마케팅|활동|사|업체|프로그램)|어필리에이트|affiliate/i;
const MONEY = /수수료|커미션|수익(?:금|의)?\s*(?:일부|을)|commission/i;
const GOT = /받(?:[을는고습았으아며]|지만)|지급|제공|발생|지원|earn/i;
const THING = '(?:제품|상품|서비스|물품|원고료|고료|제작비|체험권|이용권|식사권|숙박권|대여)';
const GIVEN = new RegExp(`${THING}[^.]{0,30}?(?:제공|지원|협찬|지급|대여)?\\s*(?:을|를)?\\s*받(?:아|았|은|고|음)`);
const SPONSORED = /협찬\s*(?:을|를)?\s*받(?:아|았|은|고|음)/;
const SELF = /(?:본|이|해당)\s*(?:포스팅|포스트|글|게시물|게시글|콘텐츠|컨텐츠|리뷰|원고|후기|기사)|작성(?:하|한|했|되|된)|솔직\s*(?:한\s*)?후기/;
const PAID_AD = /(?:본|이|해당)\s*(?:포스팅|포스트|글|게시물|콘텐츠|컨텐츠|영상)[^.]{0,12}(?:유료\s*광고|광고)를?\s*포함/;
const DENY = /(?:협찬|제공|지원|수수료|광고|원고료|대가)[^.]{0,14}(?:받지\s*(?:않|못)|받은\s*(?:글|적|바|것|건|게)?\s*(?:이|은|도)?\s*(?:아닙|아니|없)|아닙니다|없습니다|없이)/;
const OFFER = /신청|모집|수집|개인정보|보유|이용\s*목적/; // 체험단 모집·개인정보 안내

/** 한 줄이 표시인지. 'commission'(제휴 링크 수수료) | 'sponsored'(제품·원고료) | null */
export function kindOf(line) {
  const l = String(line || '');
  if (l.length < 8 || l.length > 400) return null;
  if (DENY.test(l) && !(PROGRAM.test(l) && MONEY.test(l))) return null;
  if (/수수료[^.]{0,8}받지\s*(?:않|못)/.test(l)) return null;
  if (MONEY.test(l) && GOT.test(l) && (PROGRAM.test(l) || /(?:링크|구매|구입|판매)[^.]{0,40}(?:수수료|커미션)/.test(l))) return 'commission';
  if (OFFER.test(l)) return null;
  if (PAID_AD.test(l)) return 'sponsored';
  if ((GIVEN.test(l) || SPONSORED.test(l)) && SELF.test(l)) return 'sponsored';
  return null;
}

/** 글 하나에서 처음 나오는 표시. 문구는 원문 그대로 최대 max 자 */
export function findDisclosure(html, max = 90) {
  for (const l of textLines(html)) {
    const kind = kindOf(l);
    if (!kind) continue;
    const at = l.search(/본\s|이\s|해당\s|제휴|파트너스|쇼핑\s*커넥트|수수료|제품|원고료|협찬/);
    const from = l.length <= max ? 0 : Math.max(0, Math.min(at < 0 ? 0 : at, l.length - max));
    const cut = l.slice(from, from + max).trim();
    return { kind, quote: `${from > 0 ? '…' : ''}${cut}${from + max < l.length ? '…' : ''}`.replace(/^["'“‘*※▲\s]+|["'”’\s]+$/g, '') };
  }
  return null;
}

// 글이 아니라 물건을 파는 쪽, 영상, 로그인해야 보이는 곳, 여러 사람의 짧은 후기를 모은 곳은 열지 않는다
const NOT_ARTICLE = /(?:^|\.)(?:shopping\.naver\.com|smartstore\.naver\.com|brand\.naver\.com|shopping\.google\.com|coupang\.com|gmarket\.co\.kr|auction\.co\.kr|11st\.co\.kr|danawa\.com|youtube\.com|youtu\.be|instagram\.com|facebook\.com|tiktok\.com|x\.com|cafe\.naver\.com|glowpick\.com|genrank\.com)$/i;

/** 열어 볼 주소로 바꾼다. 열지 않을 곳이면 null. 네이버 블로그는 본문이 바로 오는 모바일 주소로 */
export function readableUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.port || u.username || !/\.[a-z]{2,}$/i.test(u.hostname)) return null;
  if (NOT_ARTICLE.test(u.hostname)) return null;
  if (/(?:^|\.)blog\.naver\.com$/i.test(u.hostname)) {
    const m = /^\/([\w-]+)\/(\d+)/.exec(u.pathname);
    const id = m ? m[1] : u.searchParams.get('blogId');
    const no = m ? m[2] : u.searchParams.get('logNo');
    return id && no ? `https://m.blog.naver.com/${id}/${no}` : null;
  }
  u.hash = '';
  return u.href;
}
