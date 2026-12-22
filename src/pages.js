// 서버가 만드는 화면. 검색엔진과 처음 온 사람이 첫 HTML 에서 바로 결과를 읽는다. 스크립트가 꺼져도 내용은 그대로다.
import { changesOf, runsOf, recordOf, sentenceStatus, surveyOf, pickHero, methodChangesOf, gapSurvey, closeAt, CLOSE } from './timeline.js';
import { allTimelines, timelineFrom } from './ledger.js';
import { embedHtml } from './live.js';
import { categoryUrl, entityUrl, SOURCE_LINE } from './judge.js';
import { labelDate, shortDate, shortDateDow, dotDate, topic, toward, koNum, addDays } from './format.js';

export const ORIGIN = 'https://before-you-cite.pages.dev';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ext = (href, text, cls = '') => `<a href="${esc(href)}" target="_blank" rel="noopener"${cls ? ` class="${cls}"` : ''}>${esc(text)}</a>`;
export const catPath = (key) => `/c/${encodeURIComponent(key)}`;
export const sentencePath = (key, id, d) => `/s/${encodeURIComponent(key)}/${encodeURIComponent(id)}${d ? `?d=${d}` : ''}`;

export function layout({ title, description, path, og = '/og/default.jpg', body, head = '', noindex = false, wide = false }) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fbfaf7">
<script>document.documentElement.classList.add('js')</script>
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
<body${wide ? ' class="wide"' : ''}>
<header class="mast"><a href="/" class="name">인용 전에</a><nav aria-label="쪽"><a href="/">각주</a><a href="/#mine">문장함</a><a href="/rank">순위 문장</a><a href="/method">세는 법</a></nav></header>
<main>
${body}
</main>
<footer class="foot">
  <p><b>${SOURCE_LINE}</b> · AI 답과 순위는 ${ext('https://www.genrank.com/ko-kr', 'GenRank.com')} API 에서, 각주 문구는 그 답이 근거로 든 글에서 옮깁니다.</p>
  <p>「인용 전에」는 자체 규칙으로 판정하며, 그 결과는 GenRank.com의 판단이나 보증이 아닙니다. 수수료나 협찬 표시가 있다고 거짓 글이라는 뜻은 아닙니다. 순위는 AI 답변에 나온 이름으로 매긴 것이고 품질이나 판매 순위가 아닙니다.</p>
</footer>
<script type="module" src="/app.js"></script>
</body>
</html>`;
}

const mark = (w, i, tl) => i > 0 && tl.weeks[i - 1].methodology_version !== w.methodology_version;

/** 에디션 띠: 칸마다 그 에디션에 문장이 맞았는지. 누르거나 끌면 아래 한 줄이 바뀐다 */
export function strip(tl, entity, sel, { live = false } = {}) {
  const n = tl.weeks.length;
  const cells = tl.weeks.map((w, i) => {
    const h = tl.holders[i];
    const ok = h && h.id === entity.id;
    const say = h ? (ok ? `${entity.name} 1위` : `1위는 ${h.name}`) : '기록 없음';
    return `<button type="button" class="${!h ? 'none' : ok ? 'ok' : 'no'}${mark(w, i, tl) ? ' mc' : ''}" data-i="${i}" aria-pressed="${i === sel}" aria-label="${shortDate(w.week_start)} 에디션, ${esc(say)}${mark(w, i, tl) ? ', 계산 방법이 바뀐 에디션' : ''}"><i></i><span>${dotDate(w.week_start)}</span></button>`;
  }).join('');
  const data = { name: entity.name, id: entity.id, cat: tl.category.name, from: Math.max(0, tl.holders.findIndex(Boolean)), weeks: tl.weeks.map((w, i) => [shortDateDow(w.week_start), tl.holders[i] ? tl.holders[i].name : null, !!(tl.holders[i] && tl.holders[i].id === entity.id), mark(w, i, tl) ? w.methodology_version : null]) };
  return `<div class="strip"${live ? ' data-live="letter"' : ''} data-tl="${esc(JSON.stringify(data))}">
  <div class="cells" style="--n:${n}" role="group" aria-label="에디션마다의 1위">${cells}</div>
  ${live ? '' : `<p class="at" aria-live="polite">${atLine(data, sel)}</p>`}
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

