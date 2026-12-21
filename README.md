# 인용 전에 (Before You Cite) 1.1

**AI 추천 순위를 인용하는 문장을, 뉴스레터에 쓰기 전에 GenRank.com 숫자로 맞춰 보는 교열대입니다.**

- 배포 주소: https://before-you-cite.pages.dev (Cloudflare Pages)
- 출처: GenRank.com (모든 화면 아래에 항상 표시됩니다)
- GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작

> A copy-desk for newsletter editors who quote GenRank.com rankings. Paste a sentence such as "모든 AI 가 꼽은 1위 맘스터치" and it checks five risky phrasings against the live GenRank API, shows the real numbers, and rewrites the sentence the way GenRank's own "1st place mark" rules ask (category + edition date, no endorsement wording). Source: GenRank.com.

## 누가, 언제 쓰나요

매주 생활·문화 뉴스레터를 발행하는 편집자가, 「AI 가 꼽은 1위」 같은 문장을 보내기 직전에 씁니다.
지금은 GenRank.com 순위 쪽을 열어 숫자를 옮겨 적고, 「1위 표시 사용 규칙」을 따로 읽으며 카테고리·에디션 날짜·출처를 손으로 붙여야 합니다. 「모든 AI 가」 「올랐다」처럼 숫자 하나로는 확인되지 않는 표현은 언급 표와 이력까지 열어 봐야 합니다.
이 도구는 그 대조를 문장 하나 붙여 넣는 것으로 끝냅니다.
휴대폰에서 열면 설명 없이 끝까지 쓸 수 있게 만들었습니다.

## 하는 일

문장을 넣으면 낱말 규칙(LLM 없음)으로 다섯 표현을 찾고, 이름과 카테고리를 GenRank 검색으로 맞춘 뒤, 표현마다 「무엇이 틀렸나 한 줄, 실측 숫자, 고친 문장」을 보여 줍니다.
결과마다 「출처 붙여 복사」 단추가 있어 고친 문장, 에디션, 카테고리 쪽 링크, 「출처: GenRank.com」이 함께 복사됩니다.

| 표현 | 판정에 쓰는 GenRank 값 | 판정 |
|---|---|---|
| 「1위」「○위」 | rankings `rank`, `week_start` | 카테고리·에디션이 빠졌으면 고침, 순위가 다르면 사실과 다름, 지난 에디션이면 과거형 |
| 「가장 많이 추천」 | matrix `total.mentions`·`trials` | 언급 최다이면 숫자를 붙여 살림, 아니면 지수 순위로 고치고 더 많은 쪽을 밝힘 |
| 「모든 AI 가」 | matrix `cells[]` 중 점수에 들어가는 서비스 | 모두에서 언급돼도 「모든 AI 가 꼽았다」는 고침(언급 비율은 낮은 경우가 많음) |
| 「올랐다」 | rankings `previous_rank`, history `methodology_version` | 비교값이 없으면 변동 문장을 주지 않음, 두 에디션 사이 계산 방법이 바뀌었으면 그 사실을 붙임 |
| 「가장 인기」「판매 1위」 | 뒷받침하는 값 없음 | 판매·품질 순위가 아니라고 고침 |

판정은 GenRank.com 의 「1위 표시 사용 규칙」과 이용약관 3조(출처 표기, 왜곡·보증 인상 금지)를 기준으로 한 이 서비스의 규칙입니다.
GenRank.com 의 판단이나 보증이 아닙니다. 화면에도 같은 말이 항상 적혀 있습니다.
방법론 버전은 GenRank `/methodology` 에서 읽어 오며(값을 코드에 적어 두지 않음), 다음 버전(예: 7.3)의 적용일이 예고돼 있으면 결과에 안내합니다.

## 1.1 에서 더한 것

