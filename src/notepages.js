// 각주 화면: 첫 화면(/)과 질문 쪽(/q/). 서버가 완성해 보내므로 스크립트 없이도 인용문과 각주가 읽힌다.
import { layout, esc } from './pages.js';
import { byState, copyOf, clearLine, restLine, questionUrl, SUP, TOLD_LINE, SCOPE_LINE } from './notes.js';
import { labelDate } from './format.js';

export const notePath = (slug) => `/q/${encodeURIComponent(slug)}`;
const short = (t) => ([...t].length > 30 ? `${[...t].slice(0, 29).join('').replace(/[\s|,.:;·~-]+$/, '')}…` : t); // 화면에서만 줄인다. 복사한 글에는 제목 전체
const tight = (h) => h.replace(/\)(?=[가-힣])/g, ')\u2060'); // 닫는 괄호와 조사가 다른 줄로 갈라지지 않게
const link = (s) => `<a href="${esc(/^https?:\/\//i.test(s.url) ? s.url : '#')}" title="${esc(s.title)}" target="_blank" rel="noopener noreferrer nofollow">「${esc(short(s.title))}」</a>`;
const delay = (i) => ` style="--i:${i}"`;

function footnotes(a) {
  const noted = byState(a, 'noted');
  const item = (s, i) => `<li${i < 3 ? delay(i + 1) : ''}><b>${SUP[i] || '·'}</b> <q>${esc(s.note)}</q> ${link(s)}</li>`;
  if (noted.length) {
    return `<p class="lead">이 답이 근거로 든 글에 적힌 말</p><ol class="notes">${noted.slice(0, 3).map(item).join('')}</ol>${noted.length > 3 ? `<details class="more"><summary>그 밖에 같은 표시가 있는 글 ${noted.length - 3}개</summary><ol class="notes">${noted.slice(3).map((s) => item(s, 3)).join('')}</ol></details>` : ''}`;
  }
  const clear = byState(a, 'clear');
  const row = (s) => `<li><b>·</b> ${link(s)} <small>${esc(s.domain)}</small></li>`;
  return `<p class="nothing">${clearLine(clear.length)}</p>${clear.length ? `<ol class="notes">${clear.slice(0, 3).map(row).join('')}</ol>` : ''}${clear.length > 3 ? `<details class="more"><summary>연 글 ${clear.length - 3}개 더 보기</summary><ol class="notes">${clear.slice(3).map(row).join('')}</ol></details>` : ''}`;
}

function answerBlock(note, a, i, on) {
  const noted = byState(a, 'noted');
  const copy = copyOf(note, a);
  const save = { t: 'q', q: note.slug, s: note.text, m: a.name, x: a.quote, w: note.week, u: [...new Set(note.answers.flatMap((x) => x.sources.map((s) => s.url)))].slice(0, 80) };
  return `<article class="answer${on ? ' on' : ''}" id="a${i}">
  <div class="sheet">
    <p class="quote">「${tight(esc(a.quote))}」${noted.slice(0, 3).map((_, k) => `\u2060<sup${delay(k + 1)}>${SUP[k]}</sup>`).join('')}</p>
    <p class="who">${esc(a.name)}의 답 · 측정 주 ${esc(labelDate(note.week))} · 출처: <a href="${esc(questionUrl(note.slug))}" target="_blank" rel="noopener">GenRank.com 질문 원문</a></p>
    ${footnotes(a)}
    ${noted.length && a.told ? `<p class="rest told">${TOLD_LINE}</p>` : ''}${restLine(a) ? `<p class="rest">${restLine(a)}</p>` : ''}
  </div>
  <p class="acts"><button type="button" class="act" data-copy="${esc(copy.text)}" data-html="${esc(copy.html)}">각주까지 복사</button><button type="button" class="act quiet" data-save="${esc(JSON.stringify(save))}">문장함에 넣기</button><button type="button" class="act quiet" data-share="${esc(copy.text)}" hidden>보내기</button></p>
  ${noted.length ? `<p class="rest">${SCOPE_LINE}</p>` : ''}
</article>`;
}

/** 인용문이 있는 답만. 처음 고르는 답은 표시 글이 가장 많은 곳 */
export function noteBlock(note) {
  const list = note.answers.filter((a) => a.quote);
  if (!list.length) return '<p class="nothing">이 질문의 답에서는 인용할 문장을 뽑지 못했습니다. 다른 질문을 골라 주세요.</p>';
  const count = list.map((a) => byState(a, 'noted').length);
  const first = count.indexOf(Math.max(...count));
  return `<div id="note">
${list.map((a, i) => answerBlock(note, a, i, i === first)).join('\n')}
<nav class="tabs" aria-label="다른 AI의 답"><span>다른 AI의 답</span>${list.map((a, i) => `<a href="#a${i}" data-tab="a${i}"${i === first ? ' aria-current="true"' : ''}>${esc(a.name)}${count[i] ? `<sup>${count[i]}</sup>` : ''}</a>`).join('')}</nav>
</div>`;
}

