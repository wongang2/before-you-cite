# 인용 전에 (Before You Cite) 1.2

**매주 뉴스레터를 보내는 편집자가 「AI 추천 1위」라는 문장을 보내기 직전에, 그 문장이 언제부터 언제까지 맞는지 GenRank.com 기록에서 확인하는 교정지입니다. 보낸 뒤에도 그 문장이 아직 맞는지 매주 확인할 수 있습니다.**

- 배포 주소: https://before-you-cite.pages.dev (Cloudflare Pages)
- 출처: GenRank.com (모든 화면 아래에 항상 표시됩니다)
- GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작

| 첫 화면 | 문장 판정 | 보낸 문장의 주소 |
|---|---|---|
| ![첫 화면](docs/home.png) | ![문장 판정](docs/result.png) | ![문장 주소](docs/sentence.png) |

> A proof sheet for sentences that quote GenRank.com rankings. "Tempur was the no. 1 mattress in AI answers all along": it was no. 1 on October 25 and on December 20, and the top spot changed five times in between. Before You Cite lines up every weekly edition, strikes the word that is wrong, gives a dated sentence that stays true, and rechecks it against each new weekly edition through a permalink, a saved list and a calendar feed. Source: GenRank.com.

## 에디션 기록에서 찾은 사실

GenRank.com은 매주 일요일 에디션을 냅니다. 90개 분야의 이력(2026년 10월 25일~12월 20일, 에디션 9번)을 이어 보니 이런 사실이 나왔습니다(12월 20일 에디션까지의 숫자이고, 화면의 숫자는 새 에디션마다 다시 셉니다).

- 10월 25일의 1위 90개를 12월 20일에 견주면 **44개만 같았습니다.** 그 가운데 7개는 중간에 바뀌었다가 돌아온 것입니다.
- 매트리스는 10월 25일에도 12월 20일에도 템퍼가 1위였습니다. **그사이 1위는 다섯 번 바뀌었습니다**(템퍼 → 시몬스 → 지누스 → 템퍼 → 시몬스 → 템퍼). 처음과 끝만 보면 「내내 1위」라고 쓰기 쉽습니다.
- 한 에디션 뒤에도 1위가 같은 경우는 720번 중 618번, 네 에디션 뒤에는 450번 중 312번이었습니다.

