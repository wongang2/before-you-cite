# 인용 전에 (Before You Cite)

**AI 추천 순위를 인용하는 문장을, 뉴스레터에 쓰기 전에 GenRank.com 숫자로 맞춰 보는 교열대입니다.**

- 배포 주소: https://before-you-cite.af-ledger-comments.workers.dev
- 출처: GenRank.com (모든 화면 아래에 항상 표시됩니다)
- GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작

> A copy-desk for newsletter editors who quote GenRank.com rankings. Paste a sentence such as "모든 AI 가 꼽은 1위 맘스터치" and it checks five risky phrasings against the live GenRank API, shows the real numbers, and rewrites the sentence the way GenRank's own "1st place mark" rules ask (category + edition date, no endorsement wording). Source: GenRank.com.

## 누가, 언제 쓰나요

매주 생활·문화 뉴스레터를 발행하는 편집자가, 「AI 가 꼽은 1위」 같은 문장을 보내기 직전에 씁니다.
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

호출 한도(분당 30, 하루 1,000, 한 달 10,000)를 지키기 위해:

- 같은 주 안의 같은 요청은 캐시(Cloudflare KV)에서 답합니다. 에디션은 일요일에 바뀌므로 캐시 키에 그 주의 일요일 날짜를 넣고, 일요일에는 신선 기간을 줄입니다.
- 하루 호출 예산(기본 800, 일요일은 기본 한도라 60, 한 달 8,000)을 서버가 세고, 넘으면 저장해 둔 값만 씁니다. 저장된 값도 없으면 「오늘 조회 수를 다 썼습니다」 화면을 보여 줍니다.
- 429 는 `Retry-After` 만큼(8초 이하일 때만) 기다렸다 한 번만 다시 부르고, 그래도 안 되면 「잠시 뒤 다시」 화면입니다.
- 지수 전체를 내려받아 다시 내보내지 않습니다. 화면에는 사용자가 확인한 이름 하나의 숫자만 나옵니다.

## 로컬 실행

```bash
npm install
npm test                      # 단위 테스트
echo 'GENRANK_API_KEY=<본인 키>' > .dev.vars   # 이 파일은 git 에 올라가지 않습니다
npx wrangler dev
```

키는 https://www.genrank.com/api-key 에서 무료로 발급합니다. 저장소에는 키가 없습니다. 배포에서는 `wrangler secret put GENRANK_API_KEY` 로 서버 환경변수에 넣습니다.

## 구조

- `src/phrases.js` 다섯 표현 찾기(낱말 규칙)
- `src/names.js` 이름·카테고리 찾기
- `src/judge.js` 판정표(순수 함수)
- `src/service.js` 요청 하나의 처리 순서(필요한 GenRank 값만 읽음)
- `src/cache.js` 주 단위 캐시, 하루 예산
- `src/genrank.js` GenRank 호출(유일한 호출 지점, 429 처리)
- `src/worker.js` `/api/*` 라우트, 나머지는 `public/` 정적 화면
- `test/` 판정 함수(다섯 표현 × 같음/다름/null/방법론 변경), 낱말 찾기, 캐시·예산·429

## AI 코딩 도구 사용

- Claude Code(Anthropic, 모델 Claude Sonnet 5.5)로 이 저장소의 코드를 구현했습니다: 낱말 규칙, 판정 함수, Worker 서버, 캐시·예산, 화면, 테스트, 배포 설정, 이 README.
- 기획 단계에서는 여러 AI 모델의 의견을 비교해 쓰는 사람(뉴스레터 편집자)과 다섯 표현을 골랐고, 판정 기준은 GenRank.com 의 「1위 표시 사용 규칙」·이용약관·방법론 원문을 읽고 정했습니다.
- 제출 전 숫자는 GenRank API 응답 원본과 손으로 다시 대조했습니다.

## 출처와 이용 조건

모든 숫자는 GenRank.com 에서 가져옵니다. 출처: GenRank.com
GenRank 이름과 로고는 주식회사 어크로스의 상표이며, 이 프로젝트는 GenRank.com 이 추천·보증하는 서비스가 아닙니다.

License: MIT
