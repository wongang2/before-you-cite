// 서버가 만드는 화면. 검색엔진과 처음 온 사람이 첫 HTML 에서 바로 결과를 읽는다. 스크립트가 꺼져도 내용은 그대로다.
import { changesOf, runsOf, recordOf, sentenceStatus, surveyOf, pickHero, methodChangesOf } from './timeline.js';
import { allTimelines, timelineFrom } from './ledger.js';
import { categoryUrl, entityUrl, SOURCE_LINE } from './judge.js';
import { labelDate, shortDate, shortDateDow, dotDate, topic, josa, koNum, addDays } from './format.js';

export const ORIGIN = 'https://before-you-cite.pages.dev';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ext = (href, text, cls = '') => `<a href="${esc(href)}" target="_blank" rel="noopener"${cls ? ` class="${cls}"` : ''}>${esc(text)}</a>`;
export const catPath = (key) => `/c/${encodeURIComponent(key)}`;
export const sentencePath = (key, id, d) => `/s/${encodeURIComponent(key)}/${encodeURIComponent(id)}${d ? `?d=${d}` : ''}`;

export function layout({ title, description, path, og = '/og/default.jpg', body, head = '', noindex = false }) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fbfaf7">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${ORIGIN}${esc(path)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}<meta property="og:type" content="website">
<meta property="og:site_name" content="인용 전에">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${ORIGIN}${esc(path)}">
<meta property="og:image" content="${ORIGIN}${esc(og)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@400;700;800&family=Nanum+Pen+Script&display=swap">
<link rel="stylesheet" href="/style.css">
${head}</head>
<body>
<header class="mast"><a href="/" class="name">인용 전에</a><nav aria-label="쪽"><a href="/#mine">내 문장함</a><a href="/c/">분야</a><a href="/method">세는 법</a></nav></header>
<main>
${body}
</main>
<footer class="foot">
  <p><b>${SOURCE_LINE}</b> · 모든 숫자는 ${ext('https://www.genrank.com/ko-kr', 'GenRank.com')} 의 API 에서 옵니다.</p>
  <p>「인용 전에」는 자체 규칙으로 판정하며, 그 결과는 GenRank.com의 판단이나 보증이 아닙니다. AI 답변에 나온 이름으로 매긴 순위이고 품질이나 판매 순위가 아닙니다.</p>
</footer>
<script type="module" src="/app.js"></script>
</body>
</html>`;
}

const mark = (w, i, tl) => i > 0 && tl.weeks[i - 1].methodology_version !== w.methodology_version;

/** 에디션 띠: 칸마다 그 에디션에 문장이 맞았는지. 누르거나 끌면 아래 한 줄이 바뀐다 */
export function strip(tl, entity, sel) {
  const n = tl.weeks.length;
  const cells = tl.weeks.map((w, i) => {
    const h = tl.holders[i];
    const ok = h && h.id === entity.id;
    const say = h ? (ok ? `${entity.name} 1위` : `1위는 ${h.name}`) : '기록 없음';
    return `<button type="button" class="${!h ? 'none' : ok ? 'ok' : 'no'}${mark(w, i, tl) ? ' mc' : ''}" data-i="${i}" aria-pressed="${i === sel}" aria-label="${shortDate(w.week_start)} 에디션, ${esc(say)}${mark(w, i, tl) ? ', 계산 방법이 바뀐 에디션' : ''}"><i></i><span>${dotDate(w.week_start)}</span></button>`;
  }).join('');
  const data = { name: entity.name, id: entity.id, cat: tl.category.name, weeks: tl.weeks.map((w, i) => [shortDateDow(w.week_start), tl.holders[i] ? tl.holders[i].name : null, !!(tl.holders[i] && tl.holders[i].id === entity.id), mark(w, i, tl) ? w.methodology_version : null]) };
  return `<div class="strip" data-tl="${esc(JSON.stringify(data))}">
  <div class="cells" style="--n:${n}" role="group" aria-label="에디션마다의 1위">${cells}</div>
  <p class="at" aria-live="polite">${atLine(data, sel)}</p>
  <p class="key"><span class="k ok"></span>문장이 맞는 에디션 <span class="k no"></span>다른 이름이 1위 ${methodChangesOf(tl) ? '<span class="k mc"></span>계산 방법이 바뀐 에디션' : ''}</p>