- **출처 줄**: 결과 카드 아래에 그 분야·에디션의 「AI 답변 N건 중 M건이 출처를 댔습니다」, 자주 인용된 도메인 5줄(genrank.com 자신은 뺌), 선두 질문 한 건에서 AI 서비스 한 곳의 답변 앞부분(300자 안팎)과 인용 3개를 보여 줍니다. 「질문 한 건의 답 기준」임을 적고, 추천·보증 뜻으로 읽히는 말은 쓰지 않습니다. 200자 미만이거나 인용이 없는 답(되묻기)은 발췌에서 빼고, 답변 정보가 없는 옛 에디션(2026-10-18 이전)에서는 줄을 숨깁니다.
- **순위 밖 이름**: 순위표 상위 100 에 없는 이름은, 먼저 고른 분야 안에서 이름이 맞는지 확인한 뒤 이름 개요의 그 분야 순위를 씁니다. 검색 첫 항목을 그대로 믿지 않고, 결과에는 분야 이름을 늘 함께 적습니다. 합쳐진 이름(301)은 응답의 새 id 로 한 번 다시 부릅니다.
- **지역**: 문장에 지역 이름과 순위 표현이 함께 있으면 「이 도구는 지역 순위 문장을 판정하지 않습니다」 안내를 보이고 전국 기준 판정만 합니다. 판정에 쓰는 GenRank API 의 순위(rankings)·언급 표(matrix)·이력(history)이 전국 기준이기 때문입니다(GenRank.com 사이트의 지역 지수는 이 도구가 쓰지 않습니다).
- **오류 문구**: GenRank 응답의 `code` 로 한국어 문구를 고릅니다(측정 안 된 주, 못 찾음, 「N초 뒤 다시」, 「오늘 조회 한도를 다 써서 자정(한국 시간) 뒤 다시」, 그 밖은 일반 문구). 영어 원문은 화면에 내지 않습니다.

## 쓰는 GenRank API

서버(Cloudflare Worker)의 함수 하나(`src/genrank.js`)만 GenRank 를 부릅니다. 브라우저는 부르지 않습니다.

| 엔드포인트 | 쓰는 곳 |
|---|---|
| `GET /categories` | 카테고리 검색, 문장 속 카테고리·상위 이름 찾기 |
| `GET /entities/search` | 문장 속 이름을 GenRank 이름과 카테고리 목록으로 맞춤 |
| `GET /categories/{key}/rankings` | 「1위」「올랐다」 판정, 고르기 흐름의 이름 목록 |
| `GET /categories/{key}/matrix` | 「가장 많이 추천」「모든 AI 가」「가장 인기」 판정 |
| `GET /categories/{key}/history` | 「올랐다」 비교 구간의 방법론 버전 |
| `GET /methodology` | 다음 방법론 적용 예고 |
| `GET /categories/{key}/citations` | 출처 줄: 출처를 댄 답변 수(`answers`·`cited_answers`)와 인용 도메인 |
| `GET /categories/{key}/questions` | 출처 줄: 분야 선두 질문 하나 찾기 |
| `GET /questions/{slug}/results` | 출처 줄: 그 질문에 대한 AI 서비스 한 곳의 답변 앞부분과 인용 |
| `GET /entities/{id}/overview` | 순위표 밖 이름의 분야별 순위(분야가 맞을 때만) |

호출 한도(분당 30, 하루 1,000, 한 달 10,000)를 지키기 위해:

- 같은 주 안의 같은 요청은 캐시(Cloudflare KV)에서 답합니다. 에디션은 일요일에 바뀌므로 캐시 키에 분야와 그 주의 일요일 날짜를 넣고, 일요일에는 신선 기간을 줄입니다.
- 출처 줄은 응답 전체가 아니라 줄인 값(도메인 5줄, 발췌 300자 안팎, 인용 3개, 수 KB)만 분야·에디션 키로 저장하고, 같은 주에는 다시 부르지 않습니다.
- `If-None-Match`(304)로 한도를 아끼지 않습니다. 실측에서 304 와 서버 캐시 적중도 하루·분당 한도에 1건으로 세어졌습니다. 우리 쪽 장부도 304·오류를 1건으로 셉니다.
- 하루 호출 예산(기본 800, 일요일은 기본 한도라 60, 한 달 8,000)을 서버가 세고, 넘으면 저장해 둔 값만 씁니다. 저장된 값도 없으면 「오늘 조회 수를 다 썼습니다」 화면을 보여 줍니다.
- 429 는 `Retry-After`(또는 `retry_after_seconds`) 만큼(8초 이하일 때만) 기다렸다 한 번만 다시 부르고, 그래도 안 되면 「잠시 뒤 다시」 화면입니다.
- 지수 전체를 내려받아 다시 내보내지 않습니다. 화면에는 사용자가 확인한 이름 하나의 숫자만 나옵니다.

