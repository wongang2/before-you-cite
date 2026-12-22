// 날짜·조사 도우미. API 의 week_start 는 YYYY-MM-DD(KST 일요일) 문자열이다.

export function ymdParts(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
  if (!m) return null;
  return { y: +m[1], m: +m[2], d: +m[3] };
}

/** 2026-12-20 -> 2026년 12월 20일 */
export function labelDate(ymd) {
  const p = ymdParts(ymd);
  return p ? `${p.y}년 ${p.m}월 ${p.d}일` : String(ymd ?? '');
}

/** 2026-12-20 -> 12월 20일 */
export function shortDate(ymd) {
  const p = ymdParts(ymd);
  return p ? `${p.m}월 ${p.d}일` : String(ymd ?? '');
}

export function addDays(ymd, days) {
  const p = ymdParts(ymd);
  if (!p) return ymd;
  const t = Date.UTC(p.y, p.m - 1, p.d) + days * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

export function isSunday(ymd) {
  const p = ymdParts(ymd);
  return !!p && new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay() === 0;
}

/** KST 기준 날짜 문자열(YYYY-MM-DD) */
export function kstDate(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
}

/** 가장 최근 일요일(KST). GenRank 한 주는 일요일 0시 KST 에 시작한다. */
export function kstWeekStart(now = new Date()) {
  const d = kstDate(now);
  const p = ymdParts(d);
  const dow = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  return addDays(d, -dow);
}

function hasBatchim(word) {
  const ch = String(word || '').trim().slice(-1);
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  return null; // 한글이 아님
}

/** 이름 + 은/는 (한글이 아니면 「은(는)」) */
export function topic(name) {
  const b = hasBatchim(name);
  return `${name}${b === null ? '은(는)' : b ? '은' : '는'}`;
}

export function pct(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/** 이름 + 이/가, 을/를 등: 받침을 모르면 둘 다 적는다 */
export function josa(name, withB, noB) {
  const b = hasBatchim(name);
  return `${name}${b === null ? `${withB}(${noB})` : b ? withB : noB}`;
}

/** 이름 + 으로/로. ㄹ받침과 숫자 1·2·4·5·7·8·9 뒤는 「로」, 읽는 법을 모르는 영문은 둘 다 적는다 */
export function toward(name) {
  const ch = String(name || '').trim().slice(-1);
  if (/[0-9]/.test(ch)) return `${name}${'036'.includes(ch) ? '으로' : '로'}`;
  const code = ch.charCodeAt(0);
  if (!(code >= 0xac00 && code <= 0xd7a3)) return `${name}(으)로`;
  const end = (code - 0xac00) % 28;
  return `${name}${end === 0 || end === 8 ? '로' : '으로'}`;
}

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
/** 2026-12-27 -> 12월 27일(일) */
export function shortDateDow(ymd) {
  const p = ymdParts(ymd);
  return p ? `${p.m}월 ${p.d}일(${DOW[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()]})` : '';
}
/** 2026-12-27 -> 12.27 */
export function dotDate(ymd) {
  const p = ymdParts(ymd);
  return p ? `${p.m}.${p.d}` : '';
}

const NUM = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
/** 5 -> 다섯 (10 까지, 그 위는 숫자) */
export const koNum = (n) => NUM[n] || String(n);