</div>`;
}

/** 띠 아래 한 줄. 화면 스크립트(app.js)의 같은 함수와 꼴을 맞춘다 */
export function atLine(d, i) {
  const [date, holder, ok, ver] = d.weeks[i];
  const tail = ver ? ` <small>이 에디션부터 계산 방법 ${esc(ver)}</small>` : '';
  if (!holder) return `<b>${esc(date)}</b> 이 에디션은 기록이 없습니다.`;
  return ok
    ? `<b>${esc(date)}</b> ${esc(d.cat)} 1위 <em>${esc(d.name)}</em>${tail}`
    : `<b>${esc(date)}</b> ${esc(d.cat)} 1위 <del>${esc(d.name)}</del> <ins>${esc(holder)}</ins>${tail}`;
}

/** 지금 쓸 수 있는 문장과 복사 단추 */
function usable(tl, holder, page) {
  const s = `${topic(holder.name)} ${tl.category.name} GenRank.com 1위(${labelDate(tl.week_start)} 에디션)`;
  const url = ORIGIN + page;
  const copy = `${s}\n지금도 맞는지 보기: ${url}\n카테고리: ${categoryUrl(tl.category.key)}\n${SOURCE_LINE}`;
  return `<div class="use">
  <h2>지금 맞는 문장</h2>
  <p class="good">「${esc(s)}」</p>
  <p class="acts"><button type="button" class="act" data-copy="${esc(copy)}">출처 붙여 복사</button><button type="button" class="act quiet" data-save="${esc(JSON.stringify({ k: tl.category.key, c: tl.category.name, i: holder.id, n: holder.name, d: tl.week_start }))}">내 문장함에 넣기</button></p>
  <p class="links">원문: ${ext(categoryUrl(tl.category.key), `GenRank.com ${tl.category.name}`)} · ${ext(entityUrl(holder.slug), `GenRank.com ${holder.name}`)}</p>
  <p class="next">${shortDateDow(addDays(tl.week_start, 7))} 에디션이 나오면 다시 맞춰 봅니다.</p>
</div>`;
}

export function inputBlock(label = '내 문장 맞춰 보기', placeholder = '예) 샐러디가 외식 프랜차이즈 순위에서 올랐다') {
  return `<section class="try" id="try">
  <h2><label for="text">${esc(label)}</label></h2>
  <p>뉴스레터에 쓰려는 문장을 그대로 붙여 넣으세요. 이름, 순위, 「내내」 「올랐다」 「모든 AI」 같은 말을 GenRank.com 숫자와 맞춰 봅니다.</p>
  <textarea id="text" rows="2" maxlength="300" placeholder="${esc(placeholder)}" enterkeyhint="go"></textarea>
  <button id="go" class="go" type="button">맞춰 보기</button>
  <p class="ex">눌러서 해 보기: <button type="button" data-text="모든 AI가 꼽은 외식 프랜차이즈 1위 맘스터치">모든 AI가 꼽은 외식 프랜차이즈 1위 맘스터치</button> <button type="button" data-text="동대문 엽기떡볶이는 외식 프랜차이즈 1위">동대문 엽기떡볶이는 외식 프랜차이즈 1위</button></p>
  <div id="out" aria-live="polite"></div>
