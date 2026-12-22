// 1위 이력 장부를 처음 만든다: 분야마다 /categories/{key}/history 한 건(90건)을 읽어 KV 에 넣을 JSON 을 찍는다.
// 쓰는 법: GENRANK_API_KEY=<키> node scripts/seed-ledger.mjs > /tmp/ledger.json
//          npx wrangler kv key put ledger:v1 --path /tmp/ledger.json --namespace-id <CACHE id> --remote
//          이미 받아 둔 응답을 쓰려면 --raw <폴더>
import { readFile } from 'node:fs/promises';
import { TRACKED } from '../src/tracked.js';
import { buildLedger } from '../src/ledger.js';
import { genrankFetch } from '../src/genrank.js';

const rawAt = process.argv.indexOf('--raw');
const list = [];
for (const key of TRACKED) {
  if (rawAt > 0) list.push(JSON.parse(await readFile(`${process.argv[rawAt + 1]}/categories_${key}_history_top-10_weeks-26.json`, 'utf8')));
  else {
    list.push(await genrankFetch(process.env, `/categories/${key}/history`, { weeks: 26, top: 10 }));
    await new Promise((r) => setTimeout(r, 2200)); // 분당 30건 한도
  }
}
process.stdout.write(JSON.stringify(buildLedger(list, Date.now())));
