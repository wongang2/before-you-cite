# 인용 전에 (Before You Cite)

**뉴스레터 편집자가 AI 답을 인용할 때, 그 답이 근거로 든 글에 글쓴이가 적어 둔 수수료·협찬 문구를 각주로 붙여 함께 복사합니다.**

배포 주소: https://before-you-cite.pages.dev · 출처: GenRank.com

## 실행 방법

```bash
git clone https://github.com/wongang2/before-you-cite && cd before-you-cite
npm install
npm test                                              # 테스트 172건
export GENRANK_API_KEY='본인 키'
echo "GENRANK_API_KEY=$GENRANK_API_KEY" > .dev.vars     # git에 올라가지 않는 파일
npx wrangler dev                                      # 첫 화면과 미리 만든 각주를 볼 수 있습니다.
```

저장소에는 첫 화면의 질문 12개에 대한 각주만 들어 있습니다. 다른 질문도 찾고, 순위 문장을 붙이는 화면(`/rank`)도 보려면 목록과 기록을 한 번 만들어 넣습니다. 대회에 등록한 계정의 분당 30건 한도에 맞춰 천천히 받습니다. 등록하지 않은 계정이나 일요일에는 한도가 더 낮아 중간에 멈출 수 있습니다.

```bash
node scripts/seed-questions.mjs > questions.json      # 다른 질문을 찾을 때 쓰는 목록, 약 1분
npx wrangler kv key put questions:v1 --path questions.json --binding CACHE --local
node scripts/seed-ledger.mjs > ledger.json            # 1위 기록, 약 3분 30초
npx wrangler kv key put ledger:v2 --path ledger.json --binding CACHE --local
```

키는 https://www.genrank.com/api-key 에서 무료로 발급받습니다. 저장소에는 키가 없습니다.

## 쓴 GenRank.com API 경로

서비스가 돌 때는 서버의 파일 하나(`src/genrank.js`)만 GenRank.com API를 부르고, 브라우저는 부르지 않습니다.

| 엔드포인트 | 쓰는 곳 |
|---|---|
| `GET /questions/{slug}/results` | **각주의 바탕.** 질문 하나에 대한 AI 서비스별 답 전문, 답이 이름을 댄 상품(`entities`), 답이 근거로 든 글 주소(`citations`) |
| `GET /categories/{key}/questions` | 질문 찾기 목록(전국 질문 4,017개), 무작위 표본 뽑기 |
| `GET /categories` | 분야 검색, 새 에디션의 1위 덧붙이기 |
| `GET /categories/{key}/rankings` | 순위 문장 판정, 새 에디션이 열렸는지 확인 |
| `GET /categories/{key}/history` | 에디션마다의 1위와 점수 차 |
| `GET /categories/{key}/matrix` · `/citations` | 「가장 많이 추천」「모든 AI가」 판정, 인용 도메인 |
| `GET /entities/search` · `/entities/{id}/overview` · `/methodology` | 이름 맞추기, 순위표 밖 이름, 계산 방법 예고 |

## 느리거나 비었을 때

그 자리에서 각주를 만드는 데 3초가 넘으면 글을 열어 보고 있다고 화면에 알립니다. 순위 문장 확인이 2.5초를 넘으면 「응답이 늦어지고 있습니다」를 보여 줍니다. 맞는 질문이 없거나, 요청이 몰리거나, GenRank.com이 응답하지 않으면 그 까닭을 화면에 적습니다.

## 첫 화면

| 휴대폰 첫 화면 (390px) | 다른 질문 | 그 자리에서 만든 각주 | 문구를 못 찾은 답 |
|---|---|---|---|
| ![첫 화면](docs/home.png) | ![질문](docs/question.png) | ![즉석](docs/live.png) | ![문구 없음](docs/clear.png) |

![넓은 화면 (1280px). 왼쪽에서 고르고 오른쪽 종이에서 복사](docs/desktop.png)