</section>`;
}

const struck = (c, name, key, week) => `<li><a href="${catPath(key)}"><span class="cat">${esc(name)} 1위</span> <del>${esc(c.from.name)}</del> <ins>${esc(c.to.name)}</ins></a></li>`;

export function homePage(doc) {
  const list = allTimelines(doc);
  const h = pickHero(list);
  const sv = surveyOf(list);
  const week = doc.weeks[doc.weeks.length - 1].week_start;
  const first = doc.weeks[0].week_start;
  const nEd = doc.weeks.length;
  const fresh = list.map((tl) => ({ tl, c: changesOf(tl).find((x) => x.week === week) })).filter((x) => x.c);
  const steady = list.filter((tl) => tl.holders.every(Boolean) && !changesOf(tl).length);
  const holder = h.tl.holders[h.tl.holders.length - 1];
  const cat = h.tl.category.name;
  // 문장이 틀렸던 마지막 에디션을 골라 첫 화면에서 바로 빨간 줄을 보인다
  const wrong = h.tl.holders.map((x) => x && x.id !== holder.id).lastIndexOf(true);
  const seq = runsOf(h.tl).map((r) => (r.holder.id === holder.id ? esc(r.holder.name) : `<b>${esc(r.holder.name)}</b>`)).join(' <i>→</i> ');
  const times = koNum(h.changes);
  const title = `인용 전에: ${josa(holder.name, '은', '는')} 내내 AI 추천 ${cat} 1위였을까`;
  const desc = `GenRank.com ${sv.ends.all}개 분야의 ${shortDate(first)} 1위를 ${shortDate(week)}에 다시 봤더니 ${sv.ends.same}개만 그대로였습니다. AI 추천 순위를 인용하는 문장을 보내기 전에 맞춰 보고, 보낸 뒤에도 매주 다시 봅니다.`;
  const body = `<section class="proof">
  <p class="what">AI 추천 순위를 인용하는 문장, 보내기 전에 맞춰 보고 보낸 뒤에도 매주 다시 봅니다.</p>
  <h1 class="q">「${esc(topic(holder.name))} ${shortDate(first).replace(' ', '&nbsp;')}부터 <span class="cut">내내<span class="vh"> → </span><span class="over">${times} 번 바뀜</span></span> AI&nbsp;추천 ${esc(cat)} 1위」</h1>
  ${h.returned
    ? `<p class="say">${shortDate(first)}에도 ${shortDate(week)}에도 1위는 ${esc(josa(holder.name, '이었', '였'))}습니다. <strong>그사이 1위는 ${times} 번 바뀌었습니다.</strong></p>`
    : `<p class="say">지금 1위는 ${esc(holder.name)}입니다. <strong>${shortDate(first)}부터 1위는 ${times} 번 바뀌었습니다.</strong></p>`}
  <p class="seq">${seq}</p>
  ${strip(h.tl, holder, wrong)}
  ${usable(h.tl, holder, sentencePath(h.tl.category.key, holder.id, week))}
</section>
${inputBlock()}
<section class="found">
  <h2>${shortDate(first)}의 1위 ${sv.ends.all}개를 ${shortDate(week)}에 다시 봤습니다. <strong>${sv.ends.same}개만 그대로였습니다.</strong></h2>
  <p class="ones" aria-label="분야 ${sv.ends.all}곳, 빨간 줄은 1위가 달라진 곳">${list.map((tl) => {
    const a = tl.holders[0]; const b = tl.holders[tl.holders.length - 1];
    const ok = a && b && a.id === b.id;
    return `<a href="${catPath(tl.category.key)}" class="${ok ? 'ok' : 'no'}" title="${esc(tl.category.name)}: ${esc(a?.name || '기록 없음')}${ok ? ' 그대로' : ` → ${esc(b?.name || '기록 없음')}`}"><span class="vh">${esc(tl.category.name)}</span>1</a>`;
  }).join('')}</p>
  <p>숫자 하나가 분야 하나입니다. 누르면 그 분야의 1위 기록이 열립니다. 그대로인 ${sv.ends.same}개 가운데 ${sv.ends.returned}개는 중간에 바뀌었다가 돌아온 1위입니다. AI 답변은 매주 달라지고 GenRank.com은 그것을 매주 다시 잽니다. 그래서 인용하는 문장에는 에디션 날짜가 있어야 합니다.</p>
  <p class="basis">${labelDate(first)}~${labelDate(week)} ${nEd}개 에디션에서 ${sv.total}개 분야의 1위를 직접 셌습니다. <a href="/method">고른 기준과 세는 법</a></p>
