# gpt-desktop · 视觉规范起点

一套最小可用的设计规范：**一页决策文档 + 一份 token 数据源 + 一条自动检查规则**。

不是品牌手册。不包含 logo、插画、宣传物料——那些等你有了用户再说。

## 目录

```
gpt-desktop/
├─ DESIGN.md            决策层：为什么这么设计（人读）
├─ tokens/
│  ├─ tokens.json       唯一数据源，改这里
│  ├─ build.mjs         生成器，零依赖
│  └─ tokens.css        生成物，不要手改
├─ scripts/
│  ├─ guard.mjs         颜色守卫，扫到硬编码颜色就报错
│  └─ adopt.mjs         老项目盘点：统计现有颜色频次，反推真 token
└─ preview.html         规范预览页，直接在浏览器打开
```

## 30 秒上手

1. 用浏览器打开 `preview.html`，点右上角切亮色 / 暗色，看一遍。
2. 改 `tokens/tokens.json` 里的 `--color-accent`（现在是我给的墨青 `#1a6e7c`）。
3. 跑 `node tokens/build.mjs`，刷新预览页。
4. 觉得顺眼就定下来；不顺眼继续改，改 token 的成本是一行。

## 三层怎么用

**决策层 `DESIGN.md`** — 每次想改样式前先读第 3、4 节。它记录的是「为什么」，防止你三个月后推翻自己。里面有禁止清单和提交前自检，可以直接当 review checklist。

**实现层 `tokens.json`** — 代码里只允许出现 `var(--color-*)`、`var(--space-*)` 这类引用，不允许出现字面颜色值。`tokens.css` 由脚本生成，亮暗两套主题通过 `<html data-theme="light|dark">` 切换，不设属性时跟随系统。

**执行层 `guard.mjs`** — 零依赖，不需要装任何东西：

```bash
node scripts/guard.mjs          # 默认扫 src/ 和 app/
node scripts/guard.mjs ui lib   # 或指定目录
```

扫到 `#fff`、`rgb(...)`、`hsl(...)` 就列出行号并返回非零退出码，可以挂进 CI 或 git pre-commit。确实需要例外的行，在上一行写 `// token-guard-disable-next-line`。

## 用在老项目上：收编，不是重建

老项目和新项目的顺序正好相反。新项目先定规范再写 UI（成本为零），老项目先盘点现状再收编（成本已经沉没）。**别一上来全量替换**——回归测试炸一次，团队就会认定规范是添麻烦，半年内没人再提。

**第 1 步：盘点，不是设计**

```bash
node scripts/adopt.mjs src admin
```

它把代码里所有写死的颜色抽出来统计频次，按亮度分组成「背景 / 边框 / 文字 / 强调」，并告诉你中性色有几个、彩色有几个。你会看到类似这样：

```
扫描 142 个文件 · 863 处写死的颜色 · 去重后 67 个值

次数  文件  值        倾向
   4     2  #ffffff   背景 / 表面
   2     2  #1f2328   正文文字
   2     2  #d0d7de   边框 / 分隔
   2     1  #0969da   强调 / 主操作
   ...

中性色 6 个（58% 的用色）· 彩色 7 个
```

关键结论通常就一句：**几十个颜色里，真正在用的只有十来个。** 这十来个才是你的真 token，不是你现在想出来的那套。

**第 2 步：映射。** 给高频值起语义名写进 `tokens.json`，低频孤立的一次性用色先不管，让它们自生自灭。

**第 3 步：增量强制。** 只在新代码和正在改的页面用 token，老代码一律不动。

**第 4 步：守卫限定范围。** 别扫全项目，只扫新目录：

```bash
node scripts/guard.mjs src/features/new-module
```

CI 一上来就全红，人第一件事就是把守卫关掉。

## 什么时候不该引入

老项目符合任一条，规范就是纯成本，别做：

- 项目寿命不到半年，或已进入只改 bug 的维护期
- 团队一两个人，且没有新功能要加
- 产品本身准备重构或重写

新项目也一样：纯后端、CLI、无界面的，这套东西用不上。

## 接进技术栈

**Electron / Tauri / 纯 Web 都一样**：把 `tokens/tokens.css` 在入口引入一次，之后全部走 CSS 变量。因为它只是 CSS，不绑定框架。

```js
import './tokens/tokens.css';
```

**Tailwind**（v4）在 CSS 里做映射，不要另抄一份色板：

```css
@import "tailwindcss";
@import "./tokens/tokens.css";

@theme {
  --color-bg: var(--color-bg);
  --color-fg: var(--color-text-primary);
  --color-accent: var(--color-accent);
  --radius-lg: var(--radius-lg);
}
```

**主题切换**：Electron 里跟随系统用 `nativeTheme`，把结果写到 `document.documentElement.dataset.theme`；Tauri 用 `window.matchMedia('(prefers-color-scheme: dark)')` 即可，CSS 已经处理了默认情况。

## 加进 package.json

项目脚手架建好之后，把这两条合并进去：

```json
{
  "scripts": {
    "tokens": "node tokens/build.mjs",
    "guard": "node scripts/guard.mjs"
  }
}
```

## 顺手装一个通用审美兜底

```bash
npx impeccable install
```

Apache 2.0，免费档够用。它给的是**通用判断力**（会拦紫渐变、玻璃拟态、模板化排版这类 AI 味），不替代你的 token。装完在 agent 里可以用 `polish`、`critique`、`audit` 这几个命令。

## 下一步

现在只有前两层。等你有 3-5 个真实页面之后，再补第三层里「token 之外」的规则，比如：

- 消息列表的虚拟滚动阈值
- 流式输出的字符节流间隔
- 侧栏折叠后的最小宽度
- 空状态、错误态、加载态的固定写法

这些从真实问题里长出来，不要提前编。

参考 [nexu-io/open-design](https://github.com/nexu-io/open-design) 的 `design-systems/` 和它的「生成后自检打分」机制，那套思路值得抄结构，不值得抄实现。
