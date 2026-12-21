// Cloudflare Pages(advanced mode) 용 묶음: public/ 정적 파일 + src/worker.js 를 _worker.js 하나로.
// /api/* 는 워커 코드가, 나머지는 env.ASSETS.fetch(Pages 가 붙여 줌)가 처리한다.
import { build } from 'esbuild';
import { cp, rm, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist-pages');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(join(root, 'public'), out, { recursive: true });
await build({ entryPoints: [join(root, 'src/worker.js')], bundle: true, format: 'esm', platform: 'neutral', target: 'es2022', outfile: join(out, '_worker.js'), logLevel: 'info' });