</section>
<section class="fresh">
  <h2>${shortDate(week)} 에디션에 1위가 바뀐 ${fresh.length}곳</h2>
  ${fresh.length ? `<ul class="struck">${fresh.map((x) => struck(x.c, x.tl.category.name, x.tl.category.key)).join('')}</ul>` : '<p>이번 에디션에는 바뀐 곳이 없습니다.</p>'}
  <p class="basis">지난 에디션을 보고 쓴 문장이라면 날짜를 넣거나 고쳐야 합니다. 이 목록은 새 에디션이 나올 때마다 바뀝니다.</p>
</section>
<section class="steady">
  <h2>${nEd}번 내내 1위를 지킨 이름</h2>
  <p>${steady.slice(0, 12).map((tl) => `<a href="${catPath(tl.category.key)}">${esc(tl.category.name)} ${esc(tl.holders[0].name)}</a>`).join(', ')} 등 ${steady.length}곳입니다.</p>
</section>
<section class="mine" id="mine">
  <h2>내 문장함</h2>
  <div id="box"><p>보낸 문장을 넣어 두면 다시 열 때마다 최신 에디션과 맞춰 봅니다. 가입하지 않아도 되고, 문장은 이 기기에 저장합니다.</p></div>
  <p class="cal"><a class="act quiet" id="cal" href="webcal://before-you-cite.pages.dev/calendar.ics">달력에서 매주 받아 보기</a></p>
  <p class="basis">달력 앱이 구독하는 주소입니다. 에디션이 나오는 일요일마다 1위가 바뀐 분야와 문장함에서 고칠 문장이 일정에 나옵니다. 문장함의 분야와 이름은 구독 주소에 담겨 전달되고 서버에 저장하지 않습니다.</p>
</section>`;
  return layout({ title, description: desc, path: '/', body });
}

export function categoryPage(tl, { og } = {}) {
  const cat = tl.category.name;
  const n = tl.weeks.length;
  const holder = tl.holders[n - 1];
  const ch = changesOf(tl);
  const runs = [...runsOf(tl)].reverse();
  const first = tl.weeks[0].week_start;
  const rec = holder ? recordOf(tl, holder.id) : null;
  const head = !ch.length
    ? `${n}번의 에디션 내내 그대로입니다`
    : `${koNum(ch.length)} 번 바뀌었습니다`;
  const title = `${cat} AI 추천 1위 문장, 언제까지 맞았을까 | 인용 전에`;
  const desc = holder
    ? `${labelDate(tl.week_start)} 에디션의 ${cat} GenRank.com 1위는 ${holder.name}입니다. ${shortDate(first)}부터 1위가 ${head}. 지금 쓸 수 있는 문장과 에디션별 기록.`
    : `${cat} 의 GenRank.com 1위 기록과 지금 쓸 수 있는 문장.`;
  const wrong = holder ? tl.holders.map((x) => x && x.id !== holder.id).lastIndexOf(true) : -1;
  const body = `<section class="proof sub">
  <p class="what"><a href="/c/">분야</a> / ${esc(cat)}</p>
  <h1${holder ? ' class="q"' : ''}>${holder ? `「${esc(cat)} 1위 ${esc(holder.name)}」` : `${esc(cat)}`}</h1>
  <p class="say">${holder ? `지금 맞는 문장입니다. ${rec.streak >= 2 ? `${shortDate(rec.since)} 에디션부터 ${rec.streak}회 연속이고, ` : ''}` : ''}<strong>${shortDate(first)}부터 1위는 ${head}.</strong></p>
  ${holder ? strip(tl, holder, wrong >= 0 ? wrong : n - 1) : ''}
  ${holder ? usable(tl, holder, sentencePath(tl.category.key, holder.id, tl.week_start)) : ''}
