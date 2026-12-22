import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crc32, inflateSync } from 'node:zlib';
import { hasGlyph, livePng, parseAtlas } from '../src/png.js';
import { liveNotes, liveParts } from '../src/live.js';

const atlas = parseAtlas(readFileSync(new URL('../public/glyphs/atlas.bin', import.meta.url)));
const base = { state: 'holds', ok: true, name: '삼성카드', now: '삼성카드', cat: '신용카드', citedWeek: '2026-10-25', week: '2026-12-20' };
const changed = { ...base, state: 'changed', ok: false, now: '현대카드' };

/** 서명·CRC 를 확인하며 풀어 화소 색인과 팔레트를 돌려준다 */
function decode(png) {
  const b = Buffer.from(png);
  assert.deepEqual([...b.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const chunks = {};
  for (let at = 8; at < b.length;) {
    const len = b.readUInt32BE(at);
    assert.equal(b.readUInt32BE(at + 8 + len), crc32(b.subarray(at + 4, at + 8 + len)));
    chunks[b.toString('ascii', at + 4, at + 8)] = b.subarray(at + 8, at + 8 + len);
    at += 12 + len;
  }
  assert.deepEqual(Object.keys(chunks), ['IHDR', 'PLTE', 'IDAT', 'IEND']);
  const width = chunks.IHDR.readUInt32BE(0), height = chunks.IHDR.readUInt32BE(4);
  assert.deepEqual([...chunks.IHDR.subarray(8)], [8, 3, 0, 0, 0]);
  const raw = inflateSync(chunks.IDAT);
  assert.equal(raw.length, (width + 1) * height);
  const rows = Array.from({ length: height }, (_, y) => raw.subarray(y * (width + 1), (y + 1) * (width + 1)));
  for (const r of rows) assert.equal(r[0], 0);
  return { width, height, rows: rows.map((r) => r.subarray(1)), plte: chunks.PLTE };
}

const hasColor = ({ rows, plte }, hex) => rows.some((r) => r.some((i) => plte.subarray(i * 3, i * 3 + 3).toString('hex') === hex));
/** 좌우 여백(40px)에 글자가 없어야 한다. 글리프 곁여백 몇 화소는 봐준다 */
const inside = ({ width, rows }) => rows.every((r) => r.subarray(0, 34).every((v) => !v) && r.subarray(width - 34).every((v) => !v));

test('서명·IHDR·CRC·줄 길이', async () => {
  const img = decode(await livePng(base, atlas));
  assert.equal(img.width, 840);
  assert.ok(inside(img));
});

test('틀린 문장에만 빨강, 옛 이름은 회색', async () => {
  const bad = decode(await livePng(changed, atlas));
  const good = decode(await livePng(base, atlas));
  assert.ok(hasColor(bad, 'cf2417'));
  assert.ok(hasColor(bad, '6f675d'));
  assert.ok(!hasColor(good, 'cf2417'));
  assert.ok(!hasColor(good, '6f675d'));
});

test('없는 글자·긴 이름·빈 이름·꺾쇠·기록 없음에서도 폭을 넘지 않는다', async () => {
  const names = ['뷁똠 漢字 😀', '가'.repeat(120), 'Supercalifragilistic'.repeat(8), 'W'.repeat(5000), '', '   ', '<b>「A&B」</b>', 'a\nb\tc', '삼성'.normalize('NFD')];
  for (const name of names) {
    for (const s of [{ ...base, name, now: name }, { ...changed, name, now: name, cat: name }, { ...base, ok: false, name, now: null }]) {
      const img = decode(await livePng(s, atlas));
      assert.ok(inside(img), `넘침: ${name.slice(0, 20)}`);
      assert.ok(img.height < 5000);
    }
  }
});

test('고정 문구의 모든 글자가 아틀라스에 있다', () => {
  const states = [base, changed, { ...changed, state: 'not_then' }, { ...base, ok: false, now: null }];
  for (const s of states) {
    for (const ch of liveNotes(s).join('')) assert.ok(hasGlyph(atlas, 28, ch), `작은 글씨에 없음: ${ch}`);
    for (const ch of liveParts(s).map(([x]) => x).join('')) assert.ok(hasGlyph(atlas, 48, ch), `문장 글씨에 없음: ${ch}`);
  }
});

test('없는 글자는 네모로 그린다', async () => {
  assert.deepEqual(await livePng({ ...base, name: '漢' }, atlas), await livePng({ ...base, name: '□' }, atlas));
});

test('아틀라스가 아니면 거절', () => {
  assert.throws(() => parseAtlas(new ArrayBuffer(16)), /bad glyph atlas/);
});
