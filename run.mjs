// Лёгкие проверки без зависимостей: npm test
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const step = (name, ok, info = '') => { console.log(`${ok ? '✔' : '✘'} ${name}${info ? ' — ' + info : ''}`); if (!ok) failed++; };

// 1. Синтаксис всех JS
for (const f of readdirSync(join(root, 'src/assets')).filter(f => f.endsWith('.js'))) {
  const r = spawnSync(process.execPath, ['--check', join(root, 'src/assets', f)]);
  step(`синтаксис ${f}`, r.status === 0, r.stderr.toString().split('\n')[0]);
}
// 2. HTML: нет inline-скриптов (строгий CSP) и все ассеты существуют
for (const f of readdirSync(join(root, 'src')).filter(f => f.endsWith('.html'))) {
  const html = readFileSync(join(root, 'src', f), 'utf8');
  const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].filter(m => m[1].trim());
  const inlineHandlers = /\son(click|load|error|submit)=/i.test(html);
  step(`${f}: без inline-скриптов`, !inline.length && !inlineHandlers);
  const missing = [...html.matchAll(/(?:src|href)="\/?(assets\/[\w.-]+)/g)].map(m => m[1]).filter(a => !existsSync(join(root, 'src', a)));
  step(`${f}: ассеты на месте`, !missing.length, missing.join(', '));
}
// 3. Генераторы заданий и проверка ответов
for (const t of ['harness.cjs', 'deep.cjs']) {
  const r = spawnSync(process.execPath, [join(root, 'tests', t)], { encoding: 'utf8' });
  step(`тесты заданий (${t})`, r.status === 0, r.status === 0 ? '' : (r.stdout + r.stderr).slice(0, 400));
}
process.exit(failed ? 1 : 0);
