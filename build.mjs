// Сборка: src/ → public/. Минификация JS/CSS/HTML, обфускация JS, версии файлов по хэшу содержимого.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const SRC = 'src', OUT = 'public';
const OBFUSCATE = process.env.NO_OBFUSCATE !== '1';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(SRC, OUT, { recursive: true });

let obfuscator = null;
if (OBFUSCATE) {
  try { obfuscator = (await import('javascript-obfuscator')).default; }
  catch { console.warn('⚠ javascript-obfuscator не установлен — выполняется только минификация (npm i).'); }
}
const OBF = {
  compact: true, simplify: true, stringArray: true, stringArrayThreshold: 0.8, stringArrayEncoding: ['base64'],
  stringArrayWrappersCount: 1, stringArrayShuffle: true, rotateStringArray: true, splitStrings: false,
  identifierNamesGenerator: 'hexadecimal', renameGlobals: false, transformObjectKeys: false,
  controlFlowFlattening: false, deadCodeInjection: false, selfDefending: false, debugProtection: false,
  disableConsoleOutput: false, numbersToExpressions: true, unicodeEscapeSequence: false
};
const hashOf = buf => createHash('sha256').update(buf).digest('hex').slice(0, 10);

const assets = join(OUT, 'assets');
const versions = {};
for (const f of readdirSync(assets)) {
  const p = join(assets, f), ext = extname(f);
  if (ext === '.js') {
    const r = await build({ entryPoints: [p], bundle: false, minify: true, legalComments: 'none', target: 'es2019', charset: 'utf8', write: false, drop: ['debugger'] });
    let code = r.outputFiles[0].text;
    if (obfuscator) code = obfuscator.obfuscate(code, OBF).getObfuscatedCode();
    writeFileSync(p, code);
  } else if (ext === '.css') {
    const r = await build({ entryPoints: [p], bundle: false, minify: true, legalComments: 'none', charset: 'utf8', write: false, loader: { '.css': 'css' } });
    writeFileSync(p, r.outputFiles[0].text);
  } else continue;
  versions[f] = hashOf(readFileSync(p));
}

// HTML: подставляем версии по хэшу и сжимаем пробелы
for (const f of readdirSync(OUT)) {
  if (extname(f) !== '.html') continue;
  const p = join(OUT, f);
  let html = readFileSync(p, 'utf8');
  html = html.replace(/(assets\/([\w.-]+))\?v=[\w-]+/g, (m, path, name) => versions[name] ? `${path}?v=${versions[name]}` : m);
  html = html.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\n+/g, '\n');
  writeFileSync(p, html);
}
const total = readdirSync(assets).reduce((n, f) => n + statSync(join(assets, f)).size, 0);
console.log(`✔ Сборка готова: ${OUT}/ (assets ${(total / 1024).toFixed(0)} КБ, обфускация: ${obfuscator ? 'да' : 'нет'})`);
if (!existsSync(join(OUT, 'index.html'))) { console.error('index.html не найден'); process.exit(1); }
