# 인용 전에 (Before You Cite) 1.3

**매주 뉴스레터에 「AI 추천 1위」를 인용하는 편집자가 문장을 그림으로 붙이면, 글을 보낸 뒤 1위가 바뀌어도 그림을 새로 불러올 때 고쳐진 문장이 보입니다.**

- 배포 주소: https://before-you-cite.pages.dev
- 붙인 글 견본: https://before-you-cite.pages.dev/example
- 출처: GenRank.com (모든 화면 아래에 항상 표시됩니다)
- GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작

| 첫 화면 (390px) | 붙일 문장 고르기 | 붙인 글 | 문장 판정 |
|---|---|---|---|
| ![첫 화면](docs/home.png) | ![붙이기](docs/paste.png) | ![붙인 글](docs/example.png) | ![문장 판정](docs/result.png) |

![넓은 화면 (1280px)](docs/desktop.png)

> Paste one line of HTML into a newsletter or a blog post. The sentence "No. 1 in AI answers" is an image that the server redraws from the latest weekly GenRank.com edition each time it is requested: when the top spot changes, the old name is struck out in red and the new one is written next to it, with the edition date. Source: GenRank.com.

## 붙이는 한 줄

```html
<a href="https://before-you-cite.pages.dev/s/분야/이름?d=2026-12-20"><img src="https://before-you-cite.pages.dev/live/분야/이름.png?d=2026-12-20" alt="… GenRank.com 1위(2026년 12월 20일 에디션). 출처: GenRank.com" width="420"></a>
```

