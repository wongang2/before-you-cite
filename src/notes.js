// 각주 노트: AI 답에서 인용할 문장을 뽑고, 답이 근거로 든 글의 상태를 붙이고, 복사할 글을 만든다(순수 함수).
import { readableUrl } from './disclosure.js';
import { labelDate } from './format.js';

const SERVICES = [
  ['serpapi/naver-ai-overview', '네이버 AI 브리핑'], ['serpapi/naver-ai-mode', '네이버 AI 탭'], ['serpapi/google-ai-overview', '구글 AI 개요'],
  ['google/gemini', 'Gemini'], ['openai/', 'GPT'], ['anthropic/', 'Claude'], ['serpapi/google-ai-mode', '구글 AI 모드'], ['serpapi/bing-copilot', 'Copilot'],
];
const rankOf = (id) => { const i = SERVICES.findIndex(([p]) => String(id).startsWith(p)); return i < 0 ? SERVICES.length : i; };
export const serviceName = (id, fallback) => SERVICES[rankOf(id)]?.[1] || String(fallback || id || 'AI');

export const QUOTE_MIN = 40;
export const QUOTE_MAX = 140;
const ASK_BACK = /[?？]$|알려\s*주(?:세요|시면|시겠)|말씀해\s*주|궁금하(?:신|시)|원하시나요|어떠신가요/;
const PREVIEW = /(?:정리|소개|안내|추천|설명|비교)해\s*(?:드릴|드립|드리겠|보겠)|아래(?:에서|와\s*같|는|의|\s)|다음과\s*같/; // 내용 없이 다음을 예고하는 문장