## 로컬 실행

```bash
npm install
npm test                      # 단위 테스트
echo 'GENRANK_API_KEY=<본인 키>' > .dev.vars   # 이 파일은 git 에 올라가지 않습니다
npx wrangler dev
```

키는 https://www.genrank.com/api-key 에서 무료로 발급합니다. 저장소에는 키가 없습니다. 배포에서는 서버 환경변수 `GENRANK_API_KEY`(Worker 는 `wrangler secret put`, Pages 는 `wrangler pages secret put`)로 넣습니다.

```bash
npm run deploy         # Worker
npm run deploy:pages   # Pages (dist-pages 를 만들고 올림)
```

## 구조

- `src/phrases.js` 다섯 표현 찾기(낱말 규칙)
- `src/names.js` 이름·카테고리 찾기
- `src/judge.js` 판정표(순수 함수)
- `src/service.js` 요청 하나의 처리 순서(필요한 GenRank 값만 읽음)
- `src/sources.js` 출처 줄(줄인 값 만들기, 발췌 규칙)
- `src/region.js` 지역 이름 찾기, 안내 문구
- `src/messages.js` 응답 code 별 한국어 오류 문구
- `src/cache.js` 주 단위 캐시, 하루 예산
- `src/genrank.js` GenRank 호출(유일한 호출 지점, 429 처리)
- `src/worker.js` `/api/*` 라우트, 나머지는 `public/` 정적 화면
- `test/` 판정 함수(다섯 표현 × 같음/다름/null/방법론 변경), 낱말 찾기, 캐시·예산·429, 1.1(출처 줄·주 단위 캐시·순위 밖 이름·301·지역·오류 문구, `test/v11.test.js`)
- `scripts/build-pages.mjs` Cloudflare Pages 용 묶음(`dist-pages/`: 정적 파일 + `_worker.js`)

## AI 도구 사용

| 단계 | 쓴 도구 | 쓴 범위 |
|---|---|---|
| 기획 | OpenAI GPT(Codex), Google Gemini, Anthropic Claude | 쓰는 사람과 다룰 표현을 두고 세 모델의 의견을 따로 받아 비교했습니다. 판정 기준은 GenRank.com 「1위 표시 사용 규칙」·이용약관·방법론 원문을 읽고 정했습니다 |
| 제작 | Anthropic Claude Code(Claude Sonnet 5.5, Claude Opus 5.5) | 낱말 규칙, 판정 함수, Worker 서버, 캐시·예산, 출처 줄, 화면, 테스트, 배포 설정, 이 README |
| 검증 | Anthropic Claude Opus 5.5, OpenAI GPT(Codex), Google Gemini | Claude·GPT 는 제출 전 설명 문장과 공모 규정 대조 점검, Gemini 는 이 README 만 읽고 무엇을 하는 도구인지 한 줄로 말하게 해 설명이 통하는지 확인했습니다. 화면 숫자는 GenRank API 응답 원본과 스크립트로 다시 더해 대조했습니다 |

화면의 판정은 낱말 규칙과 GenRank 숫자로 만들며, 서비스가 돌 때 언어 모델을 부르지 않습니다.

남의 코드: 배포되는 코드에 외부 라이브러리가 없습니다. 개발·배포 도구로 wrangler(Cloudflare, MIT·Apache-2.0)와 esbuild(MIT)만 씁니다.

## 출처와 이용 조건

모든 숫자는 GenRank.com 에서 가져옵니다. 출처: GenRank.com
GenRank 이름과 로고는 주식회사 어크로스의 상표이며, 이 프로젝트는 GenRank.com 이 추천·보증하는 서비스가 아닙니다.

License: MIT