- `d`에는 글에서 인용한 에디션의 날짜를 넣습니다. 그 뒤 1위가 바뀌면 옛 이름에 빨간 줄을 긋고 지금 이름을 적습니다(`src/live.js`).
- 그림이 안 보이는 곳에서는 `alt`의 날짜가 든 문장이 읽힙니다. 인용할 때의 에디션 날짜가 들어 있어, 나중에 읽어도 언제의 순위인지 알 수 있습니다.
- 그림에는 분야, 이름, 에디션 날짜, 출처를 함께 적습니다. 1위를 표시하는 방법은 GenRank.com의 [1위 표시 사용 규칙](https://www.genrank.com/mark)을 따랐습니다. 1위 기록이 없는 이름으로 요청하면 서버가 그림 대신 404를 돌려줍니다.
- 서버는 저장해 둔 1위 기록으로 그림을 그립니다. 새 에디션이 나온 뒤 처음 들어온 요청이 그림 한 장을 불러오는 것이어도 그때 기록을 갱신하므로, 아무도 사이트를 열지 않은 주에도 그림은 새 순위로 바뀝니다(`test/v13.test.js`). 누가 그림을 열었는지는 저장하지 않습니다.
- 한계: 그림을 막거나 미리 저장하는 메일 앱에서는 `alt` 문장이나 예전 그림이 보일 수 있습니다. 각 메일 앱이 그림을 언제 다시 받아 오는지는 아직 확인하지 못했습니다.

## 기록에서 찾은 사실

**2위와 점수 차가 5% 미만이던 1위는 91번 가운데 45번, 바로 다음 에디션에 바뀌었습니다.** 점수 차가 5% 이상이던 1위는 629번 가운데 57번만 바뀌었습니다.

| 1위와 2위의 점수 차 | 다음 에디션에 1위가 바뀜 | 계산 방법이 바뀌지 않은 경우만 셈 |
|---|---|---|
| 5% 미만 | 91번 중 45번 (49.5%) | 27번 중 14번 (51.9%) |
| 5% 이상 10% 미만 | 106번 중 30번 (28.3%) | 39번 중 13번 (33.3%) |
| 10% 이상 20% 미만 | 191번 중 16번 (8.4%) | 74번 중 6번 (8.1%) |
| 20% 이상 | 332번 중 11번 (3.3%) | 130번 중 0번 |

점수 차는 (1위 점수 − 2위 점수) ÷ 1위 점수이고, 같은 분야·같은 에디션 안에서만 계산했습니다. 2026년 10월 25일부터 12월 20일까지 나온 에디션 9개에서 이웃한 두 에디션을 비교해(90개 분야 × 8번 = 720번), 1위가 바뀐 횟수를 셌습니다. 5%는 우리가 정한 기준이라 다른 구간의 결과도 함께 적었습니다. 이 수치는 과거에 1위가 바뀐 비율이고, 다음 1위를 예측하는 확률이 아닙니다. 첫 화면에서는 현재 1위와 2위의 점수 차가 작은 분야를 보여 주고, 새 에디션마다 그 가운데 1위가 바뀐 분야가 몇 개인지 다시 셉니다.

- 90개 분야 가운데 46개 분야는 12월 20일의 1위가 10월 25일의 1위와 다릅니다. 10월 25일에서 11월 1일로 넘어갈 때 이미 26개 분야의 1위가 바뀌었습니다. 같은 때 계산 방법도 4.0에서 4.2로 바뀌었습니다.
- 매트리스는 두 날 모두 템퍼가 1위였지만 그사이 1위가 다섯 번 바뀌었습니다.

전체 표는 [docs/findings.md](docs/findings.md)에 있습니다. `node scripts/findings.mjs ledger.json`으로 다시 셀 수 있고, 화면의 [세는 법](https://before-you-cite.pages.dev/method)은 새 에디션이 나올 때마다 다시 집계한 결과를 보여 줍니다.

## 화면을 이렇게 정한 이유

교정지에서 가져왔습니다. 종이색 바탕에 먹색 글씨를 쓰고, 1위가 바뀌었거나 문장을 고쳐야 하는 곳에만 빨간색을 씁니다.

| 정한 것 | 값 | 이유 |
|---|---|---|
| 색 | 종이 `#fbfaf7`, 먹 `#17130f`, 빨간 연필 `#cf2417`, 흐린 먹 `#6a635a`, 줄 그은 이름 `#6f675d` | 고친 자리만 눈에 띄게 표시. 글자 대비는 모두 4.5 이상 |
| 글꼴 | 제목과 인용하는 문장은 나눔명조, 설명과 단추는 기기 고딕. 문장 주소(`/s/`)의 빨간 메모만 나눔손글씨 펜 | 「글에 실린 문장」과 「도구의 말」을 글꼴로 구분 |
| 글자 크기 | 제목 28~44px, 붙이는 문장 21~27px, 본문 16~17px, 가장 작은 글자 12px | 폭에 따라 `clamp()`로 바뀜 |
| 여백과 구분 | 좌우 20px, 구역 34px(720px부터 46px), 상자 대신 1px 줄 | 카드 격자를 쓰지 않음. 흰 상자는 견본 글 하나뿐 |
| 휴대폰 첫 화면 순서 | 한 줄 설명 → 붙이기 단추 → 보낸 글 견본 → 연 날 고르는 띠 | 설명을 읽지 않아도 문장이 고쳐지는 것을 먼저 봄 |
| 누르는 곳 | 높이 44px 이상. 띠는 엄지로 끌 수 있음 | `public/style.css`의 `.cells`, `.act`, `.ones` |
| 넓은 화면 (960px부터) | 왼쪽 제목, 오른쪽 내용의 두 단(5:6), 최대 1,080px | `public/style.css` 끝의 `@media (min-width: 960px)` |
| 움직임 | 화면을 열면 견본 글이 한 번 재생됨. 에디션 하나에 0.9초씩 보여 주고, 손대면 멈춤 | 「동작 줄이기」 설정이면 움직이지 않음 |

배포본을 320·360·390·430·768·1280px 폭으로 재면 여섯 폭 모두 가로 넘침 0px, 높이 44px 미만인 누르는 곳 0개, 대비 4.5 미만 0개, 줄 밖으로 나온 글자 0개입니다. 결과는 [docs/mobile-check.md](docs/mobile-check.md)에 있고, 재는 함수는 `scripts/check-screen.js`에 있습니다. 브라우저에서 화면 폭을 바꿔 가며 측정했고, 실제 휴대폰으로 잰 값은 아닙니다.

## 누가, 언제 쓰나요

매주 생활·문화 뉴스레터를 발행하는 편집자가, 「AI가 꼽은 1위」 같은 문장을 글에 넣을 때 씁니다.
지금은 GenRank.com 순위를 옮겨 적고 나면, 보낸 글의 순위가 아직 맞는지 글마다 다시 찾아봐야 합니다.
「인용 전에」로 순위 문장을 붙이면 그림을 새로 불러올 때 지난 글의 문장도 고쳐져 보이고, 편집자는 일요일마다 달력에서 바뀐 문장만 확인합니다.

## 하는 일

1. **붙이기.** 분야를 고르고 「붙일 HTML 복사」를 누릅니다. PNG와 SVG 두 가지가 있습니다(`/live/분야/이름.png`, `.svg`).
2. **보낸 글 견본.** 첫 화면에서 독자가 글을 연 날을 고르면 그날 보였을 문장이 나옵니다.
3. **근소한 1위.** 2위와 점수 차가 5% 미만인 분야를 새 에디션마다 다시 보여 줍니다.
4. **문장함과 달력**(`/calendar.ics`)**.** 넣어 둔 문장이 고쳐지면 일요일 일정에 적힙니다. 가입하지 않아도 됩니다. 문장함의 분야와 이름은 구독 주소에 담겨 달력 앱이 서버에 요청할 때 함께 전달됩니다.
5. **문장 맞춰 보기.** 문장을 붙여 넣으면 낱말 규칙(LLM 없음)으로 여섯 표현을 찾아 판정하고, 날짜가 들어간 고친 문장을 줍니다.
6. **주소.** 분야마다 `/c/분야`, 문장마다 `/s/분야/이름`이 있고 제목·설명·공유 그림이 서로 다릅니다. 서버가 첫 HTML에 내용을 넣습니다.

| 표현 | 판정에 쓰는 GenRank 값 | 판정 |
|---|---|---|
| 「내내」「8주 연속」 | history에 기록된 에디션별 1위 | 이어지지 않았으면 사실과 다름. 실제로 이어진 구간으로 고침 |
| 「1위」「○위」 | rankings `rank`, `week_start` | 카테고리·에디션이 빠졌으면 고침, 순위가 다르면 사실과 다름, 지난 에디션이면 과거형 |
| 「올랐다」 | rankings `previous_rank`, history `methodology_version` | 비교값이 없으면 변동 문장을 주지 않음, 계산 방법이 바뀌었으면 그 사실을 붙임 |
| 「가장 많이 추천」 | matrix `total.mentions`·`trials` | 언급 최다이면 숫자를 붙여 살림, 아니면 지수 순위로 고침 |
| 「모든 AI가」 | matrix `cells[]` | 모두에서 언급돼도 비율이 낮으면 고침 |
| 「가장 인기」「판매 1위」 | 이 말을 뒷받침하는 값은 없음. 대신 쓸 문장에는 matrix·rankings 값을 사용 | 판매·품질 순위가 아니라고 알리고, 언급 횟수나 순위 문장으로 고침 |

이 서비스는 GenRank.com의 「1위 표시 사용 규칙」과 이용약관 3조(출처 표기, 왜곡·보증 인상 금지)를 바탕으로 정한 자체 규칙으로 판정합니다. 판정 결과는 GenRank.com의 판단이나 보증이 아니며, 화면에도 같은 말이 항상 적혀 있습니다.
1위가 바뀐 이유가 AI 답변인지 계산 방법인지는 나누어 말하지 않습니다. 계산 방법 버전이 바뀐 에디션은 띠에 점으로 표시합니다.

## 매주 다시 맞추는 방법

- 90개 분야의 에디션별 1위를 KV 한 벌(장부)에 둡니다. 저장소에는 분야 키(`src/tracked.js`)만 있고 순위 값은 없습니다.
- 일요일에 새 에디션이 나올 때가 되면, 첫 요청(화면, 그림, 달력 모두)이 들어올 때 순위표 한 건으로 새 에디션이 열렸는지와 계산 방법 버전을 확인합니다. 열렸으면 분야 목록 한 건(`/categories`)을 읽습니다. 이 응답에는 분야마다 상위 3개 항목의 이름과 점수가 있습니다. 서버는 이 값으로 90개 분야의 1위 이름과 1·2위 점수 차를 장부에 덧붙입니다. **장부를 갱신하는 데 필요한 GenRank 호출은 두 건입니다.** 아직 새 에디션이 열리지 않았으면 30분에 한 건씩만 다시 확인합니다. 문장 판정과 출처 조회는 필요한 API를 따로 부릅니다.
- 붙인 그림·화면·분야 쪽·문장 주소·달력 요청은 이 장부의 값으로 처리하므로 방문이 몰려도 호출이 늘지 않습니다.

## 써 보는 순서

1. [첫 화면](https://before-you-cite.pages.dev)이 열리면 견본 글의 문장이 에디션을 따라 바뀝니다. 띠에서 11.1, 11.8, 11.29를 눌러 봅니다.
2. 「어느 1위를 붙일까요」에서 가구를 고르고 「붙일 HTML 복사」를 누릅니다.
3. [붙인 글 견본](https://before-you-cite.pages.dev/example)을 엽니다. 세 문장 모두 10월 25일의 1위로 적었고, 바뀐 문장에만 빨간 줄이 있습니다.
4. 「내 문장 맞춰 보기」에 `템퍼는 8주 연속 매트리스 1위`를 넣고 「맞춰 보기」를 누릅니다.

## 쓰는 GenRank API

서버(Cloudflare Worker)의 함수 하나(`src/genrank.js`)만 GenRank를 부릅니다. 브라우저는 부르지 않습니다.

| 엔드포인트 | 쓰는 곳 |
|---|---|
| `GET /categories` | 카테고리 검색, 문장 속 카테고리·상위 이름 찾기, 새 에디션의 1위 덧붙이기 |
| `GET /entities/search` | 문장 속 이름을 GenRank 이름과 카테고리 목록으로 맞춤 |
| `GET /categories/{key}/rankings` | 「1위」「올랐다」 판정, 새 에디션이 열렸는지 확인 |
| `GET /categories/{key}/matrix` | 「가장 많이 추천」「모든 AI가」「가장 인기」 판정 |
| `GET /categories/{key}/history` | 에디션마다의 1위와 2위 점수(살아 있는 문장, 띠, 근소한 1위, 「내내」 판정), 방법론 버전 |
| `GET /methodology` | 다음 방법론 적용 예고 |
| `GET /categories/{key}/citations` | 출처 줄: 출처를 댄 답변 수(`answers`·`cited_answers`)와 인용 도메인 |
| `GET /categories/{key}/questions` | 출처 줄: 분야 선두 질문 하나 찾기 |
| `GET /questions/{slug}/results` | 출처 줄: 그 질문에 대한 AI 서비스 한 곳의 답변 앞부분과 인용 |
| `GET /entities/{id}/overview` | 순위표 밖 이름의 분야별 순위(분야가 맞을 때만) |

등록 계정의 대회 기간 한도는 분당 30건, 하루 1,000건, 한 달 10,000건이고 일요일에는 기본 한도가 적용됩니다. 서버는 다음과 같이 호출을 관리해 한도를 지킵니다.

- 같은 주에 같은 요청이 들어오면 캐시(Cloudflare KV)에 저장한 값으로 응답합니다. 에디션은 일요일에 바뀌므로 캐시 키에 분야와 그 주의 일요일 날짜를 넣고, 일요일에는 캐시를 다시 읽는 간격을 줄입니다.
- 출처 줄은 응답 전체가 아니라 줄인 값(도메인 5줄, 발췌 300자 안팎, 인용 3개, 수 KB)만 분야·에디션 키로 저장하고, 같은 주에는 다시 부르지 않습니다.
- `If-None-Match`(304)로 한도를 아끼지 않습니다. 재 보니 304 응답과 서버 캐시에서 처리한 요청도 하루·분당 한도에 각각 1건씩 포함됐습니다. 서버의 호출 집계에서도 304와 오류를 1건으로 셉니다.
- 하루 호출 예산(평일·토요일 800건, 일요일 60건)과 한 달 예산(8,000건)을 서버가 세고, 넘으면 저장해 둔 값만 씁니다. 저장된 값도 없으면 「오늘 조회 수를 다 썼습니다」 화면을 보여 줍니다.
- 429는 `Retry-After`(또는 `retry_after_seconds`) 만큼(8초 이하일 때만) 기다렸다 한 번만 다시 부르고, 그래도 안 되면 「잠시 뒤 다시」 화면을 보여 줍니다.
- 지수 전체를 내려받아 다시 내보내지 않습니다. 화면에는 1위 이름, 근소한 1위의 2위 이름과 점수 차, 사용자가 확인한 이름의 숫자, 인용 도메인과 AI 답변 일부가 나옵니다. 그 밖의 2위 아래 순위는 GenRank.com 원문 링크를 열어 확인할 수 있습니다.

## 로컬 실행

키는 https://www.genrank.com/api-key 에서 무료로 발급받을 수 있습니다. 저장소에는 키가 없습니다.

```bash
git clone https://github.com/wongang2/before-you-cite && cd before-you-cite
npm install
npm test                                              # 단위 테스트
export GENRANK_API_KEY='본인 키'
echo "GENRANK_API_KEY=$GENRANK_API_KEY" > .dev.vars     # git에 올라가지 않는 파일
node scripts/seed-ledger.mjs > ledger.json            # 1위 장부 만들기: history 90건, 약 3분 30초
npx wrangler kv key put ledger:v2 --path ledger.json --binding CACHE --local
npx wrangler dev
```

장부는 처음 한 번만 만듭니다. 분당 30건 한도에 맞춰 천천히 읽습니다. 장부가 없으면 첫 화면에는 문장 판정만 나옵니다.

배포할 때는 서버 환경 변수 `GENRANK_API_KEY`(Worker는 `wrangler secret put`, Pages는 `wrangler pages secret put`)를 넣고 이렇게 합니다.

```bash
npx wrangler kv key put ledger:v2 --path ledger.json --binding CACHE --remote
npm run deploy         # Worker
npm run deploy:pages   # Pages (dist-pages를 만들고 올림)
```

## 구조

- `src/timeline.js` 에디션마다의 1위, 바뀐 횟수, 문장 상태, 모아 세기(순수 함수)
- `src/ledger.js` 90개 분야의 1위 장부, 새 에디션 덧붙이기
- `src/pages.js` 서버가 만드는 화면(첫 화면, 분야, 문장, 세는 법, 사이트맵)
- `src/live.js` 살아 있는 문장: 문장이 지금도 맞는지 판정, SVG 그리기, 붙일 HTML 만들기
- `src/png.js` 같은 문장을 PNG로 그리기(외부 라이브러리 없이 `public/glyphs/`의 글자 모음을 옮겨 찍음)
- `src/ics.js` 달력 구독
- `src/phrases.js` 여섯 표현 찾기(낱말 규칙)
- `src/names.js` 이름·카테고리 찾기
- `src/judge.js` 판정표(순수 함수)
- `src/service.js` 요청 하나의 처리 순서(필요한 GenRank 값만 읽음)
- `src/sources.js` 출처 줄(줄인 값 만들기, 발췌 규칙)
- `src/region.js` 지역 이름 찾기, 안내 문구
- `src/messages.js` 응답 code 별 한국어 오류 문구
- `src/cache.js` 주 단위 캐시, 하루 예산
- `src/genrank.js` GenRank 호출(유일한 호출 지점, 429 처리)
- `src/worker.js` 주소마다의 처리(화면·`/api/*`). 그 밖의 주소에는 `public/`의 정적 파일을 돌려줌
- `test/` 판정 함수(여섯 표현 × 같음/다름/null/방법론 변경), 낱말 찾기, 캐시·예산·429, 1.1(출처 줄·주 단위 캐시·순위 밖 이름·301·지역·오류 문구, `test/v11.test.js`), 1.2(이력·「내내」·장부·화면·달력, `test/v12.test.js`), 1.3(살아 있는 문장·근소한 1위·붙이기, `test/v13.test.js`), PNG(`test/png.test.js`)
- `scripts/findings.mjs` 이 문서의 숫자를 기록에서 다시 세기
- `scripts/check-screen.js` 폭별 화면 점검 함수
- `scripts/build-example.mjs` 붙인 글 견본, `scripts/build-glyphs.py` PNG용 글자 모음
- `scripts/build-pages.mjs` Cloudflare Pages 용 묶음(`dist-pages/`: 정적 파일 + `_worker.js`)

## AI 도구 사용

| 단계 | 쓴 도구 | 쓴 범위 |
|---|---|---|
| 기획 | OpenAI GPT(Codex), Google Gemini, Anthropic Claude | 쓰는 사람과 다룰 표현, 1.2의 첫 화면, 1.3의 방향을 두고 세 모델의 의견을 따로 받아 비교했습니다. 1.3의 「근소한 1위」는 Claude Fable 5.2가 찾은 것을 다른 코드로 다시 세어 확인했습니다. 판정 기준은 GenRank.com 「1위 표시 사용 규칙」·이용약관·방법론 원문을 읽고 정했습니다 |
| 제작 | Anthropic Claude Code(Claude Sonnet 5.5, Claude Sonnet 5.6, Claude Opus 5.5, Claude Opus 5.6) | 낱말 규칙, 판정 함수, Worker 서버, 캐시·예산, 출처 줄, 화면, 테스트, 배포 설정, 이 README |
| 검증 | Anthropic Claude Opus 5.5, OpenAI GPT(Codex), Google Gemini | 제출 전에 Claude와 GPT로 설명 문장을 공모 규정과 대조했습니다. 1.1의 README는 Gemini에게 읽히고 무엇을 하는 도구인지 한 줄로 말하게 해 설명이 통하는지 확인했습니다. 첫 화면의 집계 숫자는 GenRank API 응답 원본에서 다른 스크립트로 한 번 더 집계해 대조했습니다 |

판정은 낱말 규칙과 GenRank 숫자를 바탕으로 내리며, 서비스가 돌 때 언어 모델을 부르지 않습니다.

남의 코드: 배포되는 코드에 외부 라이브러리가 없습니다. 글꼴은 나눔명조·나눔손글씨 펜·나눔고딕(SIL OFL)입니다. PNG에 찍는 글자는 나눔명조와 나눔고딕을 미리 그려 둔 것입니다. 개발·배포에는 wrangler(Cloudflare, MIT·Apache-2.0)와 esbuild(MIT)를, PNG용 글자 모음을 만들 때는 Python과 Pillow(MIT-CMU)를 썼습니다.

## 출처와 이용 조건

순위와 점수, 언급 횟수의 출처는 GenRank.com입니다. 1위가 바뀐 횟수와 비율, 점수 차는 그 값으로 직접 계산했습니다. 출처: GenRank.com
GenRank.com은 주식회사 어크로스가 운영하며, 이 프로젝트는 GenRank.com이 추천·보증하는 서비스가 아닙니다.

License: MIT