그림과 아래 예시는 2026년 12월 27일 에디션 기준입니다. 새 에디션이 나오면 배포 화면의 문장과 각주는 달라질 수 있습니다.

## 무엇을 찾았나

블로그 글에 「이 글에는 쇼핑 커넥트 상품이 포함되어 있으며, 상품 판매 시 크리에이터는 수수료를 받습니다」라고 적혀 있어도, 그 글을 근거로 든 AI 답에는 이 말이 대개 없습니다.

**무작위로 뽑은 제품 추천 질문 146개에서, 근거로 든 글을 확인한 AI 답 688건 가운데 252건(37%)이 수수료나 협찬을 스스로 밝힌 글을 근거로 들었습니다.** 서비스 추천 질문 68개에서는 362건 가운데 37건(10%)입니다.

**그 252건 가운데 참고한 글에 제휴나 광고 글이 섞였다고 독자에게 알린 답은 27건이고, 모두 Claude의 답입니다.** 나머지 다섯 서비스의 답 169건에서는 그런 말을 찾지 못했습니다.

| AI 서비스 | 제품 추천: 수수료·협찬을 밝힌 글을 근거로 든 답 | 그중 스스로 알린 답 | 서비스 추천 |
|---|---|---|---|
| Claude Haiku 5.5 | 140건 중 83건 | 27건 | 66건 중 14건 |
| 네이버 AI 브리핑 | 146건 중 83건 | 0건 | 68건 중 6건 |
| 구글 AI 개요 | 121건 중 43건 | 0건 | 62건 중 10건 |
| Gemini 3.5 Flash Lite | 136건 중 37건 | 0건 | 68건 중 4건 |
| GPT-6 Luna | 136건 중 5건 | 0건 | 48건 중 1건 |
| 네이버 AI 탭 | 9건 중 1건 | 0건 | 50건 중 2건 |

한 주만의 값인지 보려고 두 주를 나란히 셌습니다. 같은 질문, 같은 규칙입니다.

| 제품 추천 | 12월 20일 주 | 12월 27일 주 |
|---|---|---|
| 수수료·협찬을 밝힌 글을 근거로 든 답 | 701건 중 286건(41%) | 688건 중 252건(37%) |
| 그중 스스로 알린 답(모두 Claude) | 22건 | 27건 |

첫 번째 표에는 2026년 12월 27일 에디션의 답을 센 결과를 담았습니다. 답은 GenRank.com API에서, 표시 문구는 그 답이 댄 주소의 본문에서 읽었습니다.
표시가 있다고 해서 그 글이 거짓이라는 뜻은 아닙니다. 글쓴이는 스스로 밝혔지만, AI 답 대부분에는 그 말이 없습니다.
뽑은 방법, 읽지 못한 글의 수, 한계는 [docs/findings.md](docs/findings.md)에 있습니다.

## 누가, 언제 쓰나요

금요일 밤, 생활 뉴스레터를 쓰는 편집자가 「모니터암은 AI가 이걸 추천하더라」는 한 줄을 넣으려고 합니다.
AI 답을 복사하면 근거가 된 글의 광고 표시는 따라오지 않습니다. 확인하려면 답이 근거로 든 글(12월 27일 주에는 제품 추천 답 하나가 근거로 든 글이 평균 5개를 넘습니다)을 하나씩 열어 표시를 찾아야 합니다.
「인용 전에」에서는 질문을 고르고 「각주까지 복사」를 누르면 끝입니다. 붙여 넣으면 인용문, AI 서비스 이름, 측정 주, 각주, 원문 링크가 한 번에 들어갑니다. 휴대폰에서는 「보내기」로 메모나 메일 앱에 바로 넘깁니다.

