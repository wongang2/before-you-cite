// 살아 있는 문장: 보낸 글에 그림 한 장(<img>)으로 붙인다. 독자가 글을 열 때마다 서버가 최신 에디션으로 다시 그린다.
// 쓴 날의 1위가 바뀌었으면 옛 이름에 빨간 줄을 긋고 지금 이름을 적는다. 순수 함수만 둔다.
import { sentenceStatus } from './timeline.js';
import { shortDate, labelDate, topic, toward } from './format.js';
import { SOURCE_LINE } from './judge.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SERIF = "'Nanum Myeongjo','AppleMyungjo','Noto Serif KR',Batang,serif";
const SANS = "-apple-system,'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif";
const W = 420;
const SIZE = 24;

/** 글자 폭 어림(전각 1, 그 밖 0.6). 그림 안 글꼴은 독자 기기 것이라 넉넉히 잡는다 */
const wide = (s) => [...s].reduce((a, c) => a + (/[ᄀ-ᇿ⺀-鿿가-힣＀-￯「」]/.test(c) ? 1 : 0.6), 0);

/** 낱말 묶음([글, 꼴])을 줄로 나눈다. 한 묶음이 한 줄보다 길면 빈칸에서 나눈다 */
export function wrap(parts, max) {
  const lines = [[]];
  let used = 0;
  for (const [text, cls] of parts) {
    for (const word of text.split(/(?<= )/)) {
      const w = wide(word);
      if (used && used + w > max) { lines.push([]); used = 0; }
      const line = lines[lines.length - 1];
      const last = line[line.length - 1];
      if (last && last[1] === cls) last[0] += word; else line.push([word, cls]);
      used += w;
    }
  }
  for (const l of lines) l[l.length - 1][0] = l[l.length - 1][0].trimEnd();
  return lines;
}

/** 붙인 문장이 지금 어떤 꼴인가. asOf 를 주면 그 에디션까지만 보고 그린다(첫 화면 견본) */
export function liveState(tl, entityId, cited, asOf) {
  const n = asOf ? tl.weeks.findIndex((w) => w.week_start === asOf) + 1 : tl.weeks.length;
  if (n < 1) return null;
  const cut = n === tl.weeks.length ? tl : { ...tl, week_start: tl.weeks[n - 1].week_start, weeks: tl.weeks.slice(0, n), holders: tl.holders.slice(0, n) };
  const e = tl.holders.find((h) => h && h.id === entityId);
  if (!e) return null;
  const st = sentenceStatus(cut, entityId, cited);
  if (st.state === 'never') return null;
  const now = cut.holders[n - 1];
  return { state: st.state, ok: !!now && now.id === entityId, name: e.name, now: now ? now.name : null, cat: tl.category.name, citedWeek: st.citedWeek, week: cut.week_start };
}

/** 그림에 적을 문장: [글, 꼴] 묶음. 꼴은 '' 먹, 'old' 줄 그은 옛 이름, 'new' 지금 이름 */
export const liveParts = (s) => (s.ok || !s.now
  ? [[`「${s.cat} 1위 `, ''], [s.name, ''], ['」', '']]
  : [[`「${s.cat} 1위 `, ''], [s.name, 'old'], [' ', ''], [s.now, 'new'], ['」', '']]);

/** 문장 아래 작은 글씨. GenRank.com 1위 표시 사용 규칙에 맞춰 에디션 날짜를 연도까지 적는다 */
export const liveNotes = (s) => [
  !s.now ? '이 에디션은 기록이 없습니다' : s.ok ? null : `${shortDate(s.citedWeek)} 에디션에는 ${s.state === 'not_then' ? '1위가 아니었습니다' : '1위였습니다'}`,
  `${SOURCE_LINE} ${labelDate(s.week)} 에디션`,
].filter(Boolean);

export function liveSvg(s) {
  const lines = wrap(liveParts(s), (W - 40) / SIZE);
  const notes = liveNotes(s);
  const LH = 37;
  const H = 20 + lines.length * LH + notes.length * 21 + 14;
  const alt = `${s.cat} 1위 ${s.ok || !s.now ? s.name : `${s.name}에서 ${toward(s.now)} 바뀜`}. ${notes.join('. ')}`;
  const text = lines.map((l, i) => `<text x="20" y="${44 + i * LH}" class="q">${l.map(([t, c]) => (c === 'old' ? `<tspan class="cut"><tspan class="old">${esc(t)}</tspan></tspan>` : `<tspan${c ? ` class="${c}"` : ''}>${esc(t)}</tspan>`)).join('')}</text>`).join('');
  const small = notes.map((t, i) => `<text x="20" y="${H - 15 - (notes.length - 1 - i) * 21}" class="b">${esc(t)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(alt)}"><title>${esc(alt)}</title><style>.q{font:800 ${SIZE}px ${SERIF};fill:#17130f;white-space:pre}.cut{fill:#cf2417;text-decoration:line-through}.old{fill:#6f675d}.new{fill:#cf2417}.b{font:14px ${SANS};fill:#6a635a}</style><rect width="${W}" height="${H}" fill="#fbfaf7"/><path d="M20 .5H${W - 20}M20 ${H - 0.5}H${W - 20}" stroke="#17130f"/>${text}${small}</svg>`;
}

/** 글에 붙일 HTML 한 줄. 그림이 안 보이는 곳에서는 날짜가 든 문장(alt)이 읽힌다 */
export function embedHtml(origin, tl, e, week) {
  const q = `${encodeURIComponent(tl.category.key)}/${encodeURIComponent(e.id)}`;
  const alt = `${topic(e.name)} ${tl.category.name} GenRank.com 1위(${labelDate(week)} 에디션). ${SOURCE_LINE}`;
  return `<a href="${origin}/s/${q}?d=${week}"><img src="${origin}/live/${q}.png?d=${week}" alt="${esc(alt)}" width="420" style="max-width:100%;height:auto"></a>`;
}
