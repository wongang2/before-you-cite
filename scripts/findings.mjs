// README 와 첫 화면에 적은 숫자를 기록에서 다시 센다. 화면과 같은 함수(src/timeline.js)를 쓴다.
// 쓰는 법: node scripts/findings.mjs ledger.json   (ledger.json 은 scripts/seed-ledger.mjs 로 만든다)
import { readFile } from 'node:fs/promises';
import { allTimelines } from '../src/ledger.js';
import { changesOf, surveyOf, gapSurvey, closeAt } from '../src/timeline.js';

const doc = JSON.parse(await readFile(process.argv[2], 'utf8'));
const list = allTimelines(doc);
const n = doc.weeks.length;
const s = surveyOf(list);
const pct = (x) => `${x.all}번 중 ${x.changed}번(${((x.changed / x.all) * 100).toFixed(1)}%)`;
const out = [
  `# 기록에서 센 것 (${doc.weeks[0].week_start} ~ ${doc.weeks[n - 1].week_start}, 에디션 ${n}번, 분야 ${list.length}곳)`,
  '',
  '출처: GenRank.com API `/categories/{key}/history`. `node scripts/findings.mjs ledger.json` 으로 다시 셉니다.',
  '',
  '## 1위와 2위의 점수 차, 그리고 바로 다음 에디션',
  '',
  '| 1위와 2위의 점수 차 | 다음 에디션에 1위가 바뀜 | 계산 방법이 그대로인 자리만 |',
  '|---|---|---|',
  ...[[0, 5], [5, 10], [10, 20], [20, 101]].map(([a, b]) => `| ${b > 100 ? `${a}% 이상` : `${a}% 이상 ${b}% 미만`} | ${pct(gapSurvey(list, a, b))} | ${pct(gapSurvey(list, a, b, true))} |`),
  '',
  `5% 이상을 모두 합치면 ${pct(gapSurvey(list, 5, 101))}입니다. 5%는 우리가 정한 선이고, 다음 1위를 맞히는 확률이 아닙니다.`,
  '',
  `마지막 에디션에서 1위와 2위의 점수 차가 5% 미만인 분야는 ${closeAt(list, n - 1).length}곳입니다. ${closeAt(list, n - 1).map((t) => `${t.category.name} ${t.holders[n - 1].gap.toFixed(t.holders[n - 1].gap >= 4.95 ? 2 : 1)}%`).join(', ')}`,
  '',
  '## 첫 에디션에 날짜 없이 쓴 「1위」 문장',
  '',
  '| 에디션 | 계산 방법 | 그날의 1위와 다른 문장 | 한 번이라도 달랐던 문장 |',
  '|---|---|---|---|',
  ...doc.weeks.map((w, i) => `| ${w.week_start} | ${w.methodology_version} | ${list.filter((t) => t.holders[i]?.id !== t.holders[0]?.id).length} | ${list.filter((t) => t.holders.slice(0, i + 1).some((h) => h?.id !== t.holders[0]?.id)).length} |`),
  '',
  `첫 에디션과 마지막 에디션의 1위가 같은 분야는 ${s.ends.same}곳입니다. 그중 ${s.ends.returned}곳은 1위가 중간에 바뀌었다가 처음 이름으로 돌아왔고, ${s.never}곳은 1위가 한 번도 바뀌지 않았습니다. 가장 많이 바뀐 분야: ${[...list].sort((a, b) => changesOf(b).length - changesOf(a).length).slice(0, 3).map((t) => `${t.category.name} ${changesOf(t).length}번`).join(', ')}.`,
  '',
];
process.stdout.write(out.join('\n'));
