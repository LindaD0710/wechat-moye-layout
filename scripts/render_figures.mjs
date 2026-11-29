#!/usr/bin/env node
// 正文配图：把一份 figures.json 渲染成和墨夜排版同一套风格的配图（白底、思源宋体大标题、粗描边卡片、话题色高亮）。
// 宽 1080，2 倍导出 → 2160 宽 PNG，公众号里清晰不糊。
//
// 用法：node render_figures.mjs <figures.json> <输出目录> [--style my-style.json] [--html-only]
//   --html-only  只生成 HTML 不截图（没装 Chrome 时可以先看样子）
//
// figures.json 是一个数组，每张图一项，type 五选一：
//   stat     大数字：   { "type":"stat", "number":"62%", "lines":["要求 AI 技能的岗位，","比同类岗位**平均高出 62%**","~去年这个数字是 57%"] }
//   steps    步骤流程： { "type":"steps", "steps":[{"title":"拆","text":"……"},…], "highlight":2 }
//   compare  左右对比： { "type":"compare", "left":{"label":"常见做法","title":"……","rows":["…"]}, "right":{…} }
//   card     信息卡片： { "type":"card", "header":"素材消化卡", "badge":"A 类", "rows":[["核心观点","…"],["选题角度",["反常识","职业升级"]]], "chips":["观点库","金句库"] }
//   numbered 编号清单： { "type":"numbered", "items":[{"title":"……","text":"……"},…] }（大号宋体数字 + 细分隔线，适合「三件事」）
//   points   要点清单： { "type":"points", "items":[{"title":"……","text":"……"},…] }
// 每张图都可以带：file（文件名）、title（\n 换行）、sub（灰色副标题）、takeaway（结论句，[[ ]] 里的字加高亮）、source（出处小字）、tag（右下角小字，默认 AI × MARKETER）、accent（这张图单独换色）
// 文字里：**加粗**；行首 ~ 表示灰色弱化。
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = n => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : null; };
const styleFile = flag('--style');
const htmlOnly = args.includes('--html-only'); if (htmlOnly) args.splice(args.indexOf('--html-only'), 1);
const [jsonArg, outDir] = args;
if (!jsonArg || !outDir) { console.error('用法：node render_figures.mjs <figures.json> <输出目录> [--style my-style.json] [--html-only]'); process.exit(1); }

const ST = styleFile ? JSON.parse(fs.readFileSync(styleFile, 'utf8')) : {};
const INK = ST.ink || '#221A12';
const MUTED = '#8C7B66';
const LINE = '#E6DDCB';
const PAPER = ST.paper || '#F2EDE2';
const DEFAULT_ACCENT = ST.accent || '#D8FF00';
const TAG = ST.figure_tag || 'AI × MARKETER';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const line = s => s.startsWith('~') ? `<div class="mut">${rich(s.slice(1))}</div>` : `<div>${rich(s)}</div>`;
const hl = s => rich(s).replace(/\[\[(.+?)\]\]/g, '<span class="hl">$1</span>');

const blocks = {
  stat: f => `<div class="stat"><div class="num">${esc(f.number)}</div><div class="side">${(f.lines || []).map(line).join('')}</div></div>`,
  steps: f => `<div class="steps">${f.steps.map((s, i) =>
    `${i ? '<div class="arrow">→</div>' : ''}<div class="step${f.highlight === i + 1 ? ' on' : ''}"><div class="n">${i + 1}</div><div class="t">${rich(s.title)}</div><div class="d">${rich(s.text || '')}</div></div>`).join('')}</div>`,
  compare: f => `<div class="cmp">${['left', 'right'].map(k => { const c = f[k]; return `<div class="col ${k}"><div class="head"><div class="lb">${esc(c.label || '')}</div><div class="tt">${rich(c.title)}</div></div><div class="rows">${c.rows.map(r => `<div class="r">${rich(r)}</div>`).join('')}</div></div>`; }).join('')}</div>`,
  card: f => `<div class="card"><div class="head"><span>${rich(f.header)}</span>${f.badge ? `<span class="badge">${esc(f.badge)}</span>` : ''}</div>${f.rows.map(([k, v]) =>
    `<div class="kv"><div class="k">${esc(k)}</div><div class="v">${Array.isArray(v) ? v.map((t, i) => `<span class="tagc${i ? '' : ' on'}">${esc(t)}</span>`).join('') : rich(v)}</div></div>`).join('')}</div>${f.chips ? `<div class="chips">${f.chips.map(c => `<div>${esc(c)}</div>`).join('')}</div>` : ''}`,
  numbered: f => `<div class="nums">${f.items.map((it, i) => `<div class="nr"><div class="nn">${i + 1}</div><div><div class="nt">${rich(it.title)}</div>${it.text ? `<div class="nd">${rich(it.text)}</div>` : ''}</div></div>`).join('')}</div>`,
  points: f => `<div class="pts">${f.items.map((it, i) => `<div class="pt"><div class="pn">${String(i + 1).padStart(2, '0')}</div><div><div class="pt-t">${rich(it.title)}</div>${it.text ? `<div class="pt-d">${rich(it.text)}</div>` : ''}</div></div>`).join('')}</div>`,
};

