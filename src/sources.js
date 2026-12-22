// 결과 카드의 「출처 줄」: 분야·에디션 기준 인용 출처 요약 + 선두 질문 한 건의 답 발췌.
// GenRank 값은 줄여서만 보관한다(도메인 5줄, 발췌 300자 안팎, 인용 3개). 지수 전체나 답변 전문을 저장·재게시하지 않는다.

import { BusyError, ApiError } from './genrank.js';
import { labelDate } from './format.js';

const MIN_EXCERPT = 200; // 이보다 짧은 답은 되묻기일 가능성이 커서 뺀다
const EXCERPT_CHARS = 300;
const TOP_DOMAINS = 5;

const isGenrank = (d) => /(^|\.)genrank\.com$/i.test(String(d || ''));
const safeUrl = (u) => {
  try {
    const x = new URL(String(u));
    return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : null;
  } catch {
    return null;
  }
};

/** /categories/{key}/citations 응답 -> 줄인 값. 답변이 비어 있는 에디션(10/18 이전)은 answers 0 */
export function reduceCitations(data) {
  const rows = Array.isArray(data?.answers) ? data.answers : [];
  const answers = rows.reduce((a, r) => a + (Number(r.answers) || 0), 0);
  const cited = rows.reduce((a, r) => a + (Number(r.cited_answers) || 0), 0);
  const domains = (Array.isArray(data?.domains) ? data.domains : [])
    .filter((d) => d && d.domain && !isGenrank(d.domain))
    .slice(0, TOP_DOMAINS)
    .map((d) => ({ domain: String(d.domain), responses: Number(d.responses) || 0 }));
  return { week_start: data?.week_start || null, answers, cited, domains };
}

/** /categories/{key}/questions 응답 -> 선두 질문 하나(전국·사용 중) */
export function reduceQuestions(data) {
  const q = (Array.isArray(data?.questions) ? data.questions : []).find((x) => x && x.slug && x.status === 'active' && !x.region_id);
  return { first: q ? { slug: String(q.slug), text: String(q.text || '') } : null };
}

function cleanText(t) {
  return String(t || '').replace(/[*#`>]+/g, '').replace(/\s+/g, ' ').trim();
}

/** 앞 300자 안팎에서 문장 끝으로 자른다(「5.」 같은 번호 매기기 점에서는 자르지 않는다) */
export function excerptOf(text, max = EXCERPT_CHARS) {
  const t = cleanText(text);
  if (t.length <= max + 30) return t;
  const head = t.slice(0, max + 30);
  let cut = -1;
  for (const m of head.matchAll(/(?<![0-9])[.!?](?=\s)/g)) cut = m.index;
  if (cut >= max * 0.6) return head.slice(0, cut + 1).trim();
  return `${t.slice(0, max).trim()}…`;
}

/** /questions/{slug}/results 응답 -> 서비스 한 곳의 발췌와 인용 3개. 후보가 없으면 excerpt null */
export function reduceResults(data) {
  const names = new Map((Array.isArray(data?.models) ? data.models : []).map((m) => [m.model_id, m.name]));
  const pick = (Array.isArray(data?.responses) ? data.responses : []).find((r) => {
    if (!r || r.status !== 'ok') return false;
    const t = cleanText(r.response_text);
    return t.length >= MIN_EXCERPT && Array.isArray(r.citations) && r.citations.length > 0;
  });
  if (!pick) return { week_start: data?.week_start || null, question: data?.question?.text || '', excerpt: null };
  const cites = [];
  for (const c of pick.citations) {
    const url = safeUrl(c?.url);
    if (!url || isGenrank(c.domain)) continue;
    const domain = String(c.domain || new URL(url).hostname);
    const title = cleanText(c.title);
    cites.push({ title: title && title !== domain ? title.slice(0, 80) : '', domain, url });
    if (cites.length >= 3) break;
  }
  if (cites.length === 0) return { week_start: data?.week_start || null, question: data?.question?.text || '', excerpt: null };
  return {
    week_start: data?.week_start || null,
    question: String(data?.question?.text || ''),
    excerpt: { service: names.get(pick.model_id) || '', text: excerptOf(pick.response_text), citations: cites },
  };
}

/**
 * 출처 줄 만들기. 호출이 막히거나 값이 비면 null(결과 카드는 출처 줄만 빼고 그대로 나간다).
 * @returns {Promise<null|{edition:{week_start:string,label:string}, answers:number, cited:number, domains:{domain:string,responses:number}[], example:null|{question:string, service:string, excerpt:string, citations:{title:string,domain:string,url:string}[]}}>}
 */
export async function loadSources(get, categoryKey) {
  const k = encodeURIComponent(categoryKey);
  let cit;
  try {
    cit = (await get(`/categories/${k}/citations`, { limit: 10, urls: 0 }, 'sources', { reduce: reduceCitations })).data;
  } catch (e) {
    if (e instanceof BusyError || e instanceof ApiError) return null;
    throw e;
  }
  if (!cit.week_start || cit.answers <= 0) return null; // 10/18 이전 에디션 등 답변이 없으면 숨긴다
  const out = {
    edition: { week_start: cit.week_start, label: labelDate(cit.week_start) },
    answers: cit.answers,
    cited: cit.cited,
    domains: cit.domains,
    example: null,
  };
  try {
    const qs = (await get(`/categories/${k}/questions`, { limit: 5 }, 'sources', { reduce: reduceQuestions })).data;
    if (qs.first) {
      const res = (await get(`/questions/${encodeURIComponent(qs.first.slug)}/results`, {}, 'sources', { reduce: reduceResults })).data;
      // 다른 에디션의 답을 섞어 보이지 않는다
      if (res.excerpt && res.week_start === cit.week_start) {
        out.example = { slug: qs.first.slug, question: res.question || qs.first.text, service: res.excerpt.service, excerpt: res.excerpt.text, citations: res.excerpt.citations };
      }
    }
  } catch (e) {
    if (!(e instanceof BusyError || e instanceof ApiError)) throw e;
  }
  return out;
}
