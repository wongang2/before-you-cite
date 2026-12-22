// 질문 찾기 목록: 분야 뿌리마다 /categories/{key}/questions 를 읽어 KV 에 넣을 JSON([[주소, 질문], …])을 찍는다(약 30건).
// 쓰는 법: GENRANK_API_KEY=<키> node scripts/seed-questions.mjs > questions.json
//          npx wrangler kv key put questions:v1 --path questions.json --binding CACHE --remote   (내 컴퓨터에서 볼 때는 --local)
// 목록 전체는 저장소나 공개 주소에 두지 않는다. 화면에는 찾은 것 12개까지만 나간다.
import { genrankFetch } from '../src/genrank.js';

const { categories } = await genrankFetch(process.env, '/categories');
const top = Math.min(...categories.map((c) => c.level));
const out = new Map();
for (const { key } of categories.filter((c) => c.level === top)) {
  for (let offset = 0; ; offset += 200) {
    const { questions = [] } = await genrankFetch(process.env, `/categories/${key}/questions`, { limit: 200, offset });
    for (const q of questions) if (/^[\w-]{1,120}$/.test(q.slug)) out.set(q.slug, q.text);
    await new Promise((r) => setTimeout(r, 2200)); // 분당 30건 한도
    if (questions.length < 200) break;
  }
}
process.stdout.write(JSON.stringify([...out]));
