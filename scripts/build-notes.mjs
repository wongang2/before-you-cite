// 각주 노트를 만든다: public/notes/<질문>.json, index.json, questions.json
//   node scripts/build-notes.mjs --bulk a.json [--bulk b.json] --pages <받아 둔 본문 폴더> --questions <전국 질문 목록> --out public/notes
// --pages 를 주면 그 폴더만 읽고 새로 받지 않는다. --bulk 없이 질문 주소를 나열하면 GENRANK_API_KEY 로 답을 받는다.
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findDisclosure } from '../src/disclosure.js';
import { reduceAnswers, noteFrom, readableTargets, statsOf, byState } from '../src/notes.js';
import { decodeHtml, openArticles, LIMITS } from '../src/open.js';

/** 본문을 받을 때 쓴 파일 이름 규칙 */
export function pageName(url) {
  const p = new URL(url);
  let canon = url.split('#')[0];
  if (p.host.toLowerCase().includes('blog.naver.com')) {
    const m = /^\/([^/]+)\/(\d+)/.exec(p.pathname);
    const id = m ? m[1] : p.searchParams.get('blogId');
    const no = m ? m[2] : p.searchParams.get('logNo');
    if (id && no) canon = `https://m.blog.naver.com/${id}/${no}`;
  }
  return `${createHash('sha1').update(canon).digest('hex').slice(0, 20)}.html`;
}

/** 고르는 칸의 12개: 인용문이 있고 표시 글을 댄 답이 많은 질문, 분야는 겹치지 않게 */
export function pickFeatured(notes, n = 12) {
  const score = (x) => {
    const q = x.answers.filter((a) => a.quote);
    return q.filter((a) => byState(a, 'noted').length).length * 100 + q.length * 10 + Math.min(9, q.reduce((s, a) => s + byState(a, 'noted').length, 0));
  };
  const used = new Set();
  const out = [];
  for (const x of [...notes].sort((a, b) => score(b) - score(a) || a.slug.localeCompare(b.slug))) {
    const group = x.category.split('-').slice(0, 2).join('-') || x.slug;
    if (used.has(group) || !x.answers.some((a) => a.quote && byState(a, 'noted').length)) continue;
    used.add(group);
    out.push(x.slug);
    if (out.length === n) break;
  }
  return out;
}

/** results: 묶음 응답의 질문들(root 칸이 있으면 무작위 표본). lookup 으로 글 상태를 붙인다 */
export function buildNotes(results, week, lookup) {
  const bySlug = new Map();
  for (const r of results) {
    const slug = r.question?.slug;
    if (r.week_start !== week || !/^[\w-]{1,120}$/.test(slug || '')) continue;
    if (!bySlug.has(slug) || r.root) bySlug.set(slug, r);
  }
  const notes = [];
  const sample = { products: [], services: [] };
  for (const [slug, r] of [...bySlug].sort(([a], [b]) => a.localeCompare(b))) {
    const note = noteFrom(slug, reduceAnswers(r), lookup);
    if (!note.answers.length) continue;
    notes.push(note);
    sample[r.root]?.push(note);
  }
  const index = {
    week,
    featured: pickFeatured(notes),
    questions: notes.map((n) => ({ slug: n.slug, text: n.text, category: n.category, noted: new Set(n.answers.flatMap((a) => byState(a, 'noted').map((s) => s.url))).size, answers: n.answers.length })),
    totals: { products: statsOf(sample.products), services: statsOf(sample.services) },
  };
  return { notes, index };
}

async function main(argv) {
  const opt = { bulk: [], slugs: [], out: 'public/notes', week: '2026-12-20' };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--')) opt.slugs.push(argv[i]);
    else if (k === 'bulk') opt.bulk.push(argv[++i]);
    else opt[k] = argv[++i];
  }
  let results = [];
  for (const f of opt.bulk) results.push(...JSON.parse(await readFile(f, 'utf8')).results);
  if (opt.slugs.length) {
    if (opt.bulk.length) results = results.filter((r) => opt.slugs.includes(r.question?.slug));
    else {
      const { genrankFetch } = await import('../src/genrank.js');
      for (const s of opt.slugs) results.push(await genrankFetch(process.env, `/questions/${encodeURIComponent(s)}/results`));
    }
  }
  if (!results.length) throw new Error('질문이 없습니다. --bulk 파일이나 질문 주소를 주세요');

  const found = new Map();
  const targets = [...new Set(results.filter((r) => r.week_start === opt.week).flatMap((r) => readableTargets(reduceAnswers(r).answers)))];
  const originals = new Map(results.flatMap((r) => reduceAnswers(r).answers.flatMap((a) => a.cites.map((c) => [c.url, c.url]))));
  let lookup;
  if (opt.pages) {
    const have = new Set(await readdir(opt.pages));
    lookup = (target, url) => {
      if (!found.has(target)) found.set(target, undefined);
      if (found.get(target) !== undefined) return found.get(target);
      const name = [originals.get(url) || url, target].map(pageName).find((x) => have.has(x));
      if (!name) return undefined;
      let d;
      try { d = findDisclosure(decodeHtml(readFileSync(join(opt.pages, name)))); } catch { return undefined; }
      found.set(target, d);
      return d;
    };
  } else {
    for (let i = 0; i < targets.length; i += LIMITS.articles) {
      const part = await openArticles(targets.slice(i, i + LIMITS.articles), { limits: { ...LIMITS, ms: 60000, fetches: 200 } });
      for (const [k, v] of part) found.set(k, v);
    }
    lookup = (target) => found.get(target);
  }

  const { notes, index } = buildNotes(results, opt.week, lookup);
  // --first <질문 주소>: 첫 화면에 펼칠 질문을 손으로 정할 때
  if (opt.first && notes.some((x) => x.slug === opt.first)) index.featured = [opt.first, ...index.featured.filter((x) => x !== opt.first)].slice(0, 12);
  await mkdir(opt.out, { recursive: true });
  for (const f of await readdir(opt.out)) if (f.endsWith('.json') && f !== 'questions.json') await rm(join(opt.out, f));
  for (const n of notes) await writeFile(join(opt.out, `${n.slug}.json`), JSON.stringify(n));
  await writeFile(join(opt.out, 'index.json'), JSON.stringify(index));
  if (opt.questions) {
    const all = JSON.parse(await readFile(opt.questions, 'utf8'));
    await writeFile(join(opt.out, 'questions.json'), JSON.stringify(Object.entries(all).filter(([s]) => /^[\w-]{1,120}$/.test(s)).map(([s, v]) => [s, v.text])));
  }
  console.log(JSON.stringify({ notes: notes.length, featured: index.featured.length, totals: index.totals }, null, 1));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main(process.argv.slice(2));
