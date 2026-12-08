#!/usr/bin/env node
// tokens.json -> tokens.css
// 零依赖。改完 tokens.json 跑一次：node tokens/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const t = JSON.parse(readFileSync(join(here, 'tokens.json'), 'utf8'));

const lines = [];
const block = (selector, decls, indent = '') => {
  if (!decls.length) return;
  lines.push(`${indent}${selector} {`);
  for (const d of decls) lines.push(`${indent}  ${d}`);
  lines.push(`${indent}}`);
  lines.push('');
};

const colors = (theme) =>
  Object.entries(theme).map(([k, v]) => `--color-${k}: ${v};`);

const shadows = (theme) =>
  Object.entries(theme).map(([k, v]) => `--shadow-${k}: ${v};`);

const statics = [
  ...Object.entries(t.font).map(([k, v]) => `--font-${k}: ${v};`),
  ...Object.entries(t.weight).map(([k, v]) => `--weight-${k}: ${v};`),
  ...Object.entries(t.text).map(([k, v]) => `--text-${k}: ${v};`),
  ...Object.entries(t.leading).map(([k, v]) => `--leading-${k}: ${v};`),
  ...Object.entries(t.measure).map(([k, v]) => `--measure-${k}: ${v};`),
  ...Object.entries(t.space).map(([k, v]) => `--space-${k}: ${v};`),
  ...Object.entries(t.radius).map(([k, v]) => `--radius-${k}: ${v};`),
  ...Object.entries(t.duration).map(([k, v]) => `--duration-${k}: ${v};`),
  ...Object.entries(t.ease).map(([k, v]) => `--ease-${k}: ${v};`),
  ...Object.entries(t.z).map(([k, v]) => `--z-${k}: ${v};`),
];

const darkDecls = [...colors(t.theme.dark), ...shadows(t.shadow.dark)];

lines.push(`/* 由 tokens.json 生成，不要手改。改 tokens.json 后跑 node tokens/build.mjs */`);
lines.push('');
block(':root', [
  'color-scheme: light;',
  ...statics,
  '',
  ...colors(t.theme.light),
  ...shadows(t.shadow.light),
]);
block('[data-theme="dark"]', ['color-scheme: dark;', ...darkDecls]);
lines.push('@media (prefers-color-scheme: dark) {');
block(':root:not([data-theme="light"])', ['color-scheme: dark;', ...darkDecls], '  ');
lines.push('}');

writeFileSync(join(here, 'tokens.css'), lines.join('\n').trimEnd() + '\n', 'utf8');

const n = (o) => Object.keys(o).length;
console.log(
  `tokens.css 已生成 · 颜色 ${n(t.theme.light)} 个 / 主题 2 套 · 尺寸 ${n(t.text)} 档 · 间距 ${n(t.space)} 档`
);
