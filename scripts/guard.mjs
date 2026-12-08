#!/usr/bin/env node
// 零依赖的颜色守卫：扫描源码里有没有写死的颜色值。
// 用法：node scripts/guard.mjs [目录...]   默认扫 src 和 app
// 某一行确实需要例外，在上一行写：// token-guard-disable-next-line
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const ROOTS = process.argv.slice(2);
const TARGETS = ROOTS.length ? ROOTS : ['src', 'app'];
const EXTS = new Set(['.css', '.scss', '.ts', '.tsx', '.js', '.jsx', '.vue', '.svelte', '.html']);
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'out', '.next', 'tokens']);

const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const FUNC = /\b(rgba?|hsla?)\s*\(/g;

const problems = [];

function check(file) {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (lines[i - 1]?.includes('token-guard-disable-next-line')) return;
    if (line.trim().startsWith('//') || line.trim().startsWith('*')) return;

    for (const m of line.matchAll(HEX)) {
      const v = m[0];
      if (v.length <= 5 && !/[a-fA-F]/.test(v.slice(1))) continue;
      problems.push({ file, line: i + 1, text: v, col: m.index });
    }
    for (const m of line.matchAll(FUNC)) {
      problems.push({ file, line: i + 1, text: m[0].replace(/\s*\($/, '('), col: m.index });
    }
  });
}

function walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (SKIP.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (EXTS.has(extname(e.name))) check(p);
  }
}

TARGETS.forEach(walk);

if (!problems.length) {
  console.log('通过：没有发现写死的颜色值。');
  process.exit(0);
}

const cwd = process.cwd();
for (const p of problems) {
  console.log(`${relative(cwd, p.file)}:${p.line}  写死了颜色 ${p.text}`);
}
console.log(`\n共 ${problems.length} 处。请改用 var(--color-*) token，见 DESIGN.md 第 7 节。`);
process.exit(1);