```text
「가성비 제품의 경우, 필립스 TAT1300과 같이 1만 원대에서 멀티포인트나 ENC 기능을 제공하는 모델도 있습니다.」 ¹ ² ³
네이버 AI 브리핑 · 측정 주 2026년 12월 27일

¹ 이 답이 근거로 든 글 「무선이어폰 추천해주세요」에 적힌 말: "파트너스의 일환으로 일정 수수료를 지급받습니다." https://…
² 이 답이 근거로 든 글 「로즈셀사 세라믹스 MK2 리뷰, 해상력 좋은 가성비 LDAC 노캔 무선이어폰 추천」에 적힌 말: "이 글은 더윈마케팅으로부터 제품을 지원받아 직접 사용해 보고 작성한 후기입니다." https://…
(각주 3은 여기서 줄였습니다)
그 밖에 같은 표시가 있는 글이 1개 더 있습니다. 각주는 이 답 전체가 근거로 든 글을 가리킵니다. 인용한 상품이 협찬받았다는 뜻은 아닙니다.

질문: https://www.genrank.com/ko-kr/q/electronics-audio-best-general
출처: GenRank.com
```

각주 2의 글은 필립스 제품이 아닌 다른 이어폰의 후기입니다. 그래서 각주가 붙으면 각주가 답 전체의 근거 글을 가리킨다는 말을 화면과 복사한 글에 함께 적습니다.

**다시 여는 이유.** 새 측정 결과가 나오면 AI 답이 근거로 드는 글이 달라질 수 있습니다. 인용문을 문장함에 넣어 두면, 새 측정 주의 결과가 나왔을 때 답이 새로 근거로 든 글이 몇 개인지 알려 줍니다. 저장은 그 기기에만 하고 가입은 없습니다.

## 흔한 형식과 다른 점

| 이미 많은 형식 | 「인용 전에」 |
|---|---|
| 순위를 표나 차트로 다시 보여 줌 | 순위가 첫 화면에 없습니다. 결과물은 편집자가 자기 글에 붙이는 **인용문과 각주**입니다 |
| 브랜드를 넣으면 언급률과 인용 출처를 점검 | 브랜드가 아니라 **질문**에서 시작해 답에서 옮겨 적을 문장을 뽑고, 출처의 이름이 아니라 **출처 본문에 적힌 한 문장**을 가져옵니다 |
| AI끼리 추천이 같은지 비교 | 각주 화면에서는 추천이 같은지 따지지 않습니다. AI 서비스마다 답이 근거로 든 글을 열어, 수수료나 협찬을 밝힌 글의 수와 거기 적힌 문장을 보여 줍니다 |
| 챗봇이나 검색창 | 서비스가 돌 때 언어 모델을 부르지 않습니다. 낱말 규칙과 원문만 씁니다 |

GenRank.com 자료에는 답이 근거로 든 글의 주소까지만 있습니다. 「인용 전에」는 그 주소를 열어 본문을 읽고, 편집자가 인용문과 각주를 함께 복사해 자기 글에 붙여 넣을 수 있게 합니다.

## 화면

디자인은 교정지에서 가져왔습니다. 바탕은 종이색, 글씨는 먹색입니다. 첫 화면에서 **빨간색은 각주와 각주 수에만** 씁니다.

| 정한 것 | 값 |
|---|---|
| 색 | 종이 `#fbfaf7`, 먹 `#17130f`, 빨간 연필 `#cf2417`, 흐린 먹 `#6a635a` |
| 글꼴 | 글에 실릴 문장은 나눔명조, 안내와 단추는 기기의 기본 고딕 |
| 휴대폰 (한 단) | 제목 → 질문 고르기 → 인용문과 각주 → 복사 단추. 390×844에서 첫 화면은 여기까지 스크롤 없이 보입니다 |
| 넓은 화면 (960px부터 두 단) | 왼쪽에서 고르고 오른쪽 종이에서 읽고 복사 |
| 움직임 | 각주 번호가 하나씩 적힙니다. 「동작 줄이기」 설정이면 움직이지 않습니다 |

배치는 [`public/style.css`](public/style.css) 하나에 있습니다. 기본이 휴대폰 한 단이고, 960px부터 두 단으로 바뀝니다.