</section>
<section class="runs">
  <h2>${esc(cat)} 1위 문장이 맞았던 기간</h2>
  <ol>${runs.map((r, i) => (r.holder
    ? `<li class="${i === 0 ? 'now' : 'old'}"><a href="${sentencePath(tl.category.key, r.holder.id, r.to)}">「${esc(cat)} 1위 ${i === 0 ? esc(r.holder.name) : `<del>${esc(r.holder.name)}</del>`}」</a><span>${shortDate(r.from)}${r.count > 1 ? `~${shortDate(r.to)}` : ''} 에디션${i === 0 ? ', 지금도 맞음' : ''}</span>${ext(entityUrl(r.holder.slug), 'GenRank.com')}</li>`
    : `<li class="old"><span>${shortDate(r.from)} 기록 없음</span></li>`)).join('')}</ol>
  ${methodChangesOf(tl) ? `<p class="basis">이 기간에 GenRank.com의 계산 방법이 ${methodChangesOf(tl)}번 바뀌었습니다(띠의 점). 1위가 바뀐 이유가 AI 답변인지 계산 방법인지는 이 기록만으로 구분할 수 없습니다.</p>` : ''}
</section>
${inputBlock(`${cat} 문장 맞춰 보기`, `예) ${holder ? `${topic(holder.name)} 내내 ${cat} 1위` : `${cat} 1위`}`)}`;
  return layout({ title, description: desc, path: catPath(tl.category.key), og: og || '/og/default.jpg', body });
}

/** 보낸 글 옆에 붙이는 주소: 이 문장이 지금도 맞나 */
export function sentencePage(tl, entityId, cited, { og } = {}) {
  const e = tl.holders.find((h) => h && h.id === entityId);
  if (!e) return null;
  const st = sentenceStatus(tl, entityId, cited);
  const cat = tl.category.name;
  const now = tl.holders[tl.holders.length - 1];
  const latest = shortDate(tl.week_start);
  const s = `${cat} 1위 ${e.name}`;
  const V = {
    holds: ['지금도 맞습니다', `${shortDate(st.citedWeek)} 에디션에 맞았고 ${latest} 에디션에도 1위입니다.`],
    returned: ['지금은 맞습니다', `${shortDate(st.citedWeek)} 에디션에 맞았고, ${shortDate(st.brokeAt)}에 1위가 ${st.replacedBy?.name || '다른 이름'}(으)로 바뀌었다가 ${latest} 에디션에는 다시 1위입니다.`],
    expired: ['날짜 없이는 쓸 수 없습니다', `${shortDate(st.citedWeek)} 에디션에는 맞았습니다. ${shortDate(st.brokeAt || tl.week_start)} 에디션부터 1위는 ${st.replacedBy?.name || now?.name || '다른 이름'}입니다.`],
    not_then: ['그 에디션의 1위가 아니었습니다', `${shortDate(st.citedWeek)} 에디션의 1위는 ${tl.holders[tl.weeks.findIndex((w) => w.week_start === st.citedWeek)]?.name || '기록 없음'}입니다.`],
  }[st.state];
  const good = st.state === 'holds' || st.state === 'returned';
  const at = Math.max(0, tl.weeks.findIndex((w) => w.week_start === (good ? tl.week_start : st.brokeAt || st.citedWeek)));
  const dated = st.state !== 'not_then' ? `${topic(e.name)} ${cat} GenRank.com 1위였습니다(${labelDate(st.citedWeek)} 에디션 기준)` : null;
  const body = `<section class="proof sub ${good ? 'good' : 'bad'}">
  <p class="what">이 문장, 지금도 맞나요</p>
  <h1 class="q">「${esc(cat)} 1위 ${good ? esc(e.name) : `<span class="cut">${esc(e.name)}<span class="vh"> → </span><span class="over">${esc(now?.name || '')}</span></span>`}」</h1>
  <p class="verdict">${V[0]}.</p>
  <p class="say">${esc(V[1])}</p>
  ${strip(tl, e, at)}
  ${!good && dated ? `<div class="use"><h2>날짜를 넣어 계속 맞는 문장</h2><p class="good">「${esc(dated)}」</p><p class="acts"><button type="button" class="act" data-copy="${esc(`${dated}\n${SOURCE_LINE}`)}">출처 붙여 복사</button></p></div>` : ''}
  ${now ? usable(tl, now, sentencePath(tl.category.key, now.id, tl.week_start)) : ''}
  <p class="links"><a href="${catPath(tl.category.key)}">${esc(cat)} 1위 기록 모두 보기</a> · ${ext(entityUrl(e.slug), `GenRank.com ${e.name}`)}</p>