const page = f => {
  const A = f.accent || DEFAULT_ACCENT;
  if (!blocks[f.type]) throw new Error(`不认识的 type：${f.type}`);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'SH';src:url('${path.resolve(path.dirname(new URL(import.meta.url).pathname), '../fonts/SourceHanSerifSC-Heavy.otf')}'),local('Source Han Serif SC Heavy'),local('SourceHanSerifSC-Heavy'),local('Noto Serif CJK SC Black'),local('Noto Serif CJK SC Bold');}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;background:#fff;color:${INK};font-family:'Source Han Sans SC','Noto Sans CJK SC','PingFang SC',sans-serif}
.fig{padding:64px 72px 40px;background:#fff}
.title{font-family:'SH','Source Han Serif SC','Noto Serif CJK SC',serif;font-weight:900;font-size:56px;line-height:1.22;white-space:pre-line}
.sub{color:${MUTED};font-size:24px;margin-top:20px}
.body{margin-top:56px}
b{font-weight:900}
.mut{color:${MUTED}}
.hl{background:${A};padding:2px 10px;border-radius:4px}
.box{border:3px solid ${INK};border-radius:16px}
/* stat */
.stat{display:flex;align-items:center;gap:40px}
.num{border:3px solid ${INK};border-radius:16px;background:${A};font-family:'SH',serif;font-weight:900;font-size:180px;line-height:1;padding:40px 44px;white-space:nowrap}
.side{font-size:28px;line-height:1.6}
/* steps */
.steps{display:flex;align-items:stretch;gap:14px}
.step{flex:1;border:3px solid ${INK};border-radius:16px;padding:30px 26px;background:#fff}
.step.on{background:${A}}
.step .n{font-family:'SH',serif;font-weight:900;font-size:64px;line-height:1}
.step .t{font-family:'SH',serif;font-weight:900;font-size:36px;margin:20px 0 16px}
.step .d{font-size:22px;line-height:1.6}
.arrow{align-self:center;font-size:40px;font-weight:900}
/* compare */
.cmp{display:flex;gap:24px}
.col{flex:1;border:3px solid ${INK};border-radius:16px;overflow:hidden}
.col .head{padding:26px 28px;border-bottom:3px solid ${INK};background:${PAPER}}
.col.right .head{background:${A}}
.col .lb{font-size:20px;color:${MUTED}}
.col.right .lb{color:${INK}}
.col .tt{font-family:'SH',serif;font-weight:900;font-size:34px;margin-top:10px}
.col .rows{padding:6px 28px 14px}
.col .r{font-size:24px;padding:18px 0;border-bottom:2px solid ${LINE}}
.col.left .r{color:${MUTED}}
/* card */
.card{border:3px solid ${INK};border-radius:16px;overflow:hidden}
.card .head{display:flex;justify-content:space-between;align-items:center;background:${A};border-bottom:3px solid ${INK};padding:22px 28px;font-family:'SH',serif;font-weight:900;font-size:30px}
.badge{border:3px solid ${INK};border-radius:10px;background:#fff;padding:4px 16px;font-size:28px}
.kv{display:flex;gap:40px;align-items:center;margin:0 28px;padding:20px 0;border-bottom:2px solid ${LINE}}
.kv .k{width:130px;flex:none;font-weight:900;font-size:22px}
.kv .v{font-size:22px;color:${MUTED};display:flex;gap:10px;flex-wrap:wrap}
.tagc{border:2px solid ${INK};border-radius:8px;padding:4px 14px;color:${INK}}
.tagc.on{background:${A}}
.chips{display:flex;gap:16px;margin-top:20px}
.chips div{flex:1;border:3px solid ${INK};border-radius:14px;text-align:center;padding:18px 6px;font-size:22px}
/* points */
.pts{border-top:3px solid ${INK}}
.pt{display:flex;gap:28px;padding:26px 0;border-bottom:2px solid ${LINE}}
.pn{font-family:'SH',serif;font-weight:900;font-size:34px;background:${INK};color:${A};border-radius:8px;padding:4px 12px;height:fit-content}
.pt-t{font-family:'SH',serif;font-weight:900;font-size:30px;line-height:1.35}
.pt-d{font-size:22px;color:${MUTED};margin-top:8px;line-height:1.6}
/* numbered */
.nums{border-top:2px solid ${LINE}}
.nr{display:flex;gap:44px;align-items:flex-start;padding:30px 0;border-bottom:2px solid ${LINE}}
.nn{font-family:'SH',serif;font-weight:900;font-size:64px;line-height:1;width:30px}
.nt{font-family:'SH',serif;font-weight:900;font-size:36px;line-height:1.3}
.nd{font-size:22px;color:${MUTED};margin-top:12px;line-height:1.6}
/* foot */
.take{margin-top:44px;font-size:30px;font-weight:700;line-height:1.5;text-align:${f.type === 'steps' ? 'center' : 'left'}}
.take.bar{border-left:8px solid ${A};padding-left:22px;text-align:left}
.src{margin-top:36px;color:${MUTED};font-size:18px;line-height:1.6}
.tagline{margin-top:22px;text-align:right;color:#B5A78F;font-size:18px;letter-spacing:.3em}
</style></head><body><div class="fig">
${f.title ? `<div class="title">${esc(f.title)}</div>` : ''}
${f.sub ? `<div class="sub">${rich(f.sub)}</div>` : ''}
<div class="body">${blocks[f.type](f)}</div>
${f.takeaway ? `<div class="take${['compare', 'card', 'numbered'].includes(f.type) ? ' bar' : ''}">${hl(f.takeaway)}</div>` : ''}
${f.source ? `<div class="src">${rich(f.source)}</div>` : ''}
<div class="tagline">${esc(f.tag || TAG)}</div>
</div></body></html>`;
};

const figs = JSON.parse(fs.readFileSync(jsonArg, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });
const jobs = figs.map((f, i) => {
  const name = (f.file || `${i + 1}-配图`).replace(/\.(png|jpg)$/i, '');
  const html = path.resolve(outDir, `${name}.html`);
  fs.writeFileSync(html, page(f));
  return { html, png: path.resolve(outDir, `${name}.png`) };
});
if (htmlOnly) { jobs.forEach(j => console.log('→', j.html)); process.exit(0); }

const { default: puppeteer } = await import('puppeteer-core');
const candidates = [process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter(Boolean);
const executablePath = candidates.find(p => fs.existsSync(p));
if (!executablePath) { console.error('没找到 Chrome，请设置 CHROME_PATH；或加 --html-only 先看 HTML'); process.exit(1); }
const browser = await puppeteer.launch({ executablePath, headless: 'new', args: ['--hide-scrollbars', '--font-render-hinting=none'] });
const tab = await browser.newPage();
await tab.setViewport({ width: 1080, height: 800, deviceScaleFactor: 2 });
for (const j of jobs) {
  await tab.goto('file://' + j.html, { waitUntil: 'networkidle0' });
  await tab.evaluate(() => document.fonts.ready);
  await (await tab.$('.fig')).screenshot({ path: j.png });
  fs.unlinkSync(j.html);
  console.log('→', j.png);
}
await browser.close();
