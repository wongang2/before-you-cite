// 판정표(설계/판정표.md)를 그대로 옮긴 순수 함수. 네트워크·저장소를 쓰지 않는다.
// 정본: GenRank.com 「1위 표시 사용 규칙」(/mark), 이용약관 3조, 방법론.

import { labelDate, shortDate, topic, pct, addDays } from './format.js';
import { recordOf, runsOf, changesOf, methodChangesOf } from './timeline.js';

export const SOURCE_LINE = '출처: GenRank.com';
const CATEGORY_URL = 'https://www.genrank.com/ko-kr/c/';

export function categoryUrl(key) {
  return `${CATEGORY_URL}${encodeURIComponent(key)}`;
}

export const entityUrl = (slug) => `https://www.genrank.com/ko-kr/e/${encodeURIComponent(slug)}`;
export const questionUrl = (slug) => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}`;

function majorOf(v) {
  const n = parseInt(String(v ?? '').split('.')[0], 10);
  return Number.isFinite(n) ? n : null;
}

/** history weeks[] 에서 한 에디션의 방법론 버전 */
export function versionAt(weeks, weekStart) {
  const w = (weeks || []).find((x) => x.week_start === weekStart);
  return w ? w.methodology_version : null;
}

/** 두 에디션 사이 방법론 변경 설명. 변경 없으면 null, 알 수 없으면 {unknown:true} */
export function methodologyChange(weeks, prevWeek, curWeek, curVersionFallback) {
  const v1 = versionAt(weeks, prevWeek);
  const v2 = versionAt(weeks, curWeek) ?? curVersionFallback ?? null;
  if (!v1 || !v2) return { unknown: true, from: v1, to: v2 };
  if (v1 === v2) return null;
  const major = majorOf(v1) !== majorOf(v2);
  return { from: v1, to: v2, major };
}

function methodologyNote(ch) {
  if (!ch) return null;
  if (ch.unknown) return '지난 에디션의 계산 방법 버전을 확인하지 못했습니다. 계산 방법이 바뀌었을 수 있으니 비교는 조심해서 쓰세요.';
  if (ch.major) {
    return `두 에디션 사이에 계산 방법의 큰 버전이 바뀌었습니다(${ch.from}→${ch.to}). GenRank 방법론은 큰 버전이 다른 순위를 서로 비교할 수 없다고 안내합니다.`;
  }
  return `두 에디션 사이에 계산 방법이 바뀌었습니다(${ch.from}→${ch.to}). 순위 변동에 계산 방법 변경이 섞여 있습니다.`;
}

/** 다음 방법론 예고(예: 7.3, 12월 27일부터) 안내 문장. 값은 API /methodology 에서 읽는다. */
export function nextMethodologyNotice(methodology, editionWeek) {
  const next = methodology?.next;
  if (!next?.version || !next?.effective_from) return null;
  const when = labelDate(next.effective_from);
  if (editionWeek && editionWeek >= next.effective_from) return null;
  return `방법론 ${next.version} 이 ${when} 에디션부터 적용됩니다. 그 에디션부터는 지금까지의 순위와 계산 방법이 다릅니다(카테고리 순위가 질문 최대 8개 합산 등, GenRank 방법론 문서 기준).`;
}

function maxOthers(rows, entityId) {
  let best = null;
  for (const r of rows || []) {
    if (r.id === entityId) continue;
    const m = r.total?.mentions ?? 0;
    if (!best || m > best.mentions) best = { name: r.name, mentions: m, rank: r.rank };
  }
  return best;
}

function windowLabel(win) {
  if (!win?.from_week || !win?.to_week) return '최근 4주';
  return `최근 4주(${shortDate(win.from_week)} 주~${shortDate(win.to_week)} 주)`;
}

function scoredCells(matrix, row) {
  const scored = (matrix?.surfaces || []).filter((s) => s.role === 'scored');
  const byId = new Map((row?.cells || []).map((c) => [c.model_id, c]));
  return scored.map((s) => ({ name: s.name, model_id: s.model_id, cell: byId.get(s.model_id) || { trials: 0, mentions: 0 } }));
}

function base(expr, phrase) {
  return { expr, phrase, verdict: 'na', headline: '', numbers: [], fixed: '', notes: [] };
}

/**
 * @param {{expr:string, phrase:string, rank?:number}} claim
 * @param {object} f facts
 *   f.entity {id,name}, f.category {key,name_ko}
 *   f.ranking {week_start, previous_week, methodology_version, rank, previous_rank}  (rank 없으면 null)
 *   f.latest {week_start, rank}  (지난 에디션을 말하는 문장일 때만)
 *   f.matrix {window, surfaces, rows}   f.history {weeks}
 *   f.methodology {current,next}
 *   f.sentence {hasCategory, hasEdition}
 */
export function judge(claim, f) {
  const fn = { rank: judgeRank, most: judgeMost, all: judgeAll, rose: judgeRose, popular: judgePopular, streak: judgeStreak }[claim.expr];
  const r = fn ? fn(claim, f) : base(claim.expr, claim.phrase);
  r.link = f.category?.key ? categoryUrl(f.category.key) : null;
  r.category = f.category?.name_ko || '';
  r.edition = f.ranking?.week_start || (claim.expr === 'streak' && f.timeline?.week_start) || f.matrix?.window?.to_week || null;
  r.copy = buildCopy(r, f);
  return r;
}

export function buildCopy(r, f) {
  if (!r.fixed) return '';
  const lines = [r.fixed];
  if (r.edition) lines.push(`에디션: ${labelDate(r.edition)}`);
  if (f.category?.name_ko) lines.push(`카테고리: ${f.category.name_ko} ${categoryUrl(f.category.key)}`);
  lines.push(SOURCE_LINE);
  return lines.join('\n');
}

function dateOf(f) {
  return labelDate(f.ranking?.week_start);
}

function judgeRank(claim, f) {
  const r = base('rank', claim.phrase);
  const rk = f.ranking?.rank;
  const name = f.entity.name;
  const cat = f.category.name_ko;
  const k = claim.rank ?? 1;
  if (!Number.isFinite(rk)) {
    r.verdict = 'na';
    r.headline = `${cat} 순위표 위쪽에서 ${name} 을(를) 찾지 못했습니다`;
    r.notes.push('조회한 상위 순위 안에 없어서 순위 문장을 만들지 않았습니다.');
    return r;
  }
  r.numbers.push(`${cat} ${rk}위 (${dateOf(f)} 에디션)`);
  const past = f.latest && f.latest.week_start && f.latest.week_start !== f.ranking.week_start;
  const stated = past ? `${topic(name)} ${cat} GenRank.com ${rk}위였습니다(${dateOf(f)} 에디션 기준)` : `${topic(name)} ${cat} GenRank.com ${rk}위(${dateOf(f)} 에디션)`;
  if (past) {
    r.notes.push(`지난 에디션의 순위입니다. 지금도 ${k}위인 것처럼 쓰지 않습니다. 최신 에디션(${labelDate(f.latest.week_start)})에서는 ${Number.isFinite(f.latest.rank) ? f.latest.rank + '위' : '순위를 확인하지 못했습니다'}.`);
    r.numbers.push(`최신 에디션(${labelDate(f.latest.week_start)}): ${Number.isFinite(f.latest.rank) ? f.latest.rank + '위' : '확인 안 됨'}`);
  }
  r.fixed = stated;
  if (rk !== k) {
    r.verdict = 'wrong';
    r.headline = f.sentence?.none
      ? `${k}위가 아닙니다. ${dateOf(f)} 에디션 실측은 ${rk}위입니다`
      : `문장은 ${k}위인데 ${dateOf(f)} 에디션 실측은 ${rk}위입니다`;
  } else if (f.sentence?.none) {
    r.verdict = 'ok';
    r.headline = `${k}위가 맞습니다. 아래 문장으로 쓰면 카테고리와 에디션이 함께 들어갑니다`;
  } else if (!f.sentence?.hasCategory || !f.sentence?.hasEdition) {
    r.verdict = 'fix';
    const miss = [!f.sentence?.hasCategory && '카테고리', !f.sentence?.hasEdition && '에디션 날짜'].filter(Boolean).join('와 ');
    r.headline = `${k}위는 맞지만 ${miss}가 빠졌습니다(GenRank.com 표기 규칙)`;
  } else {
    r.verdict = 'ok';
    r.headline = `${k}위 표기가 규칙에 맞습니다`;
  }
  r.notes.push('GenRank.com 이 추천·인증·보증·선정했다는 뜻으로 쓰지 않습니다. 그 에디션에 측정된 순위라는 사실만 적습니다.');
  return r;
}

function judgeMost(claim, f) {
  const r = base('most', claim.phrase);
  const row = (f.matrix?.rows || []).find((x) => x.id === f.entity.id);
  const name = f.entity.name;
  const cat = f.category.name_ko;
  if (!row) {
    r.headline = `${cat} 언급 횟수표에서 ${name} 을(를) 찾지 못했습니다`;
    return r;
  }
  const { trials, mentions } = row.total;
  const win = windowLabel(f.matrix.window);
  const other = maxOthers(f.matrix.rows, f.entity.id);
  r.numbers.push(`${win} AI 답변 ${trials}건 중 ${mentions}건에서 언급`);
  r.notes.push('「1위」(지수 순위)와 「가장 많이 추천」(언급 횟수)은 다른 주장입니다. 지수는 AI 서비스마다 다른 가중치로 합친 점수입니다.');
  if (!other || mentions >= other.mentions) {
    const tie = other && mentions === other.mentions;
    r.verdict = 'fix';
    r.headline = tie
      ? `언급 횟수가 ${other.name} 과(와) 같아 「가장 많이」라고만 쓰면 틀립니다. 숫자를 붙이세요`
      : '언급 횟수는 이 카테고리 최다입니다. 숫자를 붙여야 맞는 말이 됩니다';
    r.fixed = `${topic(name)} ${win} AI 답변 ${trials}건 중 ${mentions}건에서 언급되어 ${tie ? '최다(공동)' : '이 카테고리 최다'}입니다`;
    if (other) r.numbers.push(`다음: ${other.name} ${other.mentions}건`);
    r.notes.push('언급 횟수는 조회한 상위 50개 이름끼리 비교했습니다.');
  } else {
    r.verdict = 'wrong';
    r.headline = `언급 횟수 최다가 아닙니다. ${other.name} 이(가) ${other.mentions}건으로 더 많습니다`;
    r.numbers.push(`${other.name}: ${other.mentions}건 (${other.rank ?? '-'}위)`);
    const rk = f.ranking?.rank ?? row.rank;
    r.fixed = Number.isFinite(rk)
      ? `${topic(name)} ${cat} GenRank.com ${rk}위(${dateOf(f) || labelDate(f.matrix.window?.to_week)} 에디션, 언급 횟수는 ${other.name} 이(가) 더 많음)`
      : `${topic(name)} ${win} AI 답변 ${trials}건 중 ${mentions}건에서 언급(언급 횟수는 ${other.name} 이(가) 더 많음)`;
  }
  return r;
}

function judgeAll(claim, f) {
  const r = base('all', claim.phrase);
  const row = (f.matrix?.rows || []).find((x) => x.id === f.entity.id);
  const name = f.entity.name;
  const cat = f.category.name_ko;
  if (!row) {
    r.headline = `${cat} 언급 횟수표에서 ${name} 을(를) 찾지 못했습니다`;
    return r;
  }
  const cells = scoredCells(f.matrix, row);
  const n = cells.length;
  const k = cells.filter((c) => c.cell.mentions > 0).length;
  const { trials, mentions } = row.total;
  const win = windowLabel(f.matrix.window);
  for (const c of cells) {
    r.numbers.push(`${c.name}: ${c.cell.trials}건 중 ${c.cell.mentions}건 (${pct(c.cell.mentions, c.cell.trials)}%)`);
  }
  r.notes.push(`${win} 기준입니다. 측정한 AI 서비스는 점수에 들어가는 ${n}곳입니다. 비율은 이 서비스가 건수로 계산한 값입니다.`);
  if (n === 0) {
    r.headline = '측정한 AI 서비스 목록을 읽지 못했습니다';
    return r;
  }
  if (k === n) {
    r.verdict = 'fix';
    r.headline = `AI 서비스 ${n}곳 모두에서 언급되긴 했지만, 답변 ${trials}건 중 ${mentions}건(약 ${pct(mentions, trials)}%)입니다. 「모든 AI 가 꼽았다」는 고쳐야 합니다`;
    r.fixed = `${topic(name)} ${win} 동안 측정한 AI 서비스 ${n}곳 모두에서 한 번 이상 언급됐습니다(답변 ${trials}건 중 ${mentions}건)`;
  } else if (k === 0) {
    r.verdict = 'wrong';
    r.headline = `${n}곳 어디에서도 언급되지 않았습니다`;
    r.fixed = `${topic(name)} ${win} 동안 측정한 AI 서비스 ${n}곳의 답변 ${trials}건에서 언급되지 않았습니다`;
  } else {
    r.verdict = 'wrong';
    r.headline = `${n}곳 중 ${k}곳에서만 언급됐습니다(답변 ${trials}건 중 ${mentions}건)`;
    r.fixed = `${topic(name)} ${win} 동안 측정한 AI 서비스 ${n}곳 중 ${k}곳에서 언급됐습니다(답변 ${trials}건 중 ${mentions}건)`;
  }
  return r;
}

function judgeRose(claim, f) {
  const r = base('rose', claim.phrase);
  const rk = f.ranking?.rank;
  const prev = f.ranking?.previous_rank;
  const name = f.entity.name;
  const cat = f.category.name_ko;
  const cur = labelDate(f.ranking?.week_start);
  if (!Number.isFinite(rk)) {
    r.headline = `${cat} 순위표 위쪽에서 ${name} 을(를) 찾지 못했습니다`;
    return r;
  }
  if (!Number.isFinite(prev)) {
    r.verdict = 'fix';
    r.headline = '지난 에디션과 비교할 수 없는 항목이라 「올랐다」를 쓸 수 없습니다';
    r.numbers.push(`이번 에디션 ${rk}위, 지난 에디션 순위 없음(새로 들어왔거나 비교 불가)`);
    r.fixed = `${topic(name)} ${cat} GenRank.com ${rk}위(${cur} 에디션)`;
    r.notes.push('GenRank 는 지난 에디션 순위가 없으면 비교하지 않습니다. 변동 문장은 쓰지 않고 현재 순위만 적습니다.');
    return r;
  }
  const prevDate = labelDate(f.ranking.previous_week);
  r.numbers.push(`지난 에디션(${prevDate}) ${prev}위 → 이번 에디션(${cur}) ${rk}위`);
  const ch = methodologyChange(f.history?.weeks, f.ranking.previous_week, f.ranking.week_start, f.ranking.methodology_version);
  const chNote = methodologyNote(ch);
  const chTail = ch && !ch.unknown ? `(그 사이 계산 방법 ${ch.from}→${ch.to} 변경)` : '';
  if (prev > rk) {
    r.fixed = `${topic(name)} 지난 에디션 ${cat} ${prev}위에서 이번 에디션 ${rk}위로 올랐습니다${chTail}`;
    if (ch) {
      r.verdict = 'fix';
      r.headline = `${prev}위에서 ${rk}위로 오른 것은 맞지만, 그 사이 계산 방법이 바뀌었습니다`;
    } else {
      r.verdict = 'ok';
      r.headline = `맞습니다. ${prev}위에서 ${rk}위로 올랐습니다. 에디션 날짜를 함께 적으세요`;
    }
  } else if (prev === rk) {
    r.verdict = 'wrong';
    r.headline = `순위 변동이 없습니다(두 에디션 모두 ${rk}위)`;
    r.fixed = `${topic(name)} ${cat} GenRank.com ${rk}위로 지난 에디션과 같은 순위입니다(${cur} 에디션)${chTail}`;
  } else {
    r.verdict = 'wrong';
    r.headline = `오히려 내려갔습니다(${prev}위 → ${rk}위)`;
    r.fixed = `${topic(name)} 지난 에디션 ${cat} ${prev}위에서 이번 에디션 ${rk}위로 내려갔습니다${chTail}`;
  }
  if (chNote) r.notes.push(chNote);
  return r;
}

/** 「내내」「8주 연속」: 에디션마다의 1위를 한 줄로 세워 본다. 처음과 끝만 같은 문장을 잡는다 */
function judgeStreak(claim, f) {
  const r = base('streak', claim.phrase);
  const tl = f.timeline;
  const name = f.entity.name;
  const cat = f.category.name_ko;
  if (!tl || tl.weeks.length < 2) {
    r.headline = `${cat} 의 지난 에디션 기록을 읽지 못했습니다`;
    return r;
  }
  const rec = recordOf(tl, f.entity.id);
  const n = tl.weeks.length;
  const need = claim.weeks ? Math.min(claim.weeks, n) : n;
  const from = labelDate(tl.weeks[0].week_start);
  const cur = labelDate(tl.week_start);
  r.numbers.push(`${from}부터 ${cur}까지 에디션 ${n}번 중 ${rec.count}번 1위`);
  if (!rec.count) {
    r.verdict = 'wrong';
    r.headline = `이 기간에 ${cat} 1위였던 적이 없습니다`;
    return r;
  }
  const seq = runsOf(tl).map((x) => (x.holder ? x.holder.name : '기록 없음'));
  if (seq.length > 1) r.numbers.push(`1위 순서: ${seq.join(' → ')}`);
  const nowText = rec.streak >= 2
    ? `${topic(name)} ${labelDate(rec.since)} 에디션부터 ${cur} 에디션까지 ${rec.streak}회 연속 ${cat} GenRank.com 1위입니다`
    : rec.now ? `${topic(name)} ${cat} GenRank.com 1위(${cur} 에디션)` : `${topic(name)} ${labelDate(rec.lastHit)} 에디션에서 ${cat} GenRank.com 1위였습니다`;
  r.fixed = nowText;
  if (claim.weeks && claim.weeks > n) {
    r.verdict = 'na';
    r.headline = `계산 방법 버전이 기록된 에디션이 ${n}번뿐이라 ${claim.weeks}번 연속은 확인할 수 없습니다. 확인되는 것은 ${rec.streak}회 연속입니다`;
  } else if (rec.streak >= need) {
    r.verdict = 'ok';
    r.headline = `맞습니다. ${rec.streak}회 연속 1위입니다. 언제부터 언제까지인지 함께 적으세요`;
  } else if (rec.first && rec.now) {
    r.verdict = 'wrong';
    r.headline = `처음과 끝은 1위지만 그사이 1위가 ${changesOf(tl).length}번 바뀌었습니다. 이어진 것은 최근 ${rec.streak}회입니다`;
  } else if (rec.now) {
    r.verdict = 'wrong';
    r.headline = `지금은 1위지만 이어진 것은 최근 ${rec.streak}회입니다`;
  } else {
    r.verdict = 'wrong';
    r.headline = `지금은 1위가 아닙니다. 마지막으로 1위였던 것은 ${labelDate(rec.lastHit)} 에디션입니다`;
  }
  const mc = methodChangesOf(tl);
  if (mc) r.notes.push(`이 기간에 GenRank 의 계산 방법이 ${mc}번 바뀌었습니다. 1위가 바뀐 이유가 AI 답변인지 계산 방법인지는 이 기록만으로 구분할 수 없습니다.`);
  return r;
}

function judgePopular(claim, f) {
  const r = base('popular', claim.phrase);
  const name = f.entity.name;
  const cat = f.category.name_ko;
  r.verdict = 'fix';
  r.headline = `「${claim.phrase}」을 받쳐 주는 숫자가 없습니다. GenRank 는 판매·품질·선호가 아니라 AI 답변 속 언급을 잽니다`;
  const row = (f.matrix?.rows || []).find((x) => x.id === f.entity.id);
  const other = row ? maxOthers(f.matrix.rows, f.entity.id) : null;
  const rk = f.ranking?.rank;
  if (row && (!other || row.total.mentions >= other.mentions)) {
    const win = windowLabel(f.matrix.window);
    r.numbers.push(`${win} AI 답변 ${row.total.trials}건 중 ${row.total.mentions}건에서 언급(이 카테고리 최다)`);
    r.fixed = `${topic(name)} ${win} AI 답변 ${row.total.trials}건 중 ${row.total.mentions}건에서 언급되어 AI 답변에서 가장 자주 언급된 ${cat} 브랜드입니다. 판매·품질 순위가 아닙니다`;
  } else if (Number.isFinite(rk)) {
    r.numbers.push(`${cat} ${rk}위 (${dateOf(f)} 에디션)`);
    r.fixed = `${topic(name)} ${cat} GenRank.com ${rk}위(${dateOf(f)} 에디션)입니다. AI 답변 속 언급을 기준으로 한 순위이며 판매·품질 순위가 아닙니다`;
    if (row && other) r.numbers.push(`언급 횟수는 ${other.name} 이(가) ${other.mentions}건으로 더 많음`);
  } else {
    r.headline = `${cat} 순위표에서 ${name} 을(를) 찾지 못했습니다`;
    r.verdict = 'na';
  }
  r.notes.push('「판매 1위」「소비자가 선호」「가장 좋은」은 GenRank 에 뒷받침하는 필드가 없어 쓰지 않습니다.');
  return r;
}

export { addDays };