```css
.sheet  { background: #fff; border: 1px solid var(--rule); border-top: 3px solid var(--ink); padding: 12px 16px 10px; }
.quote  { font: 700 17px/1.65 var(--serif); }                 /* 글에 실릴 문장: 나눔명조 */
.notes  { font-size: 13.5px; line-height: 1.6; color: var(--red); }  /* 빨간색은 각주에만 */
.tabs a { min-height: 44px; }                                 /* 엄지로 누르는 높이 */
@media (min-width: 960px) {
  .wide section:not(.hero) { display: grid; grid-template-columns: 5fr 6fr; column-gap: 64px; }
  .wide section.ask:not(.hero) > * { grid-column: 1; }        /* 왼쪽에서 고르고 */
  .wide section.ask:not(.hero) > #note { grid-column: 2; grid-row: 1 / span 9; }  /* 오른쪽 종이에서 복사 */
}
```

배포본을 폭마다 잰 결과입니다. 전체 표는 [docs/mobile-check.md](docs/mobile-check.md)에, 화면을 이렇게 정한 이유는 [docs/design.md](docs/design.md)에 있습니다. 브라우저에서 화면 크기를 바꿔 가며 쟀고 실제 휴대폰에서 잰 값은 아닙니다.

| 화면 (320·360·390·430·768·1280px) | 가로 넘침 | 높이 44px 미만인 단추와 메뉴(글 속 링크 제외) | 대비 4.5 미만 | 가장 작은 글자 |
|---|---|---|---|---|
| 첫 화면 | 0px | 0개 | 0개 | 13px |
| 질문 | 0px | 0개 | 0개 | 13px |
| 그 자리에서 만든 질문 | 0px | 0개 | 0개 | 13px |
| 순위 문장 | 0px | 0개 | 0개 | 12px |
| 분야 | 0px | 0개 | 0개 | 12px |
| 분야 목록 | 0px | 0개 | 0개 | 13px |
| 세는 법 | 0px | 0개 | 0개 | 13.5px |
| 견본 글 | 0px | 0개 | 0개 | 14px |

| 느리거나 비었을 때 | 화면에 나오는 말 |
|---|---|
| 새 각주를 만드는 중 | 「글 23개를 열어 보고 있습니다.」처럼 글의 수를 적습니다 |
| 매주 재지 않는 질문 | 「이 질문은 매주 재지 않습니다. 가장 최근 답은 2026년 10월 25일 주에 나왔습니다.」 |
| 글이 열리지 않음 | 「열지 못한 글 2개」 |
| 문구가 없음 | 「이 답이 근거로 든 글 7개를 열어 봤지만 수수료나 협찬을 밝힌 문구를 찾지 못했습니다. 문구를 적지 않은 글일 수도 있습니다.」 |
| 조회 한도 | 조회가 막힌 이유와 언제 다시 열면 되는지 적습니다(`src/messages.js`) |
| 없는 질문 | 404 안내와 첫 화면 링크 |

## 주소와 검색 노출

첫 HTML에 인용문과 각주가 모두 들어 있어 스크립트 없이도 읽힙니다. noindex와 robots 차단이 없습니다.

| 주소 | 제목 | 공유 그림 |
|---|---|---|
| `/` | AI 답에 붙이는 각주 (「질문 고르기」에 12개, 그중 8개는 질문별 주소와 GenRank.com 원문 링크도 첫 HTML에 있음) | 인용문과 각주를 그린 그림 |
| `/q/질문` (사이트맵에 254개) | 「질문」 AI 답과 각주 | **질문마다 다른 그림** `/og/q/질문.jpg` |
| `/c/분야`, `/s/분야/이름` | 분야와 이름마다 다름 | 분야마다 다른 그림 |
| `/method` | 세는 법 | 기본 그림 |

질문 화면을 만들 때 서버의 `notePage()`(`src/notepages.js`)가 질문마다 제목, 설명, 대표 주소, 공유 그림을 따로 넣습니다.

