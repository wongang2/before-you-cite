// GenRank API 를 부르는 서버 함수는 이 파일의 genrankFetch 하나뿐이다(브라우저는 부르지 않는다).
// 키는 배포 서버 환경변수 GENRANK_API_KEY. 화면·로그·응답에 싣지 않는다.

const BASE = 'https://www.genrank.com/api/v2';
const MAX_WAIT_SECONDS = 8;

export class BusyError extends Error {
  constructor(reason, message, retryAfter) {
    super(message || '잠시 뒤 다시 시도해 주세요');
    this.name = 'BusyError';
    this.reason = reason; // 'rate' | 'quota' | 'budget' | 'unavailable' | 'nokey'
    this.retryAfter = retryAfter; // 'rate' 일 때 기다릴 초
  }
}

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code || String(status));
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const sleepDefault = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {{GENRANK_API_KEY?:string}} env
 * @param {string} path  예: /categories/foo/rankings
 * @param {Record<string,string|number>} params  language=ko 는 자동으로 붙음
 * @param {{fetchFn?:typeof fetch, sleep?:(ms:number)=>Promise<void>, onHeaders?:(h:Headers)=>void}} [opt]
 */
export async function genrankFetch(env, path, params = {}, opt = {}) {
  const key = env?.GENRANK_API_KEY;
  if (!key) throw new BusyError('nokey', '서버에 GenRank 키가 설정돼 있지 않습니다');
  const fetchFn = opt.fetchFn || fetch;
  const sleep = opt.sleep || sleepDefault;
  const qs = new URLSearchParams({ language: 'ko', ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) });
  let url = `${BASE}${path}?${qs}`;
  let followed = false; // 합쳐진 이름(301)을 따라가는 것은 한 번만
  for (let attempt = 0; attempt < 3; attempt++) {
    let res;
    try {
      res = await fetchFn(url, { redirect: 'manual', headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', 'User-Agent': 'before-you-cite/1.2' } });
    } catch {
      throw new BusyError('unavailable');
    }
    opt.onHeaders?.(res.headers);
    if (res.status === 429) {
      let body = {};
      try { body = await res.json(); } catch { /* 본문 없음 */ }
      const wait = Number(body.retry_after_seconds ?? res.headers.get('Retry-After') ?? 5);
      const code = body.code || 'RATE_LIMITED';
      if (code === 'QUOTA_EXCEEDED') throw new BusyError('quota');
      if (attempt === 0 && wait <= MAX_WAIT_SECONDS) {
        await sleep(Math.max(1, wait) * 1000);
        continue;
      }
      throw new BusyError('rate', undefined, wait);
    }
    if (res.status === 301 && !followed) {
      // 합쳐진 이름: 본문의 redirected_to.id 로 같은 경로를 한 번 다시 부른다(옛 id 는 새 id 로 바뀜)
      let body = {};
      try { body = await res.json(); } catch { /* 본문 없음 */ }
      const to = body?.redirected_to?.id;
      const m = /^\/entities\/([^/]+)(\/.*)?$/.exec(path);
      if (to && m) {
        followed = true;
        url = `${BASE}/entities/${encodeURIComponent(to)}${m[2] || ''}?${qs}`;
        attempt--;
        continue;
      }
      throw new ApiError(301, body?.code, body?.error);
    }
    if (res.status === 503) throw new BusyError('unavailable');
    let json = null;
    try { json = await res.json(); } catch { /* 본문이 JSON 이 아님 */ }
    if (!res.ok) throw new ApiError(res.status, json?.code, json?.error);
    return json;
  }
  throw new BusyError('rate');
}
