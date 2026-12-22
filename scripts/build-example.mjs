// 붙인 글 견본(public/example.html)을 만든다. 글은 고정이고, 그림 주소만 /live/ 를 가리켜 새 에디션마다 저절로 바뀐다.
// 쓰는 법: node scripts/build-example.mjs ledger.json
import { readFile, writeFile } from 'node:fs/promises';
import { timelineFrom } from '../src/ledger.js';
import { embedHtml } from '../src/live.js';
import { ORIGIN } from '../src/pages.js';
import { shortDate } from '../src/format.js';

const doc = JSON.parse(await readFile(process.argv[2], 'utf8'));
const first = doc.weeks[0].week_start;
const embed = (key) => {
  const tl = timelineFrom(doc, key);
  return embedHtml(ORIGIN, tl, tl.holders[0], first);
};
const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>붙인 글 견본: 1위 문장만 스스로 고쳐지는 뉴스레터 | 인용 전에</title>
<meta name="description" content="「인용 전에」의 그림 세 장을 붙인 견본 글입니다. 글은 그대로 두고 1위 문장만 새 에디션에 맞춰 고쳐집니다.">
<link rel="canonical" href="${ORIGIN}/example">
<meta property="og:title" content="붙인 글 견본 | 인용 전에">
<meta property="og:description" content="글은 그대로 두고 1위 문장만 고쳐집니다.">
<meta property="og:image" content="${ORIGIN}/og/default.jpg">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<style>
body { margin: 0; background: #fff; color: #17130f; font: 17px/1.75 -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif; word-break: keep-all; }
main { max-width: 520px; margin: 0 auto; padding: 24px 20px 56px; }
h1 { font-size: 25px; line-height: 1.45; margin: 6px 0 20px; }
p { margin: 0 0 16px; }
.by { font-size: 14px; color: #6a635a; margin: 0; }
.tip { font-size: 14px; color: #6a635a; border-top: 1px solid #d8d2c7; padding-top: 16px; margin-top: 32px; }
a { color: inherit; text-underline-offset: 3px; }
img { display: block; margin: 0 0 22px; }
</style>
</head>
<body>
<main>
<p class="by">뉴스레터 견본</p>
<h1>이사하는 달에 챙길 세 가지</h1>
<p>침대부터 정하면 나머지 가구 자리가 잡힙니다. AI 추천 순위에서 매트리스 1위를 옮겨 적습니다.</p>
${embed('products-home-mattresses')}
<p>큰 가구는 한 곳에서 고르면 배송 날을 맞추기 쉽습니다.</p>
${embed('products-home-furniture')}
<p>가전은 배송이 밀릴 수 있어 먼저 주문합니다.</p>
${embed('products-home-appliances-small')}
<p class="tip">견본 글입니다. 세 문장 모두 ${shortDate(first)} 에디션의 1위로 적었고, 지금 보이는 그림은 가장 최근 에디션으로 다시 그린 것입니다. 순위는 AI 답변에 나온 이름으로 매긴 것이고 품질이나 판매 순위가 아닙니다. 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> · <a href="/rank#paste">내 글에 붙이기</a></p>
</main>
</body>
</html>
`;
await writeFile(new URL('../public/example.html', import.meta.url), html);