```js
return layout({
  title: `「${note.text}」 AI 답과 각주 | 인용 전에`,
  description: `「${note.text}」에 대한 AI 답 ${note.answers.length}개. 수수료·협찬을 밝힌 글을 근거로 든 답은 ${n}개입니다. 측정 주 ${labelDate(note.week)}.`,
  path: notePath(note.slug),                                  // <link rel="canonical">, og:url
  og: drawn ? `/og/q/${note.slug}.jpg` : undefined,           // 질문마다 다른 1200×630 그림
  body, wide: true });
```

![질문마다 다른 공유 그림](public/og/q/office-desk-best-general-3.jpg)

모든 답에는 그 답이 나온 GenRank.com 질문 페이지 링크와 측정 주가 붙습니다. 첫 화면의 질문 목록에는 줄마다 그 질문의 GenRank.com 원문 링크가, 각주에는 근거 글 링크가 붙습니다.

## 각주를 만드는 순서

1. **답 받기.** GenRank API에 질문 하나의 결과를 한 번 요청합니다. 같은 주에는 저장해 둔 각주 노트를 씁니다.
2. **인용문 고르기.** 40~140자의 완전한 문장 가운데, 그 답에 나온 상품 이름이 들어 있는 문장을 먼저 고릅니다(`src/notes.js`). 그런 문장이 없으면 다른 완전한 문장을 고릅니다.
3. **글 열기.** 답이 근거로 든 글을 36개까지, 동시에 6개씩, 9초 안에 엽니다. 주요 쇼핑몰, 영상, 소셜 미디어, 카페는 열지 않고(`src/disclosure.js`), 제조사 누리집의 상품 페이지는 열 수 있습니다.
4. **문구 찾기.** 한 문장 안에 「무엇을 받았는지」와 「받았다는 말」이 함께 있어야 합니다. 「받지 않았다」는 문장은 뺍니다(`src/disclosure.js`, 테스트 28건).
5. **네 가지로 나눠 적기.** 문구를 찾은 글, 열어 봤지만 문구를 찾지 못한 글, 열지 못한 글, 열지 않은 글. 문구를 찾지 못한 글을 「광고가 아닌 글」이라고 적지 않습니다. AI 답이 참고한 글에 제휴 글이 섞였다고 스스로 알렸으면 그 사실도 적습니다.

배포본에는 질문 254개의 각주를 미리 만들어 두었습니다. 저장소에는 그중 첫 화면의 「질문 고르기」에 나오는 12개만 넣었고, 나머지는 `scripts/build-notes.mjs`로 만듭니다. 그 밖의 질문도 「다른 질문 찾기」에서 고르면 그 자리에서 만들고 30일 동안 저장합니다. 그사이 새 에디션이 나오면 다시 만듭니다. 배포본에서 미리 만들지 않은 질문 셋을 열어 보니 각주가 표시되기까지 처음에는 6~7초, 다시 열 때는 1초 이내가 걸렸습니다.

## 써 보는 순서