/** 견본 글 속의 문장. 화면 스크립트(app.js)의 같은 함수와 꼴을 맞춘다. 쓴 날은 첫 에디션이다 */
export function liveLine(d, i) {
  const [date, holder, ok] = d.weeks[i];
  const body = ok || !holder ? esc(d.name) : `<del>${esc(d.name)}</del> <ins>${esc(holder)}</ins>`;
  const say = !holder ? `${date} 에디션은 기록이 없습니다` : i === (d.from || 0) ? '글을 올린 날' : ok ? `${date}에 열면 그대로` : `${date}에 열면 고쳐져 있음`;
  return `<p class="live">「${esc(d.cat)} 1위 ${body}」</p><p class="when">${esc(say)} · ${SOURCE_LINE}</p>`;
}

/** 지금 쓸 수 있는 문장과 복사 단추 */
function usable(tl, holder, page) {
  const s = `${topic(holder.name)} ${tl.category.name} GenRank.com 1위(${labelDate(tl.week_start)} 에디션)`;
  const url = ORIGIN + page;
  const copy = `${s}\n지금도 맞는지 보기: ${url}\n카테고리: ${categoryUrl(tl.category.key)}\n${SOURCE_LINE}`;
  return `<div class="use">
  <h2>지금 맞는 문장</h2>
  <p class="good">「${esc(s)}」</p>
  <p class="acts"><button type="button" class="act" data-copy="${esc(copy)}">출처 붙여 복사</button><button type="button" class="act quiet" data-copy="${esc(embedHtml(ORIGIN, tl, holder, tl.week_start))}">글에 붙일 HTML 복사</button><button type="button" class="act quiet" data-save="${esc(JSON.stringify({ k: tl.category.key, c: tl.category.name, i: holder.id, n: holder.name, d: tl.week_start }))}">내 문장함에 넣기</button></p>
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

/** 숫자나 이름이 나온 줄마다 그 값이 나온 GenRank.com 분야 쪽으로 가는 링크 */
const src = (key, name) => `<a class="src" href="${esc(categoryUrl(key))}" target="_blank" rel="noopener" aria-label="GenRank.com ${esc(name)} 순위 원문">GenRank.com</a>`;
const struck = (c, name, key) => `<li><a href="${catPath(key)}"><span class="cat">${esc(name)} 1위</span> <del>${esc(c.from.name)}</del> <ins>${esc(c.to.name)}</ins></a>${src(key, name)}</li>`;

/** 분야 하나의 첫 화면 조각(마지막 에디션에 1위가 있는 분야만): 지금 붙일 문장(picked)과 첫 에디션에 붙였다면 어떻게 됐을지(scene). 화면 스크립트는 `/rank?c=분야` 를 받아 이 두 조각만 바꾼다 */
function heroParts(tl, near, far) {
  const last = tl.weeks.length - 1;
  const cat = tl.category.name;
  const key = tl.category.key;
  const now = tl.holders[last];
  const from = tl.holders.findIndex(Boolean);
  const cited = tl.holders[from];
  const start = shortDate(tl.weeks[from].week_start);
  const week = tl.week_start;
  const n = changesOf(tl).length;
  // 문장이 틀렸던 마지막 에디션을 골라 바로 빨간 줄을 보인다. 한 번도 안 바뀐 분야는 마지막 에디션
  const wrong = tl.holders.map((x) => !!x && x.id !== cited.id).lastIndexOf(true);
  const sel = wrong < 0 ? last : wrong;
  const demo = { name: cited.name, cat, from, weeks: tl.weeks.map((w, i) => [shortDate(w.week_start), tl.holders[i]?.name || null, tl.holders[i]?.id === cited.id]) };
  const story = !n ? `${start}부터 ${shortDate(week)}까지 <strong>${esc(cat)} 1위는 한 번도 바뀌지 않았습니다.</strong>`
    : now.id === cited.id ? `${start} 1위도 ${shortDate(week)} 1위도 ${esc(now.name)}입니다. <strong>그사이 ${esc(cat)} 1위는 ${koNum(n)} 번 바뀌었습니다.</strong>`
      : `<strong>${start} 뒤로 ${esc(cat)} 1위는 ${koNum(n)} 번 바뀌었습니다.</strong>`;
  const odds = now.gap === undefined ? '' : now.gap < CLOSE
    ? `<strong>근소한 1위입니다.</strong> 2위 ${esc(now.second)}, 점수 차 ${now.gap.toFixed(1)}%. 이만큼 근소하던 1위는 ${near.all}번 중 ${near.changed}번, 바로 다음 에디션에 바뀌었습니다.`
    : `2위 ${esc(now.second)}, 점수 차 ${now.gap.toFixed(1)}%. ${CLOSE}% 이상 앞서던 1위는 ${far.all}번 중 ${far.changed}번, 바로 다음 에디션에 바뀌었습니다.`;
  const picked = `<p class="live">「${esc(cat)} 1위 ${esc(now.name)}」</p>
    <p class="when">${shortDate(week)} 에디션 · 출처: ${ext(categoryUrl(key), `GenRank.com ${cat}`)} · ${ext(entityUrl(now.slug), now.name)}</p>
    <p class="acts"><button type="button" class="act" id="copyembed" data-copy="${esc(embedHtml(ORIGIN, tl, now, week))}">붙일 HTML 복사</button><button type="button" class="act quiet" id="saveembed" data-save="${esc(JSON.stringify({ k: key, c: cat, i: now.id, n: now.name, d: week }))}">문장함에 넣기</button></p>
    ${odds ? `<p class="odds">${odds} <a href="/method#close">세는 법</a></p>` : ''}`;
  const scene = `<p class="say">${story}</p>
    <div class="letter" aria-live="polite"><p class="from">${start}에 올린 글 <span>견본</span></p>
      <p class="para">${esc(cat)}, AI는 무엇을 1위로 추천할까요?</p>
      <div id="letter">${liveLine(demo, sel)}</div></div>
    <p class="open">독자가 글을 연 날을 눌러 보세요</p>
    ${strip(tl, cited, sel, { live: true })}
    <p class="links">원문: ${ext(categoryUrl(key), `GenRank.com ${cat}`)} · ${ext(entityUrl(cited.slug), `GenRank.com ${cited.name}`)}</p>`;
  return { picked, scene };
}

/** 순위 문장 쪽(/rank). key 를 주면(`/rank?c=분야`) 그 분야를 고른 화면. 스크립트가 꺼져 있어도 고르기가 된다 */
export function homePage(doc, key) {
  const list = allTimelines(doc);
  const h = pickHero(list);
  const sv = surveyOf(list);
  const week = doc.weeks[doc.weeks.length - 1].week_start;
  const first = doc.weeks[0].week_start;
  const nEd = doc.weeks.length;
  const last = nEd - 1;
  const fresh = list.map((tl) => ({ tl, c: changesOf(tl).find((x) => x.week === week) })).filter((x) => x.c);
  // 첫 에디션에 날짜 없이 쓴 「1위」 문장이 에디션마다 그날의 1위와 달라졌는지
  const sheet = list.filter((tl) => tl.holders[0]);
  const off = doc.weeks.map((_, i) => sheet.filter((tl) => tl.holders[i] && tl.holders[i].id !== tl.holders[0].id).length);
  const firstMethod = doc.weeks[1] && doc.weeks[0].methodology_version !== doc.weeks[1].methodology_version;
  const watch = closeAt(list, last);
  const near = gapSurvey(list, 0, CLOSE);
  const far = gapSurvey(list, CLOSE, 101);
  const before = closeAt(list, last - 1);
  const fell = before.filter((tl) => tl.holders[last] && tl.holders[last].id !== tl.holders[last - 1].id).length;
  const opts = list.filter((tl) => tl.holders[last]).sort((a, b) => a.category.name.localeCompare(b.category.name, 'ko'));
  const chosen = opts.find((tl) => tl.category.key === key) || h?.tl || opts[0];
  const part = heroParts(chosen, near, far);
  const title = '인용 전에: 보낸 글 속 AI 추천 1위가 스스로 고쳐집니다';
  const desc = `글에 한 번 붙이면 독자가 열 때마다 최신 GenRank.com 순위로 다시 그려지는 「AI 추천 1위」 문장. ${shortDate(first)}의 1위 ${sheet.length}개 가운데 ${off[last]}개는 ${shortDate(week)}에 다른 이름이었습니다.`;
  // 그 에디션의 1위 가운데 지금은 다른 이름인 분야 수(다시 온 사람에게 지난번 뒤로 바뀐 곳을 알린다)
  const since = doc.weeks.map((w, i) => [w.week_start, shortDate(w.week_start), list.filter((tl) => tl.holders[i] && tl.holders[last] && tl.holders[i].id !== tl.holders[last].id).length]);
  const body = `<p class="back" id="back" hidden data-since="${esc(JSON.stringify(since))}"></p>
<section class="hero" id="paste">
  <div class="lead">
    <p class="what">매주 뉴스레터에 AI 추천 순위를 인용하는 편집자가 씁니다</p>
    <h1>보낸 글 속 AI&nbsp;추천 1위가 스스로 고쳐집니다</h1>
    <form class="choose" action="/rank" method="get">
      <label for="pick">글에 붙일 1위를 고르세요</label>
      <select id="pick" name="c">${opts.map((tl) => `<option value="${esc(tl.category.key)}"${tl === chosen ? ' selected' : ''}>${esc(tl.category.name)}</option>`).join('')}</select>
      <noscript><button class="act">이 분야로 보기</button></noscript>
    </form>
    <div id="picked" aria-live="polite">${part.picked}</div>
    <p class="basis">편집기의 HTML 칸에 붙입니다. 붙인 문장은 그림이라, 독자의 화면이 그림을 새로 불러올 때 고쳐집니다. 그림을 막거나 미리 저장하는 메일 앱에서는 날짜가 든 문장이 대신 보이거나 예전 그림이 남을 수 있습니다. 누가 열었는지는 저장하지 않습니다. <a href="/example">붙인 글 견본</a></p>
  </div>
  <div class="scene" id="scene">${part.scene}</div>
</section>
${watch.length ? `<section class="watch">
  <h2>근소한 1위는 ${near.all}번 중 ${near.changed}번, 바로 다음 에디션에 바뀌었습니다</h2>
  <p>2위와 점수 차가 ${CLOSE}% 미만이던 1위를 센 숫자입니다. 차이가 ${CLOSE}% 이상이던 1위는 ${far.all}번 중 ${far.changed}번 바뀌었습니다. 지금은 ${watch.length}곳이 근소합니다.${before.length ? ` 지난 에디션의 근소한 1위 ${before.length}곳 가운데 ${fell}곳이 이번에 바뀌었습니다.` : ''}</p>
  <ul class="struck">${watch.slice(0, 6).map((tl) => { const x = tl.holders[last]; return `<li><a href="${catPath(tl.category.key)}"><span class="cat">${esc(tl.category.name)} 1위</span> ${esc(x.name)} <small>2위 ${esc(x.second)}, 점수 차 ${x.gap.toFixed(1)}%</small></a>${src(tl.category.key, tl.category.name)}</li>`; }).join('')}</ul>
  <p class="basis">${shortDateDow(addDays(week, 7))} 에디션에서 다시 셉니다. 지난 기록을 센 것이고 다음 1위를 맞히는 예측이 아닙니다. <a href="/method#close">세는 법</a></p>
</section>
` : ''}<section class="mine" id="mine">
  <h2>고칠 문장이 생기면 일요일에 알려 드립니다</h2>
  <p class="cal"><a class="act" id="cal" href="webcal://before-you-cite.pages.dev/calendar.ics">달력에서 매주 받기</a></p>
  <div id="box"><p>문장함에 넣은 문장을 새 에디션마다 다시 맞춰 봅니다. 문장은 이 기기에 저장합니다.</p></div>
  <p class="basis">가입하지 않아도 됩니다. 문장함의 분야와 이름은 달력 구독 주소에 담겨 전달되고 서버에 저장하지 않습니다.</p>
</section>
<section class="found">
  <h2>${shortDate(first)}의 1위 ${sheet.length}개 중 <span id="offn">${off[last]}개</span>가 <span id="offd">${shortDate(week)}</span>에는 다른 이름입니다</h2>
  <p class="scrub"><label for="when">에디션을 넘겨 보세요</label><input id="when" type="range" min="0" max="${nEd - 1}" value="${nEd - 1}" step="1" data-off="${esc(JSON.stringify(doc.weeks.map((w, i) => [shortDate(w.week_start), off[i]])))}"></p>
  <p class="ones" aria-label="분야 ${sheet.length}곳, 빨간 줄은 1위가 달라진 곳">${sheet.map((tl) => {
    const a = tl.holders[0]; const b = tl.holders[nEd - 1];
    const bits = tl.holders.map((x) => (x && x.id !== a.id ? '1' : '0')).join('');
    const ok = bits[nEd - 1] === '0';
    return `<a href="${catPath(tl.category.key)}" class="${ok ? 'ok' : 'no'}" data-b="${bits}" title="${esc(tl.category.name)}: ${esc(a.name)}${ok ? ' 그대로' : ` → ${esc(b?.name || '기록 없음')}`}"><span class="vh">${esc(tl.category.name)}</span>1</a>`;
  }).join('')}</p>
  <p>숫자 하나가 분야 하나입니다. 달라진 분야는 한 에디션 뒤에 이미 ${off[1]}개였습니다.${firstMethod ? ` 그 에디션에 GenRank.com의 계산 방법도 ${esc(doc.weeks[0].methodology_version)}에서 ${esc(toward(doc.weeks[1].methodology_version))} 바뀌었으므로, 모두 AI 답변이 달라진 탓이라고 볼 수는 없습니다.` : ''} 마지막에 그대로인 ${sv.ends.same}개 가운데 ${sv.ends.returned}개는 중간에 바뀌었다가 돌아왔습니다.</p>
  <p class="basis">${labelDate(first)}~${labelDate(week)} ${nEd}개 에디션에서 ${sv.total}개 분야의 1위를 직접 셌습니다. 원문: ${ext('https://www.genrank.com/ko-kr', 'GenRank.com 지수')} · <a href="/method">고른 기준과 세는 법</a></p>
</section>
${inputBlock()}
<section class="fresh" id="fresh">
  <h2>${shortDate(week)} 에디션에 1위가 바뀐 ${fresh.length}곳</h2>
  ${fresh.length ? `<ul class="struck">${fresh.map((x) => struck(x.c, x.tl.category.name, x.tl.category.key)).join('')}</ul>` : '<p>이번 에디션에는 바뀐 곳이 없습니다.</p>'}
</section>`;
  return layout({ title, description: desc, path: '/rank', body, wide: true });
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
  <p class="say">${holder ? `지금 맞는 문장입니다. ${rec.streak >= 2 ? `${shortDate(rec.since)} 에디션부터 ${rec.streak}회 연속이고, ` : ''}` : ''}<strong>${shortDate(first)}부터 1위는 ${head}.</strong>${holder && holder.gap < CLOSE ? ` 2위 ${esc(holder.second)}와는 ${holder.gap.toFixed(1)}% 차이인 근소한 1위입니다.` : ''}</p>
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
    returned: ['지금은 맞습니다', `${shortDate(st.citedWeek)} 에디션에 맞았고, ${shortDate(st.brokeAt)}에 1위가 ${toward(st.replacedBy?.name || '다른 이름')} 바뀌었다가 ${latest} 에디션에는 다시 1위입니다.`],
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
    return `<li><a href="${catPath(tl.category.key)}"><span class="cat">${esc(tl.category.name)}</span> ${esc(h?.name || '')} <small>${c ? `${c}번 바뀜` : '그대로'}</small></a>${src(tl.category.key, tl.category.name)}</li>`;
  }).join('')}</ul></section>`;
  return layout({ title: '분야별 AI 추천 1위 문장 기록 | 인용 전에', description: `매트리스, 가구, 호텔 등 GenRank.com 분야 ${list.length}곳의 1위 문장이 언제부터 언제까지 맞았는지 적어 둔 목록입니다.`, path: '/c/', body });
}