</section>`;
  return layout({
    title: `「${s}」 ${V[0]} | 인용 전에`,
    description: `「${s}」: ${V[1]} GenRank.com 에디션마다 다시 맞춰 봅니다.`,
    path: `/s/${encodeURIComponent(tl.category.key)}/${encodeURIComponent(entityId)}`,
    og: og || '/og/default.jpg',
    body,
  });
}

export function indexPage(doc) {
  const list = allTimelines(doc);
  const rows = [...list].sort((a, b) => changesOf(b).length - changesOf(a).length);
  const body = `<section class="proof sub">
  <h1>분야별 1위 문장 기록</h1>
  <p class="say">1위가 자주 바뀐 분야부터 적었습니다. 이 목록에 없는 분야는 아래에서 찾습니다.</p>
  <p class="find"><label for="catq">분야 찾기</label><input id="catq" type="search" autocomplete="off" placeholder="예) 치과, 신용카드, 노트북"></p>
  <ul id="catlist" class="plain"></ul>
</section>
<section class="all"><ul class="struck">${rows.map((tl) => {
    const c = changesOf(tl).length; const h = tl.holders[tl.holders.length - 1];
    return `<li><a href="${catPath(tl.category.key)}"><span class="cat">${esc(tl.category.name)}</span> ${esc(h?.name || '')} <small>${c ? `${c}번 바뀜` : '그대로'}</small></a></li>`;
  }).join('')}</ul></section>`;
  return layout({ title: '분야별 AI 추천 1위 문장 기록 | 인용 전에', description: `매트리스, 가구, 호텔 등 GenRank.com 분야 ${list.length}곳의 1위 문장이 언제부터 언제까지 맞았는지 적어 둔 목록입니다.`, path: '/c/', body });
}

export function methodPage(doc) {
  const list = allTimelines(doc);
  const s = surveyOf(list);
  const pct = (a, b) => (b ? `${Math.round((a / b) * 1000) / 10}%` : '-');
  const body = `<section class="proof sub">
  <h1>세는 법</h1>
  <p class="say">화면의 숫자를 누구나 다시 셀 수 있게 적습니다.</p>