1. [첫 화면](https://before-you-cite.pages.dev)에서 「각주까지 복사」를 누르고 메모장에 붙여 넣습니다.
2. 「다른 AI의 답」에서 다른 서비스를 누릅니다. 빨간 숫자는 표시가 있는 글의 수입니다.
3. 「다른 질문 찾기」에 `매트리스`를 넣고 「열면 그 자리에서 각주를 만듭니다」라고 적힌 질문을 엽니다.
4. [세는 법](https://before-you-cite.pages.dev/method)에서 위 숫자를 어떻게 셌는지 봅니다.

## 순위 문장 붙이기

[/rank](https://before-you-cite.pages.dev/rank)에서는 「AI 추천 1위」 문장을 그림으로 만들어 글에 붙입니다. 글을 보낸 뒤 1위가 바뀌었을 때 독자가 그림을 새로 불러오면 옛 이름에 빨간 줄이 그어져 보입니다. 그림을 미리 저장하는 메일 앱에서는 예전 그림이 남을 수 있습니다. 「내내 1위」「모든 AI가」 같은 문장을 순위 기록과 맞춰 보는 칸도 여기에 있습니다. 붙인 글 견본은 [/example](https://before-you-cite.pages.dev/example)입니다.

## English

> Before You Cite adds footnotes to quotes from AI answers. In our random sample, 252 of 688 AI product answers whose cited articles we checked rested on at least one article with a disclosure such as "I earn a commission", and only 27 of those told readers so (measured week of Dec 27, 2026; 286 of 701 and 22 the week before). This tool opens the cited articles, finds the sentence the author wrote, and copies it together with the quote. AI answers and citations: GenRank.com.

## 매주 갱신

에디션은 일요일에 바뀝니다. 새 에디션이 나온 뒤 미리 만든 질문을 처음 열면 지난 노트를 측정 주와 함께 바로 보여 주고, 새 답으로 만든 노트는 뒤에서 준비해 다음에 열 때 보여 줍니다. 첫 화면도 같은 방식으로 새 주의 노트로 바뀝니다. 새 노트를 만들지 못하면 지난 노트를 그대로 둡니다. 37% 같은 집계는 12월 27일 주에 잰 값이고, 화면에도 측정 주를 적습니다. 호출 예산, 429 처리, 저장 규칙은 [docs/limits.md](docs/limits.md)에 있습니다.

## 배포와 구조

```bash
npm run deploy         # Worker
npm run deploy:pages   # Pages (dist-pages를 만들고 올림)
```

서버 환경 변수 `GENRANK_API_KEY`는 `wrangler secret put`으로 넣습니다. 파일마다 하는 일은 [docs/structure.md](docs/structure.md)에 있습니다.

## AI 도구 사용

| 단계 | 쓴 도구 | 쓴 범위 |
|---|---|---|
| 기획 | OpenAI GPT(Codex), Google Gemini, Anthropic Claude | 누가 쓸지와 어떤 방향으로 만들지에 대해 의견을 따로 받아 비교했습니다. 지금의 각주 형식은 GPT의 제안입니다 |
| 제작 | Anthropic Claude Code(Claude Sonnet 5.5·5.6, Claude Opus 5.5·5.6) | 문구 규칙, 서버, 화면, 테스트, 배포 설정, 이 README |
| 검증 | Anthropic Claude Opus 5.5·5.6, OpenAI GPT(Codex), Google Gemini | 찾은 문구 48건을 원문 문장과 대조해 48건 모두 실제 수수료·협찬 표시임을 확인했고, 12월 27일 주에 처음 찾은 문구에서 무작위로 고른 48건도 모두 실제 표시였습니다(제작에 쓴 Claude가 읽음). 제출 설명이 공모 규정에 맞는지 살폈습니다 |

서비스가 돌 때는 언어 모델을 부르지 않습니다.

남의 코드: 배포되는 코드에 외부 라이브러리가 없습니다. 글꼴은 나눔명조·나눔손글씨 펜·나눔고딕(SIL OFL)입니다. 개발·배포에는 wrangler(MIT·Apache-2.0)와 esbuild(MIT)를, PNG용 글자 모음에는 Python과 Pillow(MIT-CMU)를 썼습니다.

## 출처와 이용 조건

AI 답, 측정 주, 인용 주소, 순위의 출처는 GenRank.com입니다. 각주 문구의 출처는 각주마다 링크한 글입니다. 각주 노트에는 답에서 뽑은 한 문장, 글 제목, 주소, 문구만 저장하고 답 전문과 글 본문은 저장하지 않습니다. 그 밖에 질문 찾기 목록과 분야별 1위 기록을 서버에 저장합니다. GenRank.com 질문 목록 전체는 GitHub 저장소에도 공개 주소에도 올리지 않습니다.
GenRank.com은 주식회사 어크로스가 운영하며, 이 프로젝트는 GenRank.com이 추천·보증하는 서비스가 아닙니다.

License: MIT (이 저장소의 코드에 적용합니다. AI 답과 순위의 출처는 GenRank.com이고, 각주 문구는 링크한 각 글에서 옮겼습니다)
