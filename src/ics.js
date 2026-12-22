// 달력 구독(.ics). 일요일마다 새 에디션 일정이 있고, 나온 에디션에는 바뀐 1위와 넣어 둔 문장의 상태가 적힌다.
import { allTimelines, timelineFrom } from './ledger.js';
import { changesOf, sentenceStatus } from './timeline.js';
import { ORIGIN, sentencePath } from './pages.js';
import { addDays, shortDate } from './format.js';

const text = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** 한 줄은 75바이트까지(RFC 5545). 한글이 깨지지 않게 글자 단위로 접는다 */
export function fold(line) {
  const enc = new TextEncoder();
  const out = [];
  let cur = '';
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; size = 0; }
    cur += ch;
    size += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

/** 「분야/이름id/에디션」 묶음을 읽는다. 열 개까지, 장부에 있는 것만 */
export function parseSaved(params, doc) {
  const out = [];
  for (const raw of params.slice(0, 10)) {
    const [key, id, d] = String(raw).split('/');
    const tl = timelineFrom(doc, key);
    const e = tl && tl.holders.find((h) => h && h.id === id);
    if (e) out.push({ tl, e, st: sentenceStatus(tl, id, /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : undefined), d });
  }
  return out;
}

export function calendar(doc, saved = [], now = new Date()) {
  const week = doc.weeks[doc.weeks.length - 1].week_start;
  const stamp = `${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const fresh = allTimelines(doc).map((tl) => ({ n: tl.category.name, c: changesOf(tl).find((x) => x.week === week) })).filter((x) => x.c);
  const bad = saved.filter((s) => s.st.state === 'expired');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//before-you-cite//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:인용 전에', 'X-WR-TIMEZONE:Asia/Seoul', 'REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT12H'];
  const ev = (d, summary, desc, url) => lines.push(
    'BEGIN:VEVENT', `UID:edition-${d}@before-you-cite`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${d.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(d, 1).replace(/-/g, '')}`,
    `SUMMARY:${text(summary)}`, `DESCRIPTION:${text(desc)}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER;RELATED=START:P0DT18H0M0S', `DESCRIPTION:${text(summary)}`, 'END:VALARM', 'END:VEVENT');
  const mine = saved.map((s) => `${s.st.state === 'expired' ? '고칠 문장' : '맞는 문장'}: ${s.tl.category.name} 1위 ${s.e.name}${s.st.state === 'expired' && s.st.replacedBy ? ` → ${s.st.replacedBy.name}` : ''} ${ORIGIN}${sentencePath(s.tl.category.key, s.e.id, s.d)}`);
  ev(week,
    saved.length ? (bad.length ? `고칠 1위 문장 ${bad.length}개: ${bad.map((s) => s.tl.category.name).join(', ')}` : `넣어 둔 문장 ${saved.length}개 모두 맞음`) : `1위가 바뀐 분야 ${fresh.length}곳`,
    [...mine, `${shortDate(week)} 에디션에 1위가 바뀐 분야 ${fresh.length}곳`, ...fresh.map((x) => `${x.n}: ${x.c.from.name} → ${x.c.to.name}`), '출처: GenRank.com'].join('\n'), `${ORIGIN}/rank`);
  for (let i = 1; i <= 8; i++) {
    const d = addDays(week, 7 * i);
    ev(d, 'GenRank 새 에디션, 인용한 1위 문장 다시 보기', `에디션이 나오면 이 일정에 바뀐 1위가 적힙니다.\n${ORIGIN}/rank`, `${ORIGIN}/rank`);
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