const sentence = (t) => `${t.noted}건이 수수료나 협찬을 밝힌 글을 근거로 들었습니다.`;
/** 표시 글을 든 답 가운데 그 사실을 스스로 알린 답 */
const toldLine = (t) => {
  const who = Object.entries(t.byService).filter(([, v]) => v.told).map(([n]) => esc(n));
  return t.told ? `그 ${t.noted}건 중 참고한 글에 제휴나 광고 글이 섞였다고 스스로 알린 답은 ${t.told}건이고, ${who.length === 1 ? `모두 ${who[0]}입니다` : `${who.join(', ')}입니다`}.` : `그 ${t.noted}건 중 참고한 글에 제휴나 광고 글이 섞였다고 스스로 알린 답은 없습니다.`;
};
/** 이번 주에 센 것: 막대 없이 문장으로 */
export function countedBlock(index) {
  const t = index?.totals?.products;
  if (!t?.answers) return '';
  const by = Object.entries(t.byService).filter(([, v]) => v.answers).sort((a, b) => b[1].noted / b[1].answers - a[1].noted / a[1].answers);
  const line = (head, [name, v]) => `${head} 곳은 ${esc(name)}입니다. ${v.answers}건 중 ${v.noted}건입니다.`;
  return `<section class="counted"><h2>AI 제품 추천 답 ${t.answers}건 중 ${t.noted}건이 수수료·협찬 글을 근거로 들었습니다</h2>
  <p>${toldLine(t)}${by.length > 1 ? `<br>${line('가장 많은', by[0])}<br>${line('가장 적은', by.at(-1))}` : ''} </p>
  <p class="basis">무작위로 뽑은 질문 ${t.questions}개, 근거로 든 글을 하나라도 확인한 답만 셈 · 측정 주 ${esc(labelDate(index.week))} · 출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> · <a class="nb" href="/method#notes">세는 법</a></p>
</section>`;
}
/** 질문마다의 주소와 GenRank.com 원문: 분야가 겹치지 않는 질문 */
function questionList(index, max = 8) {
  const by = new Map((index?.questions || []).map((q) => [q.slug, q]));
  const list = (index?.featured || []).map((s) => by.get(s)).filter(Boolean).slice(0, max);
  if (!list.length) return '';
  return `<section class="runs"><h2>수수료·협찬 글이 근거에 든 질문</h2>
  <ol>${list.map((q) => `<li><a href="${notePath(q.slug)}">「${esc(q.text)}」</a><span>답 ${q.answers}개, 수수료·협찬을 밝힌 글 ${q.noted}개</span><a href="${esc(questionUrl(q.slug))}" target="_blank" rel="noopener">GenRank.com 원문</a></li>`).join('')}</ol>
</section>`;
}

const mine = `<section class="mine" id="mine">
  <h2>문장함</h2>
  <div id="box"><p>넣어 둔 인용문은 새 측정 주가 나오면 답이 새로 근거로 든 글의 수를 알려 드립니다. 저장은 이 기기에만 합니다.</p></div>
</section>`;