export function methodPage(doc, lead = '') {
  const list = allTimelines(doc);
  const s = surveyOf(list);
  const pct = (a, b) => (b ? `${Math.round((a / b) * 1000) / 10}%` : '-');
  const body = `<section class="proof sub">
  <h1>세는 법</h1>
  <p class="say">화면의 숫자를 누구나 다시 셀 수 있게 적습니다.</p>
</section>
${lead}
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
  <h2 id="close">근소한 1위</h2>
  <p>한 분야, 한 에디션 안에서 1위와 2위의 GenRank 점수 차가 1위 점수의 몇 %인지 보고, 바로 다음 에디션에 1위 이름이 바뀌었는지 셌습니다. ${CLOSE}%라는 선은 우리가 정했습니다. 그래서 다른 선으로 자른 숫자도 함께 적습니다.</p>
  <ul>${[[0, 5], [5, 10], [10, 20], [20, 101]].map(([a, b]) => { const x = gapSurvey(list, a, b); const y = gapSurvey(list, a, b, true); return `<li>${b > 100 ? `${a}% 이상` : `${a}% 이상 ${b}% 미만`}: ${x.all}번 중 ${x.changed}번 바뀜(${pct(x.changed, x.all)}). 계산 방법이 그대로인 자리만 보면 ${y.all}번 중 ${y.changed}번(${pct(y.changed, y.all)})</li>`; }).join('')}</ul>
  <p>지난 기록을 센 숫자이고, 다음 에디션의 1위를 맞히는 확률이 아닙니다.</p>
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

export function sitemap(doc, questions = []) {
  const d = doc.weeks[doc.weeks.length - 1].week_start;
  const urls = ['/', '/rank', '/example', '/c/', '/method', ...questions.map((s) => `/q/${encodeURIComponent(s)}`), ...Object.keys(doc.cats).map(catPath)];
  for (const key of Object.keys(doc.cats)) {
    const tl = timelineFrom(doc, key);
    const seen = new Set();
    for (const h of tl.holders) if (h && !seen.has(h.id)) { seen.add(h.id); urls.push(sentencePath(key, h.id)); }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${ORIGIN}${esc(u)}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`;
}