그래서 순위를 인용하는 문장에는 에디션 날짜가 있어야 하고, GenRank.com 원문 링크가 함께 있어야 합니다. 고른 기준과 세는 법은 화면의 [세는 법](https://before-you-cite.pages.dev/method)에 있고, 새 에디션이 나오면 이 숫자도 다시 셉니다.

## 누가, 언제 쓰나요

매주 생활·문화 뉴스레터를 발행하는 편집자가, 「AI가 꼽은 1위」 같은 문장을 보내기 직전에 씁니다. 보낸 뒤에는 그 문장이 아직 맞는지 볼 때 씁니다.
지금은 GenRank.com 순위 쪽을 열어 숫자를 옮겨 적고, 지난 글의 순위가 아직 맞는지는 글마다 다시 찾아봐야 합니다.
「인용 전에」를 쓰면 문장을 한 번 붙여 넣어 판정과 고친 문장을 함께 받고, 지난 문장은 문장함에서 한꺼번에 확인합니다.

## 하는 일

1. **첫 화면에서 바로 보입니다.** 지금 기록에서 처음과 끝은 같은데 그사이 가장 많이 바뀐 분야를 골라, 틀린 낱말에 빨간 줄을 긋습니다. 에디션 띠를 누르거나 손가락으로 끌면 그 주에 맞는 문장이 표시됩니다.
2. **문장을 붙여 넣으면** 낱말 규칙(LLM 없음)으로 여섯 표현을 찾아 판정하고, 날짜가 들어간 고친 문장을 줍니다.
3. **「1위」라고 쓴 문장마다 주소가 생깁니다**(`/s/분야/이름`). 보낼 글에 함께 넣으면 독자가 눌렀을 때 「지금도 맞습니다」 또는 「날짜 없이는 쓸 수 없습니다」가 최신 에디션 기준으로 나옵니다.
4. **내 문장함**은 보낸 문장을 이 기기에 저장해 두고, 다시 열 때마다 아직 맞는 문장인지 확인합니다. 확인할 때 분야와 이름만 서버로 보내고, 서버에는 저장하지 않습니다.
5. **달력 구독**(`/calendar.ics`)을 걸면 일요일 일정에 1위가 바뀐 분야와 문장함에서 고칠 문장이 표시됩니다. 가입하지 않아도 됩니다. 문장함의 분야와 이름은 구독 주소에 담겨 달력 앱이 서버에 요청할 때 함께 전달됩니다.
6. **분야마다 페이지가 있습니다**(`/c/분야`). 1위 문장이 맞았던 기간과 지금 쓸 수 있는 문장, GenRank.com의 분야·브랜드 원문 링크가 있습니다.

| 표현 | 판정에 쓰는 GenRank 값 | 판정 |
|---|---|---|
| 「내내」「8주 연속」 | history에 기록된 에디션별 1위 | 이어지지 않았으면 사실과 다름. 실제로 이어진 구간으로 고침 |
| 「1위」「○위」 | rankings `rank`, `week_start` | 카테고리·에디션이 빠졌으면 고침, 순위가 다르면 사실과 다름, 지난 에디션이면 과거형 |
| 「올랐다」 | rankings `previous_rank`, history `methodology_version` | 비교값이 없으면 변동 문장을 주지 않음, 계산 방법이 바뀌었으면 그 사실을 붙임 |
| 「가장 많이 추천」 | matrix `total.mentions`·`trials` | 언급 최다이면 숫자를 붙여 살림, 아니면 지수 순위로 고침 |
| 「모든 AI가」 | matrix `cells[]` | 모두에서 언급돼도 비율이 낮으면 고침 |
| 「가장 인기」「판매 1위」 | 이 말을 뒷받침하는 값은 없음. 대신 쓸 문장에 matrix·rankings 값 | 판매·품질 순위가 아니라고 알리고, 언급 횟수나 순위 문장으로 고침 |

이 서비스는 GenRank.com의 「1위 표시 사용 규칙」과 이용약관 3조(출처 표기, 왜곡·보증 인상 금지)를 바탕으로 정한 자체 규칙으로 판정합니다. 판정 결과는 GenRank.com의 판단이나 보증이 아니며, 화면에도 같은 말이 항상 적혀 있습니다.
1위가 바뀐 이유가 AI 답변인지 계산 방법인지는 나누어 말하지 않습니다. 계산 방법 버전이 바뀐 에디션은 띠에 점으로 표시합니다.

## 매주 다시 맞추는 방법

- 90개 분야의 에디션별 1위를 KV 한 벌(장부)에 둡니다. 저장소에는 분야 키(`src/tracked.js`)만 있고 순위 값은 없습니다.
- 일요일이 지나 첫 방문이 들어오면 순위표 한 건으로 새 에디션이 열렸는지 확인하고, 열렸으면 분야 목록 한 건(`/categories`의 상위 이름)으로 90개 분야의 새 1위를 덧붙입니다. **장부 갱신에 쓰는 GenRank 호출은 매주 두 건입니다.** 문장 판정과 출처 조회는 필요한 API를 따로 부릅니다.
- 화면·분야 쪽·문장 주소·달력 요청은 이 장부의 값으로 처리하므로 방문이 몰려도 호출이 늘지 않습니다.

## 써 보는 순서

1. [첫 화면](https://before-you-cite.pages.dev)의 에디션 띠에서 11.1, 11.8, 11.22를 눌러 봅니다. 그 주의 1위로 문장이 고쳐집니다.
2. 「내 문장 맞춰 보기」에 `템퍼는 8주 연속 매트리스 1위`를 넣고 「맞춰 보기」를 누릅니다. 「출처 붙여 복사」와 「내 문장함에 넣기」를 누릅니다.
3. [11월 29일에 쓴 문장의 주소](https://before-you-cite.pages.dev/s/services-restaurant-brands/92d4f6d6-32e7-43f2-b647-3dc500a67c2c?d=2026-11-29)를 엽니다. 지금은 날짜 없이 쓸 수 없는 문장입니다.
4. 첫 화면 아래 「내 문장함」에서 넣어 둔 문장을 확인하고 「달력에서 매주 받아 보기」를 누릅니다.

## 쓰는 GenRank API

서버(Cloudflare Worker)의 함수 하나(`src/genrank.js`)만 GenRank를 부릅니다. 브라우저는 부르지 않습니다.

| 엔드포인트 | 쓰는 곳 |
|---|---|
| `GET /categories` | 카테고리 검색, 문장 속 카테고리·상위 이름 찾기, 새 에디션의 1위 덧붙이기 |
| `GET /entities/search` | 문장 속 이름을 GenRank 이름과 카테고리 목록으로 맞춤 |
| `GET /categories/{key}/rankings` | 「1위」「올랐다」 판정, 새 에디션이 열렸는지 확인 |
| `GET /categories/{key}/matrix` | 「가장 많이 추천」「모든 AI가」「가장 인기」 판정 |
| `GET /categories/{key}/history` | 에디션마다의 1위(띠, 「내내」 판정, 장부 처음 만들기), 방법론 버전 |
| `GET /methodology` | 다음 방법론 적용 예고 |
| `GET /categories/{key}/citations` | 출처 줄: 출처를 댄 답변 수(`answers`·`cited_answers`)와 인용 도메인 |
| `GET /categories/{key}/questions` | 출처 줄: 분야 선두 질문 하나 찾기 |
| `GET /questions/{slug}/results` | 출처 줄: 그 질문에 대한 AI 서비스 한 곳의 답변 앞부분과 인용 |
| `GET /entities/{id}/overview` | 순위표 밖 이름의 분야별 순위(분야가 맞을 때만) |

등록 계정의 대회 기간 한도는 분당 30건, 하루 1,000건, 한 달 10,000건이고 일요일에는 기본 한도가 적용됩니다. 이 한도를 지키기 위해:

- 같은 주에 같은 요청이 들어오면 캐시(Cloudflare KV)에 저장한 값으로 응답합니다. 에디션은 일요일에 바뀌므로 캐시 키에 분야와 그 주의 일요일 날짜를 넣고, 일요일에는 캐시를 다시 읽는 간격을 줄입니다.
- 출처 줄은 응답 전체가 아니라 줄인 값(도메인 5줄, 발췌 300자 안팎, 인용 3개, 수 KB)만 분야·에디션 키로 저장하고, 같은 주에는 다시 부르지 않습니다.
- `If-None-Match`(304)로 한도를 아끼지 않습니다. 실측에서 304와 서버 캐시 적중도 하루·분당 한도에 1건으로 세어졌습니다. 우리 쪽 장부도 304·오류를 1건으로 셉니다.
- 하루 호출 예산(평일·토요일 800건, 일요일 60건)과 한 달 예산(8,000건)을 서버가 세고, 넘으면 저장해 둔 값만 씁니다. 저장된 값도 없으면 「오늘 조회 수를 다 썼습니다」 화면을 보여 줍니다.
- 429는 `Retry-After`(또는 `retry_after_seconds`) 만큼(8초 이하일 때만) 기다렸다 한 번만 다시 부르고, 그래도 안 되면 「잠시 뒤 다시」 화면을 보여 줍니다.
- 지수 전체를 내려받아 다시 내보내지 않습니다. 화면에는 1위 이름과 사용자가 확인한 이름의 숫자만 나오고, 2위 아래 순위표는 GenRank.com 원문 링크로 보냅니다.

## 로컬 실행

```bash
git clone https://github.com/wongang2/before-you-cite && cd before-you-cite
npm install
npm test                      # 단위 테스트
echo 'GENRANK_API_KEY=<본인 키>' > .dev.vars   # git에 올라가지 않는 파일
npx wrangler dev
```

키는 https://www.genrank.com/api-key에서 무료로 발급합니다. 저장소에는 키가 없습니다. 배포할 때는 서버 환경 변수 `GENRANK_API_KEY`(Worker는 `wrangler secret put`, Pages는 `wrangler pages secret put`)로 넣습니다.

```bash
npm run deploy         # Worker
npm run deploy:pages   # Pages (dist-pages를 만들고 올림)
```

첫 화면과 분야별 페이지는 1위 장부가 있어야 채워집니다. 장부가 없으면 문장 판정만 되는 첫 화면이 나옵니다. 장부는 처음 한 번 만듭니다(분야마다 history 한 건, 모두 90건, 분당 30건 한도에 맞춰 약 3분 30초).

```bash
GENRANK_API_KEY=<본인 키> node scripts/seed-ledger.mjs > ledger.json
npx wrangler kv key put ledger:v1 --path ledger.json --binding CACHE --local    # 로컬 실행용
npx wrangler kv key put ledger:v1 --path ledger.json --binding CACHE --remote   # 배포용
npx wrangler dev
```

## 구조

- `src/timeline.js` 에디션마다의 1위, 바뀐 횟수, 문장 상태, 모아 세기(순수 함수)
- `src/ledger.js` 90개 분야의 1위 장부, 새 에디션 덧붙이기
- `src/pages.js` 서버가 만드는 화면(첫 화면, 분야, 문장, 세는 법, 사이트맵)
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
- `test/` 판정 함수(여섯 표현 × 같음/다름/null/방법론 변경), 낱말 찾기, 캐시·예산·429, 1.1(출처 줄·주 단위 캐시·순위 밖 이름·301·지역·오류 문구, `test/v11.test.js`), 1.2(이력·「내내」·장부·화면·달력, `test/v12.test.js`)
- `scripts/build-pages.mjs` Cloudflare Pages 용 묶음(`dist-pages/`: 정적 파일 + `_worker.js`)

## AI 도구 사용

| 단계 | 쓴 도구 | 쓴 범위 |
|---|---|---|
| 기획 | OpenAI GPT(Codex), Google Gemini, Anthropic Claude | 쓰는 사람과 다룰 표현, 1.2의 첫 화면을 두고 세 모델의 의견을 따로 받아 비교했습니다. 판정 기준은 GenRank.com 「1위 표시 사용 규칙」·이용약관·방법론 원문을 읽고 정했습니다 |
| 제작 | Anthropic Claude Code(Claude Sonnet 5.5, Claude Opus 5.5, Claude Opus 5.6) | 낱말 규칙, 판정 함수, Worker 서버, 캐시·예산, 출처 줄, 화면, 테스트, 배포 설정, 이 README |
| 검증 | Anthropic Claude Opus 5.5, OpenAI GPT(Codex), Google Gemini | 제출 전에 Claude와 GPT로 설명 문장을 공모 규정과 대조했습니다. 1.1의 README는 Gemini에게 읽히고 무엇을 하는 도구인지 한 줄로 말하게 해 설명이 통하는지 확인했습니다. 첫 화면의 집계 숫자는 GenRank API 응답 원본에서 다른 스크립트로 한 번 더 집계해 대조했습니다 |

판정은 낱말 규칙과 GenRank 숫자를 바탕으로 내리며, 서비스가 돌 때 언어 모델을 부르지 않습니다.

남의 코드: 배포되는 코드에 외부 라이브러리가 없습니다. 글꼴은 Google Fonts의 나눔명조·나눔손글씨 펜(SIL OFL)입니다. 개발·배포 도구로 wrangler(Cloudflare, MIT·Apache-2.0)와 esbuild(MIT)만 씁니다.

## 출처와 이용 조건

모든 숫자는 GenRank.com에서 가져옵니다. 출처: GenRank.com
GenRank.com은 주식회사 어크로스가 운영하며, 이 프로젝트는 GenRank.com이 추천·보증하는 서비스가 아닙니다.

License: MIT