function picker(index, note) {
  const text = new Map((index?.questions || []).map((q) => [q.slug, q.text]));
  const opts = (index?.featured || []).filter((s) => text.has(s)).map((s) => [s, text.get(s)]);
  if (note && !opts.some(([s]) => s === note.slug)) opts.unshift([note.slug, note.text]);
  return `<form class="choose" action="/q" method="get">
    <label for="ask">질문 고르기</label>
    <select id="ask" name="q">${opts.map(([s, t]) => `<option value="${esc(s)}"${s === note?.slug ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <noscript><button class="act">이 질문 보기</button></noscript>
  </form>
  <details class="other"><summary>다른 질문 찾기</summary>
    <input id="findq" type="search" autocomplete="off" aria-label="질문 찾기" placeholder="예) 매트리스, 이사 업체">
    <ul id="found" class="plain"></ul>
  </details>
  <p id="wait" class="basis" role="status"></p>`;
}

export function noteHome(index, note) {
  const body = `<section class="ask">
  <p class="what">AI 답을 뉴스레터에 옮기는 편집자가 씁니다</p>
  <h1>AI 답에 빠진 한 줄을<br>각주로 붙입니다</h1>
  ${note ? `${picker(index, note)}\n  ${noteBlock(note)}` : '<p class="nothing">각주 노트를 지금 읽지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>'}
</section>
${countedBlock(index)}
${questionList(index)}
${mine}
<section><p class="to-rank"><a href="/rank">순위를 옮기는 문장도 맞춰 봅니다</a></p></section>`;
  return layout({ title: 'AI 답에 붙이는 각주 | 인용 전에', description: 'AI 답이 근거로 든 글에 글쓴이가 적어 둔 수수료·협찬 문구를 찾아, 인용문에 각주로 붙여 함께 복사합니다.', path: '/', body, wide: true });
}

/** week: 지금 에디션. 자주 재지 않는 질문은 언제 잰 답인지 따로 알린다 */
export function notePage(index, note, week = note.week) {
  const n = note.answers.filter((a) => byState(a, 'noted').length).length;
  const drawn = note.week === index?.week && index.questions.some((q) => q.slug === note.slug); // 공유 그림은 그 주 노트와 함께 그려 둔다
  const body = `<section class="ask">
  <p class="what"><a href="/">각주</a> / 질문</p>
  <h1 class="question">${esc(note.text)}</h1>
  ${picker(index, note)}
  ${note.renewing ? `<p class="basis">${esc(labelDate(week))} 주의 답이 나와 각주를 새로 만듭니다. 아래는 지난 각주이고, 새 각주가 준비되면 다시 열 때 바뀝니다.</p>` : note.week < week ? `<p class="basis">이 질문은 매주 재지 않습니다. 가장 최근 답은 ${esc(labelDate(note.week))} 주에 나왔습니다.</p>` : ''}
  ${noteBlock(note)}
</section>
${mine}
<section><p class="to-rank"><a href="/rank">순위를 옮기는 문장도 맞춰 봅니다</a></p></section>`;
  return layout({ title: `「${note.text}」 AI 답과 각주 | 인용 전에`, description: `「${note.text}」에 대한 AI 답 ${note.answers.length}개. 수수료·협찬을 밝힌 글을 근거로 든 답은 ${n}개입니다. 측정 주 ${labelDate(note.week)}.`, path: notePath(note.slug), og: drawn ? `/og/q/${note.slug}.jpg` : undefined, body, wide: true });
}

/** 세는 법 맨 앞: 각주 */
export function noteMethod(index) {
  const row = (name, t) => (t ? `<li>${name} 질문 ${t.questions}개: 근거로 든 글을 하나라도 확인한 AI 답 ${t.answers}건 중 ${sentence(t)} ${t.noted ? toldLine(t) : ''} 읽은 글 ${t.pages}개 중 문구가 있는 글 ${t.notedPages}개, 그중 블로그 글은 ${t.blogPages}개 중 ${t.blogNoted}개입니다.</li>` : '');
  const by = (t) => Object.entries(t?.byService || {}).map(([n, v]) => `${esc(n)} ${v.answers}건 중 ${v.noted}건`).join(', ');
  const t = index?.totals;
  return `<section class="prose" id="notes">
  <h2>각주를 세는 법</h2>
  <p>GenRank.com의 전국 질문 가운데 제품 추천 질문과 서비스 추천 질문을 따로 무작위로 뽑았습니다(제품 200개, 서비스 100개를 뽑고, 측정 주가 같은 것만 셉니다). 낱말로 골라 만든 노트는 이 숫자에 넣지 않았습니다.</p>
  ${t ? `<ul>${row('제품 추천', t.products)}${row('서비스 추천', t.services)}</ul>
  <p class="basis">AI 서비스별(제품): ${by(t.products)}.<br>AI 서비스별(서비스): ${by(t.services)}.<br>측정 주 ${esc(labelDate(index.week))}.</p>` : ''}
  <h2>여는 곳과 열지 않는 곳</h2>
  <p>AI 답이 근거로 든 글 주소를 열어 본문을 읽습니다. 쇼핑몰, 영상, 소셜 미디어, 카페, 후기 모음, GenRank.com은 열지 않고 따로 적습니다. 열리지 않거나 시간 안에 못 읽은 글은 「열지 못한 글」로 셉니다. 노트를 그 자리에서 만들 때는 질문 하나에 글 36개까지, 9초 안에서 엽니다.</p>
  <h2>찾는 문구</h2>
  <p>한 문장 안에 「무엇을 받았는지」와 「받았다는 말」이 함께 있어야 합니다. 제휴 링크 수수료(쿠팡 파트너스, 쇼핑 커넥트 등), 제품·서비스·원고료 제공, 협찬, 유료 광고 포함 문구를 찾습니다. 「받지 않았다」는 문장과 체험단 모집 안내는 뺍니다.</p>
  <h2>놓치는 것</h2>
  <p>그림으로 넣은 문구, 글쓴이가 표시하지 않은 글, 규칙에 없는 표현은 찾지 못합니다. 그래서 「문구를 찾지 못했다」는 광고가 아니라는 뜻이 아닙니다.</p>
  <p>표시가 있다고 거짓 글이라는 뜻이 아니고, 글쓴이는 규정을 지켜 밝힌 것입니다. 특정 상품이 광고 덕에 추천됐다고 말하지 않습니다.</p>
  <p>저장하는 것은 글 제목, 주소, 문구와 AI 답에서 뽑은 한 문장뿐입니다. 본문과 답 전문은 저장하지 않습니다.</p>
</section>`;
}