</section>
<section class="prose">
  <h2>무엇을 셌나</h2>
  <p>GenRank.com의 가장 작은 분야(3단계) 가운데 국내 질문이 3개 이상인 곳을 질문이 많은 순서로 ${s.total}곳 골랐습니다. 기간은 ${labelDate(doc.weeks[0].week_start)}부터 ${labelDate(doc.weeks[doc.weeks.length - 1].week_start)}까지 에디션 ${doc.weeks.length}번입니다. 그전 에디션은 계산 방법 버전이 기록돼 있지 않아 뺐습니다. GenRank.com의 모든 분야를 대표하는 숫자는 아닙니다.</p>
  <h2>1위가 그대로였던 비율</h2>
  <ul>
    <li>다음 에디션에도 같은 1위: ${s.next.all}번 중 ${s.next.same}번(${pct(s.next.same, s.next.all)})</li>
    <li>네 에디션 뒤에도 같은 1위: ${s.four.all}번 중 ${s.four.same}번(${pct(s.four.same, s.four.all)})</li>
    <li>첫 에디션과 마지막 에디션의 1위가 같음: ${s.ends.all}곳 중 ${s.ends.same}곳. 이 가운데 ${s.ends.returned}곳은 중간에 바뀌었다가 돌아왔고, ${s.never}곳은 한 번도 안 바뀌었습니다.</li>
  </ul>
  <p>GenRank.com이 서로 다른 항목으로 집계하는 이름은 다른 이름으로 셌습니다.</p>
  <h2>계산 방법이 바뀐 에디션</h2>
  <p>GenRank.com은 순위를 계산하는 방법에 버전을 붙여 공개합니다. 버전이 바뀐 에디션에서는 ${s.method.steps}번 중 ${s.method.changed}번(${pct(s.method.changed, s.method.steps)}), 그대로인 에디션에서는 ${s.noMethod.steps}번 중 ${s.noMethod.changed}번(${pct(s.noMethod.changed, s.noMethod.steps)}) 1위가 바뀌었습니다. 이 두 숫자만으로 1위가 바뀐 이유를 가를 수는 없습니다. 그래서 띠에 버전이 바뀐 에디션을 점으로 표시합니다. ${ext('https://www.genrank.com/methodology', 'GenRank.com 방법론')}</p>
  <h2>문장을 판정하는 규칙</h2>
  <ul>
    <li>「1위」: 분야와 에디션 날짜가 함께 있어야 합니다. GenRank.com의 ${ext('https://www.genrank.com/mark', '1위 표시 사용 규칙')}을 따릅니다.</li>
    <li>「내내」 「8주 연속」: 에디션마다의 1위를 한 줄로 세워 이어졌는지 봅니다.</li>
    <li>「올랐다」: 지난 에디션 순위와 견주고, 그사이 계산 방법이 바뀌었으면 함께 적습니다.</li>
    <li>「모든 AI가」 「가장 많이 추천」: AI 서비스마다 전체 답변 가운데 그 이름이 나온 답변이 몇 건인지 봅니다.</li>
    <li>「가장 인기」 「판매 1위」: GenRank.com 에는 이 말을 받쳐 주는 숫자가 없습니다.</li>
  </ul>
  <h2>언제 다시 보나</h2>
  <p>에디션은 일요일마다 나옵니다. 새 에디션이 나오면 ${s.total}곳의 1위를 GenRank API로 다시 읽어 기록에 덧붙입니다. 화면과 분야 쪽, 문장 주소, 달력이 모두 이 기록을 씁니다.</p>
</section>`;
  return layout({ title: '세는 법 | 인용 전에', description: `1위 문장을 어떻게 셌는지: 분야 ${s.total}곳, 에디션 ${doc.weeks.length}번, 고른 기준과 판정 규칙.`, path: '/method', body });
}

export function notFoundPage(msg = '이 주소에는 적어 둔 기록이 없습니다.') {
  return layout({ title: '기록을 찾지 못했습니다 | 인용 전에', description: msg, path: '/', noindex: true, body: `<section class="proof sub"><h1>기록을 찾지 못했습니다</h1><p class="say">${esc(msg)}</p><p class="links"><a href="/">첫 화면</a> · <a href="/c/">분야별 기록</a></p></section>` });
}

export function sitemap(doc) {
  const d = doc.weeks[doc.weeks.length - 1].week_start;
  const urls = ['/', '/c/', '/method', ...Object.keys(doc.cats).map(catPath)];
  for (const key of Object.keys(doc.cats)) {
    const tl = timelineFrom(doc, key);
    const seen = new Set();
    for (const h of tl.holders) if (h && !seen.has(h.id)) { seen.add(h.id); urls.push(sentencePath(key, h.id)); }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${ORIGIN}${esc(u)}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`;
}
