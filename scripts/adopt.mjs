#!/usr/bin/env node
// 老项目收编第一步：盘点现有颜色，而不是设计新颜色。
// 用法：
//   node scripts/adopt.mjs                 扫 src/ app/
//   node scripts/adopt.mjs web admin       指定目录
//   node scripts/adopt.mjs src --top=20    显示前 20
//   node scripts/adopt.mjs src --json      输出原始 JSON（便于管道处理）
import { readdirSync, readFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const args = process.argv.slice(2);
const dirs = args.filter((a) => !a.startsWith('--'));
const ROOTS = dirs.length ? dirs : ['src', 'app'];
const TOP = Number((args.find((a) => a.startsWith('--top=')) || '--top=16').split('=')[1]);
const AS_JSON = args.includes('--json');

const EXTS = new Set(['.css', '.scss', '.less', '.styl', '.ts', '.tsx', '.js', '.jsx', '.vue', '.svelte', '.html', '.astro', '.php']);
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'out', '.next', '.nuxt', '.svelte-kit', 'coverage', 'vendor', 'public', 'tokens']);
const RE = /#[0-9a-fA-F]{3,8}\b|\brgba?\([^)]*\)|\bhsla?\([^)]*\)/g;

function normalize(raw) {
  const s = raw.trim().toLowerCase();
  if (s.startsWith('#')) {
    const h = s.slice(1);
    if (h.length === 3 || h.length === 4) return '#' + [...h].map((c) => c + c).join('');
    return s;
  }
  if (s.startsWith('rgb')) {
    const nums = s.match(/[\d.]+/g);
    if (!nums || nums.length < 3) return s;
    const [r, g, b] = nums.slice(0, 3).map(Number);
    const a = nums.length > 3 ? Number(nums[3]) : 1;
    const hex = '#' + [r, g, b].map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('');
    return a === 1 ? hex : `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  return s.replace(/\s+/g, ' ');
}

function rgbOf(hex) {
  if (!hex.startsWith('#')) return null;
  let h = hex.slice(1);
  if (h.length === 8) h = h.slice(0, 6);
  if (h.length !== 6) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}

function stats(hex) {
  const rgb = rgbOf(hex);
  if (!rgb) return { neutral: null, l: null, chroma: null };
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  const l = (max + min) / 2;
  return { neutral: chroma < 0.1, l, chroma };
}

function hint(hex) {
  const { neutral, l } = stats(hex);
  if (neutral === null) return { text: '半透明层', neutral: false };
  if (neutral) {
    if (l > 0.98) return { text: '背景 / 表面', neutral: true };
    if (l > 0.90) return { text: '浅底 / hover', neutral: true };
    if (l > 0.62) return { text: '边框 / 分隔', neutral: true };
    if (l > 0.40) return { text: '弱文字', neutral: true };
    if (l > 0.18) return { text: '次要文字', neutral: true };
    return { text: '正文文字', neutral: true };
  }
  if (l > 0.88) return { text: '状态底色', neutral: false };
  if (l > 0.75) return { text: '浅色强调', neutral: false };
  if (l > 0.38) return { text: '强调 / 主操作', neutral: false };
  if (l > 0.20) return { text: '深色文字', neutral: false };
  return { text: '深色底', neutral: false };
}

const dw = (s) => [...s].reduce((n, c) => n + (c.codePointAt(0) > 0x2e80 ? 2 : 1), 0);
const pad = (s, w) => s + ' '.repeat(Math.max(0, w - dw(s)));
const padL = (s, w) => ' '.repeat(Math.max(0, w - dw(s))) + s;

const hits = new Map();
let files = 0;

function scan(file) {
  files++;
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(RE)) {
    const v = normalize(m[0]);
    if (!hits.has(v)) hits.set(v, { count: 0, files: new Set() });
    const h = hits.get(v);
    h.count++;
    h.files.add(file);
  }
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
    else if (EXTS.has(extname(e.name))) scan(p);
  }
}

ROOTS.forEach(walk);

const rows = [...hits.entries()]
  .map(([value, h]) => {
    const g = hint(value);
    return { value, count: h.count, fileCount: h.files.size, kind: g.neutral ? '中性' : '彩色', hint: g.text };
  })
  .sort((a, b) => b.count - a.count || b.fileCount - a.fileCount);

if (!rows.length) {
  console.log(`扫描 ${files} 个文件，没有找到写死的颜色值。`);
  console.log('要么项目已经很干净，要么目录不对（默认扫 src/ 和 app/）。');
  process.exit(0);
}

if (AS_JSON) {
  console.log(JSON.stringify(rows, null, 2));
  process.exit(0);
}

const total = rows.reduce((s, r) => s + r.count, 0);
console.log(`扫描 ${files} 个文件 · ${total} 处写死的颜色 · 去重后 ${rows.length} 个值\n`);

const top = rows.slice(0, TOP);
const wCount = Math.max(4, ...top.map((r) => String(r.count).length));
const wValue = Math.max(4, ...top.map((r) => dw(r.value)));

console.log(`${padL('次数', wCount)}  ${padL('文件', 4)}  ${pad('值', wValue)}  倾向`);
console.log('-'.repeat(wCount + 6 + wValue + 14));
for (const r of top) {
  console.log(`${padL(String(r.count), wCount)}  ${padL(String(r.fileCount), 4)}  ${pad(r.value, wValue)}  ${r.hint}`);
}

const rest = rows.slice(TOP);
if (rest.length) {
  const restHits = rest.reduce((s, r) => s + r.count, 0);
  console.log(`\n其余 ${rest.length} 个值共 ${restHits} 处（${((restHits / total) * 100).toFixed(1)}%），多为一次性用色。`);
  console.log(`前 ${top.length} 个值覆盖 ${(((total - restHits) / total) * 100).toFixed(1)}% 的用色。`);
}

const neutralRows = rows.filter((r) => r.kind === '中性');
const colorRows = rows.filter((r) => r.kind === '彩色');
console.log(
  `\n中性色 ${neutralRows.length} 个（${((neutralRows.reduce((s, r) => s + r.count, 0) / total) * 100).toFixed(0)}% 的用色）· 彩色 ${colorRows.length} 个`
);
console.log('中性色数量越少，说明现有界面越统一；彩色多而杂，通常意味着强调色没定过。');
console.log('\n下一步：给高频值起语义名写进 tokens.json，只在新代码里用，老代码先不动。');
console.log('「倾向」按亮度与饱和度猜的，只用来帮你分组，不是命名建议。');