/** 마크다운 기호와 표식을 걷어낸 줄들. 제목·표·구분선 줄은 버린다 */
export function plainLines(text) {
  const t = String(text || '')
    .replace(/```[\s\S]*?```/g, '\n')
    .replace(/\[강조 표시 (?:시작|끝)\]/g, '')
    .replace(/_RL\w*_[\w-]*/g, '')
    .replace(/\(\s*\[[^\]\n]*\]\((?:[^()\n]|\([^()\n]*\))*\)\s*\)/g, '') // 괄호로 감싼 출처 링크
    .replace(/!?\[((?:[^[\]\n]|\[[^[\]\n]*\])*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g, '$1')
    .replace(/【[^】\n]*】|\[\s*\d+(?:\s*,\s*\d+)*\s*\]|\(\s*\)/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\*+|__|~~|`/g, '');
  return t.split(/\n+/)
    .filter((l) => !/^\s*(?:#|\||[-=_]{3,}\s*$)/.test(l))
    .map((l) => l.replace(/^\s*(?:>\s*)?(?:[-•·+]\s+|\d{1,2}[.)]\s+)?/, '').replace(/\s+/g, ' ').replace(/ ([.,!?])/g, '$1').trim())
    .filter((l) => l && !/^[:：]/.test(l));
}

const GENERIC = /고려(?:하|해)|중요(?:합니다|해요)|달라지|달라(?:요|집)|확인하|비교(?:하|해)|도움을\s*(?:줍|주)|살펴보|고르는\s*(?:것|게)|선택하(?:는|시|여|세)/; // 고르는 법만 말하는 문장
const PICKS = /추천(?:해요|합니다|해\s*봅|하는|됩|되)|가장|무난|꼽|좋습니다|좋아요|적합|인기|가성비/;
const LABEL = /^(?:핵심 )?(?:특징|장점|단점|가격|참고|주의|요약|용도|추천)[^:：]{0,8}[:：]/; // 무엇의 특징인지 이 줄만으로는 알 수 없다
const norm = (x) => String(x || '').toLowerCase().replace(/\s+/g, '');

/** 답이 이름을 댄 상품이나 업체가 들어 있는 문장만 점수를 받는다. 이름이 없으면 주어가 빠진 문장일 수 있어 0 */
function quoteScore(q, names) {
  const t = norm(q);
  if (LABEL.test(q) || !names.some((n) => t.includes(n))) return 0;
  return 3 + (PICKS.test(q) ? 1 : 0) - (GENERIC.test(q) ? 2 : 0);
}

/** 인용할 문장 하나: 마침표로 끝난 40~140자 문장 가운데 상품을 권하는 것을 먼저, 같으면 앞의 것. 없으면 null */
export function quoteOf(text, entityNames = []) {
  const names = entityNames.map(norm).filter((n) => n.length > 1);
  let best = null;
  let top = -Infinity;
  for (const line of plainLines(text)) {
    for (const s of line.split(/(?<=(?<![0-9])[.!?？。])\s+/)) {
      const q = s.trim();
      if (q.length < QUOTE_MIN || q.length > QUOTE_MAX) continue;
      if (!/[.!。]$/.test(q) || ASK_BACK.test(q) || PREVIEW.test(q)) continue;
      const score = quoteScore(q, names);
      if (score > top) { best = q; top = score; }
    }
  }
  return best;
}

// 답이 스스로 「참고한 글에 제휴나 광고 글이 섞였다」고 알린 말(답 전문에서만 찾는다)
const TOLD = /파트너스|제휴\s*(?:링크|상품|글|마케팅|콘텐츠|\()|광고성|광고\s*(?:표시|성격|와|글)|협찬|원고료|쇼핑\s*커넥트|affiliate|sponsored/i;

const httpUrl = (u) => { try { const x = new URL(String(u)); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
export const keyOf = (url) => readableUrl(url) || url;

/** /questions/{slug}/results 한 건에서 저장해도 되는 것만: 답마다 인용할 문장과 든 글의 주소·제목(답 전문은 남기지 않는다) */
export function reduceAnswers(data) {
  const names = new Map((data?.models || []).map((m) => [m.model_id, m.name]));
  const answers = (data?.responses || []).filter((a) => a && a.status === 'ok').sort((a, b) => rankOf(a.model_id) - rankOf(b.model_id)).map((a) => {
    const seen = new Set();
    const cites = [];
    for (const c of a.citations || []) {
      const url = httpUrl(c?.url);
      if (!url || seen.has(keyOf(url))) continue;
      seen.add(keyOf(url));
      const domain = String(c.domain || new URL(url).hostname);
      cites.push({ url, title: String(c.title || '').replace(/\s+/g, ' ').trim().slice(0, 80) || domain, domain });
    }
    return { model: a.model_id, name: serviceName(a.model_id, names.get(a.model_id)), quote: quoteOf(a.response_text, (a.entities || []).filter((e) => e?.role === 'answer').map((e) => e.name)), told: TOLD.test(String(a.response_text || '')), cites };
  });
  return { week_start: data?.week_start || null, text: String(data?.question?.text || ''), category: data?.question?.categories?.[0] || '', answers };
}

/** 열어 볼 글 주소(겹치지 않게). 답마다 돌아가며 하나씩 골라 뒤쪽 답이 밀리지 않게 한다 */
export function readableTargets(answers) {
  const lists = answers.map((a) => a.cites.map((c) => readableUrl(c.url)).filter(Boolean));
  const out = new Set();
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) out.add(l[i]);
  return [...out];
}

/** lookup(열 주소): undefined 열지 못함 · null 문구 없음 · {kind, quote} 문구 찾음 */
export function sourceOf(cite, lookup) {
  const target = readableUrl(cite.url);
  if (!target) return { ...cite, state: 'skipped' };
  const d = lookup(target, cite.url);
  if (d === undefined) return { ...cite, state: 'unread' };
  return d ? { ...cite, state: 'noted', kind: d.kind, note: d.quote } : { ...cite, state: 'clear' };
}

export function noteFrom(slug, reduced, lookup) {
  return {
    slug,
    text: reduced.text,
    category: reduced.category,
    week: reduced.week_start,
    answers: reduced.answers.map((a) => ({ model: a.model, name: a.name, ...(a.quote ? { quote: a.quote } : {}), ...(a.told ? { told: true } : {}), sources: a.cites.map((c) => sourceOf(c, lookup)) })),
  };
}

export const byState = (a, state) => a.sources.filter((s) => s.state === state);
export const SUP = ['¹', '²', '³'];
export const questionUrl = (slug) => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}`;
export const notedLine = (s) => `이 답이 근거로 든 글 「${s.title}」에 적힌 말: "${s.note}"`;
export const clearLine = (n) => (n
  ? `이 답이 근거로 든 글 ${n}개를 열어 봤지만 수수료나 협찬을 밝힌 문구를 찾지 못했습니다. 문구를 적지 않은 글일 수도 있습니다.`
  : '이 답이 근거로 든 글 가운데 열어 본 것이 없어 수수료나 협찬 문구를 확인하지 못했습니다.');
/** 각주가 인용한 상품을 가리키는 것으로 읽히지 않게, 화면과 복사 글에 늘 함께 적는다 */
export const SCOPE_LINE = '각주는 인용한 문장이 아니라 답 전체가 근거로 든 글에 붙습니다. 인용한 상품이 협찬받았다는 뜻은 아닙니다.';
export const TOLD_LINE = '이 답은 참고한 글에 제휴나 광고 글이 섞여 있다고 스스로 알렸습니다.';
/** 확인하지 못한 글이 있을 때만 적는다 */
export const restLine = (a) => {
  const unread = byState(a, 'unread').length;
  const skipped = byState(a, 'skipped').length;
  return [unread ? `열지 못한 글 ${unread}개` : '', skipped ? `열지 않은 쇼핑몰·영상 ${skipped}개` : ''].filter(Boolean).join(', ');
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** 각주까지 복사: 같은 내용을 글(text/plain)과 서식(text/html)으로. 각주는 셋까지 */
export function copyOf(note, a) {
  const noted = byState(a, 'noted');
  const shown = noted.slice(0, 3);
  const marks = shown.map((_, i) => SUP[i]).join(' ');
  const who = `${a.name} · 측정 주 ${labelDate(note.week)}`;
  const tail = [noted.length ? (noted.length > 3 ? `그 밖에 같은 표시가 있는 글 ${noted.length - 3}개` : '') : clearLine(byState(a, 'clear').length), noted.length && a.told ? TOLD_LINE : '', noted.length ? SCOPE_LINE : ''].filter(Boolean).join(' ');
  const q = questionUrl(note.slug);
  const text = [`「${a.quote}」${marks ? ` ${marks}` : ''}`, who, '',
    ...shown.map((s, i) => `${SUP[i]} ${notedLine(s)} ${s.url}`), ...(tail ? [tail] : []), '', `질문: ${q}`, '출처: GenRank.com'].join('\n');
  const html = `<p>「${esc(a.quote)}」${marks ? `<sup>${shown.map((_, i) => i + 1).join(' ')}</sup>` : ''}<br>${esc(who)}</p>${shown.length ? `<ol>${shown.map((s) => `<li>${esc(notedLine(s))} <a href="${esc(s.url)}">글 보기</a></li>`).join('')}</ol>` : ''}${tail ? `<p>${esc(tail)}</p>` : ''}<p><a href="${esc(q)}">질문 원문</a> · 출처: GenRank.com</p>`;
  return { text, html };
}

const BLOG = /blog\.naver|tistory|brunch/;
/** 무작위 표본 노트의 집계: 질문, 읽은 답, 표시 글을 댄 답, AI 서비스별, 읽은 글 */
export function statsOf(notes) {
  const out = { questions: notes.length, answers: 0, noted: 0, told: 0, byService: {}, pages: 0, notedPages: 0, blogPages: 0, blogNoted: 0 };
  const pages = new Map();
  for (const n of notes) for (const a of n.answers) {
    const read = a.sources.filter((s) => s.state === 'noted' || s.state === 'clear');
    for (const s of read) pages.set(keyOf(s.url), s.state === 'noted');
    if (!read.length) continue;
    const hit = read.some((s) => s.state === 'noted') ? 1 : 0;
    const by = (out.byService[a.name] ??= { answers: 0, noted: 0, told: 0 });
    const told = hit && a.told ? 1 : 0;
    out.answers++; by.answers++; out.noted += hit; by.noted += hit; out.told += told; by.told += told;
  }
  for (const [url, hit] of pages) {
    out.pages++; out.notedPages += hit ? 1 : 0;
    if (BLOG.test(url)) { out.blogPages++; out.blogNoted += hit ? 1 : 0; }
  }
  return out;
}

const squash = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
/** 질문 찾기: 두 글자부터, 띄어 쓴 낱말이 모두 든 것. 노트가 있는 질문을 앞에, 최대 12개 */
export function matchQuestions(list, q, noted, max = 12) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (squash(q).length < 2) return [];
  const hit = list.filter(([, text]) => { const t = squash(text); return words.every((w) => t.includes(w)); });
  return [...hit.filter(([s]) => noted.has(s)), ...hit.filter(([s]) => !noted.has(s))].slice(0, max).map(([slug, text]) => ({ slug, text, noted: noted.has(slug) }));
}
