# 구조

`public/notes/`, `public/og/`, `public/glyphs/`는 스크립트로 만든 파일이라 코드 비교 화면에서 접혀 보입니다(`.gitattributes`).

**각주**
- `src/disclosure.js` 글 본문에서 수수료·협찬 문구 찾기, 열어도 되는 주소 가리기(순수 함수)
- `src/notes.js` 답 줄이기, 인용문 고르기, 글 상태 네 가지, 복사할 글, 집계(순수 함수)
- `src/open.js` 답이 근거로 든 글 열기(수·시간·크기 한도, 옮겨 가는 주소 확인), 그 자리에서 노트 만들기와 저장
- `src/notepages.js` 첫 화면과 질문 화면(서버가 완성해 보냄)
- `public/notes/` 미리 만든 노트와 집계(저장소에는 첫 화면 「질문 고르기」의 12개만, 배포본에는 254개). `public/og/q/` 질문마다의 공유 그림
- `scripts/build-notes.mjs` 노트 다시 만들기, `scripts/seed-questions.mjs` 질문 찾기 목록(KV) 만들기

**순위 문장과 공통**
- `src/timeline.js` 에디션마다의 1위, 바뀐 횟수, 문장 상태, 모아 세기(순수 함수)
- `src/ledger.js` 90개 분야의 1위 장부, 새 에디션 덧붙이기
- `src/pages.js` 순위 화면(`/rank`. 분야를 고르면 `/rank?c=분야`의 두 조각만 바꿈, 분야, 문장, 세는 법, 사이트맵)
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
- `test/` 판정 함수(여섯 표현 × 같음/다름/null/방법론 변경), 낱말 찾기, 캐시·예산·429, 1.1(출처 줄·주 단위 캐시·순위 밖 이름·301·지역·오류 문구, `test/v11.test.js`), 1.2(이력·「내내」·장부·화면·달력, `test/v12.test.js`), 1.3(살아 있는 문장·근소한 1위·붙이기, `test/v13.test.js`), 1.4(첫 화면에서 고르기·이름 뒤 조사, `test/v14.test.js`), PNG(`test/png.test.js`), 2.0(문구 찾기 `test/disclosure.test.js`, 노트·즉석 열기·화면 `test/notes.test.js`)
- `scripts/findings.mjs` 이 문서의 숫자를 기록에서 다시 세기
- `scripts/check-screen.js` 폭별 화면 점검 함수
- `scripts/build-example.mjs` 붙인 글 견본, `scripts/build-glyphs.py` PNG용 글자 모음
- `scripts/build-pages.mjs` Cloudflare Pages 용 묶음(`dist-pages/`: 정적 파일 + `_worker.js`)
