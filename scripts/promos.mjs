import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'screenshots', 'promo');
const iconPath = path.join(root, 'public', 'icons', 'icon128.png');
const iconDataUri = `data:image/png;base64,${fs.readFileSync(iconPath).toString('base64')}`;

fs.mkdirSync(outDir, { recursive: true });

const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const baseCss = `
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: ${FONT};
    color: #e6f0f3;
    -webkit-font-smoothing: antialiased;
    overflow: hidden;
  }
  .canvas {
    position: relative;
    overflow: hidden;
    background:
      radial-gradient(1100px 620px at 88% 6%, rgba(79, 160, 184, 0.32), transparent 62%),
      radial-gradient(820px 560px at 4% 100%, rgba(45, 212, 167, 0.22), transparent 60%),
      linear-gradient(135deg, #041d1a 0%, #062c28 42%, #0a3f37 72%, #0a4a3d 100%);
  }
  .bg-pattern {
    position: absolute;
    inset: -24px;
    background-image:
      linear-gradient(rgba(230, 240, 243, 0.045) 1px, transparent 1px),
      linear-gradient(90deg, rgba(230, 240, 243, 0.045) 1px, transparent 1px);
    background-size: 28px 28px;
    mask-image: radial-gradient(ellipse at center, black 35%, transparent 82%);
    -webkit-mask-image: radial-gradient(ellipse at center, black 35%, transparent 82%);
  }
  .glow {
    position: absolute;
    border-radius: 999px;
    filter: blur(64px);
    pointer-events: none;
  }
  .icon {
    display: block;
    border-radius: 22%;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(255, 255, 255, 0.12);
  }
  .cell-grid {
    display: grid;
    grid-auto-rows: 1fr;
  }
  .cell {
    position: relative;
    border-radius: 3px;
  }
  .cell.lived {
    background: linear-gradient(135deg, #2dd4a7 0%, #34d399 100%);
  }
  .cell.remaining {
    background: rgba(230, 240, 243, 0.14);
  }
  .cell.current {
    box-shadow: 0 0 0 2px #fbbf24, 0 0 14px rgba(251, 191, 36, 0.7);
    z-index: 1;
  }
  .cell.milestone::after {
    content: '';
    position: absolute;
    inset: 22%;
    border-radius: 999px;
    background: var(--dot, #ffafcc);
    box-shadow: 0 0 0 1.5px rgba(4, 29, 26, 0.8);
  }
`;

function cellMarkup({
  count,
  lived,
  current,
  milestones = {},
  cols,
  gap,
  cellSize,
  cellRadius = 3,
}) {
  const cells = [];
  for (let i = 0; i < count; i++) {
    const classes = ['cell', i < lived ? 'lived' : 'remaining'];
    if (i === current) classes.push('current');
    const dot = milestones[i];
    let style = '';
    if (dot) {
      classes.push('milestone');
      style = ` style="--dot:${dot}"`;
    }
    cells.push(
      `<div class="${classes.join(' ')}"${style}></div>`,
    );
  }
  const rows = Math.ceil(count / cols);
  return `<div class="cell-grid" style="grid-template-columns:repeat(${cols}, ${cellSize}px); grid-template-rows:repeat(${rows}, ${cellSize}px); gap:${gap}px; border-radius:${cellRadius}px">${cells.join('')}</div>`;
}

const smallGrid = cellMarkup({
  count: 52,
  lived: 23,
  current: 23,
  milestones: { 27: '#ffafcc', 31: '#cdb4db', 38: '#a2d2ff' },
  cols: 13,
  gap: 4,
  cellSize: 18,
  cellRadius: 3,
});

const marqueeGrid = cellMarkup({
  count: 26 * 8,
  lived: 94,
  current: 94,
  milestones: {
    101: '#ffafcc',
    108: '#cdb4db',
    121: '#a2d2ff',
    142: '#ffc8dd',
    167: '#cdb4db',
  },
  cols: 26,
  gap: 4,
  cellSize: 14,
  cellRadius: 3,
});

const smallHtml = `<!doctype html>
<html><head><meta charset="utf-8"><style>
  ${baseCss}
  .canvas { width: 440px; height: 280px; padding: 22px 26px; display: flex; flex-direction: column; }
  .glow.one { width: 240px; height: 240px; right: -70px; top: -90px; background: rgba(52, 211, 153, 0.35); }
  .glow.two { width: 180px; height: 180px; left: -80px; bottom: -90px; background: rgba(79, 160, 184, 0.3); }
  .header { position: relative; display: flex; align-items: center; gap: 11px; }
  .header .icon { width: 36px; height: 36px; }
  .wordmark { font-size: 22px; font-weight: 800; letter-spacing: -0.03em; line-height: 1; }
  .wordmark span { color: #6ee7c8; }
  .tagline { position: relative; margin: 7px 0 9px; font-size: 13px; font-weight: 500; color: #a9cdd4; letter-spacing: -0.01em; }
  .week-panel {
    position: relative;
    margin-top: auto;
    border-radius: 14px;
    padding: 11px 14px;
    background: rgba(2, 25, 30, 0.62);
    border: 1px solid rgba(159, 195, 207, 0.16);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.28);
    backdrop-filter: blur(8px);
  }
  .panel-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
  .panel-title { font-size: 10.5px; font-weight: 700; letter-spacing: 0.11em; text-transform: uppercase; color: #9fc3cf; }
  .pill { display: inline-flex; align-items: center; gap: 5px; padding: 3px 7px; border-radius: 999px; font-size: 10px; font-weight: 700; color: #fde68a; background: rgba(251, 191, 36, 0.14); border: 1px solid rgba(251, 191, 36, 0.32); }
  .pill i { width: 5px; height: 5px; border-radius: 50%; background: #fbbf24; display: inline-block; }
  .week-panel .cell-grid { margin: 0 auto; }
  .panel-bottom { display: flex; align-items: center; justify-content: space-between; margin-top: 8px; font-size: 10.5px; font-weight: 600; color: #b9d4db; }
  .legend { display: flex; align-items: center; gap: 6px; }
  .legend i { display: inline-block; width: 7px; height: 7px; border-radius: 2px; }
  .legend .lived-swatch { background: #34d399; }
  .legend .remain-swatch { background: rgba(230, 240, 243, 0.22); }
  .legend .now-swatch { background: transparent; border: 1.5px solid #fbbf24; }
</style></head>
<body><div class="canvas">
  <div class="bg-pattern"></div>
  <div class="glow one"></div>
  <div class="glow two"></div>
  <div class="header">
    <img class="icon" src="${iconDataUri}" alt="">
    <div class="wordmark">Remaining <span>Weeks</span></div>
  </div>
  <div class="tagline">Your life, one week at a time.</div>
  <div class="week-panel">
    <div class="panel-top">
      <div class="panel-title">Life in weeks</div>
      <div class="pill"><i></i>2026 · Today</div>
    </div>
    ${smallGrid}
    <div class="panel-bottom">
      <div class="legend">
        <i class="lived-swatch"></i>45% lived
        <i class="remain-swatch" style="margin-left:5px"></i>55% remaining
        <i class="now-swatch" style="margin-left:5px"></i>now
      </div>
      <div>2,282 weeks ahead</div>
    </div>
  </div>
</div></body></html>`;

const marqueeHtml = `<!doctype html>
<html><head><meta charset="utf-8"><style>
  ${baseCss}
  .canvas { width: 1400px; height: 560px; padding: 64px 72px; display: flex; align-items: center; gap: 44px; }
  .glow.one { width: 640px; height: 640px; right: -140px; top: -240px; background: rgba(52, 211, 153, 0.28); }
  .glow.two { width: 520px; height: 520px; left: -160px; bottom: -240px; background: rgba(79, 160, 184, 0.28); }
  .left { position: relative; flex: 0 0 650px; display: flex; flex-direction: column; }
  .brand-row { display: flex; align-items: center; gap: 14px; margin-bottom: 26px; }
  .brand-row .icon { width: 56px; height: 56px; }
  .brand-text { font-size: 22px; font-weight: 700; letter-spacing: -0.02em; color: #cfe6eb; }
  .eyebrow { font-size: 13px; font-weight: 700; letter-spacing: 0.15em; text-transform: uppercase; color: #6ee7c8; margin-bottom: 10px; }
  h1 { margin: 0; font-size: 66px; line-height: 1; letter-spacing: -0.045em; font-weight: 800; }
  h1 span { color: #6ee7c8; }
  .lead { margin: 18px 0 0; font-size: 20px; line-height: 1.38; font-weight: 500; color: #a9cdd4; max-width: 580px; letter-spacing: -0.015em; }
  .chips { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 26px; }
  .chip { display: inline-flex; align-items: center; gap: 8px; padding: 9px 15px; border-radius: 999px; background: rgba(2, 25, 30, 0.52); border: 1px solid rgba(159, 195, 207, 0.22); font-size: 14px; font-weight: 600; color: #d7e9ed; }
  .chip i { width: 8px; height: 8px; border-radius: 999px; background: #34d399; }
  .right { position: relative; flex: 1; height: 420px; }
  .panel {
    position: absolute;
    top: 18px;
    left: 8px;
    right: 0;
    border-radius: 28px;
    padding: 26px 28px;
    background: rgba(2, 25, 30, 0.68);
    border: 1px solid rgba(159, 195, 207, 0.18);
    box-shadow: 0 40px 90px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.06);
    backdrop-filter: blur(10px);
  }
  .panel .cell-grid { margin: 0 auto; }
  .panel-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
  .panel-heading { font-size: 14px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #9fc3cf; }
  .panel-badge { display: inline-flex; align-items: center; gap: 7px; padding: 6px 11px; border-radius: 999px; font-size: 13px; font-weight: 700; color: #fde68a; background: rgba(251, 191, 36, 0.13); border: 1px solid rgba(251, 191, 36, 0.34); }
  .panel-badge i { width: 7px; height: 7px; border-radius: 50%; background: #fbbf24; }
  .panel-footer { display: flex; align-items: center; justify-content: space-between; margin-top: 18px; font-size: 14px; font-weight: 600; color: #b9d4db; }
  .legend { display: flex; align-items: center; gap: 9px; }
  .legend i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; }
  .legend .lived-swatch { background: #34d399; }
  .legend .remain-swatch { background: rgba(230, 240, 243, 0.22); }
  .legend .now-swatch { background: transparent; border: 2px solid #fbbf24; }
  .tooltip {
    position: absolute;
    right: -8px;
    top: -12px;
    padding: 13px 17px;
    border-radius: 16px;
    background: #0b2a33;
    border: 1px solid rgba(159, 195, 207, 0.35);
    box-shadow: 0 22px 50px rgba(0, 0, 0, 0.45);
  }
  .tooltip .t1 { font-size: 13px; font-weight: 700; color: #6ee7c8; letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 4px; }
  .tooltip .t2 { font-size: 19px; font-weight: 700; color: #f1f8fa; }
  .tooltip .t3 { font-size: 14px; color: #9fc3cf; margin-top: 3px; }
  .milestone-chip {
    position: absolute;
    left: -18px;
    bottom: 0;
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 13px 18px;
    border-radius: 16px;
    background: #0b2a33;
    border: 1px solid rgba(159, 195, 207, 0.28);
    box-shadow: 0 22px 50px rgba(0, 0, 0, 0.42);
  }
  .milestone-chip .dot { width: 11px; height: 11px; border-radius: 50%; background: #ffafcc; box-shadow: 0 0 0 4px rgba(255, 175, 204, 0.18); }
  .milestone-chip .m1 { font-size: 15px; font-weight: 700; color: #f1f8fa; }
  .milestone-chip .m2 { font-size: 12.5px; color: #9fc3cf; margin-top: 2px; }
</style></head>
<body><div class="canvas">
  <div class="bg-pattern"></div>
  <div class="glow one"></div>
  <div class="glow two"></div>
  <div class="left">
    <div class="brand-row">
      <img class="icon" src="${iconDataUri}" alt="">
      <div class="brand-text">Remaining Weeks</div>
    </div>
    <div class="eyebrow">Chrome New Tab Extension</div>
    <h1>Your life,<br>one week <span>at a time.</span></h1>
    <p class="lead">A beautiful new tab that shows your life in weeks, tracks what matters, and keeps your favorite sites close.</p>
    <div class="chips">
      <span class="chip"><i></i>Life in weeks</span>
      <span class="chip"><i style="background:#ffafcc"></i>Milestones</span>
      <span class="chip"><i style="background:#cdb4db"></i>Life stats</span>
      <span class="chip"><i style="background:#a2d2ff"></i>11 themes</span>
    </div>
  </div>
  <div class="right">
    <div class="panel">
      <div class="panel-header">
        <div class="panel-heading">Life in weeks</div>
        <div class="panel-badge"><i></i>2026 · Age 36</div>
      </div>
      ${marqueeGrid}
      <div class="panel-footer">
        <div class="legend">
          <i class="lived-swatch"></i>45% lived
          <i class="remain-swatch" style="margin-left:8px"></i>55% remaining
          <i class="now-swatch" style="margin-left:8px"></i>now
        </div>
        <div>2,282 weeks ahead</div>
      </div>
    </div>
    <div class="tooltip">
      <div class="t1">Week 1,879 of 4,160</div>
      <div class="t2">Feb 12 – Feb 18, 2026</div>
      <div class="t3">Remaining · Age 36 · This week</div>
    </div>
    <div class="milestone-chip">
      <div class="dot"></div>
      <div>
        <div class="m1">Japan Trip</div>
        <div class="m2">in 14 weeks</div>
      </div>
    </div>
  </div>
</div></body></html>`;

const browser = await chromium.launch();

async function render(html, name, width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts?.ready);
  const jpgPath = path.join(outDir, `${name}.jpg`);
  const pngPath = path.join(outDir, `${name}.png`);
  await page.screenshot({ path: jpgPath, type: 'jpeg', quality: 100 });
  await context.close();
  // Convert the opaque JPEG into a true 24-bit RGB PNG with no alpha channel.
  execFileSync('sips', ['-s', 'format', 'png', jpgPath, '--out', pngPath], {
    stdio: 'ignore',
  });
  fs.rmSync(jpgPath);
  console.log(`wrote screenshots/promo/${name}.png`);
}

await render(smallHtml, 'small-promo-tile-440x280', 440, 280);
await render(marqueeHtml, 'marquee-promo-tile-1400x560', 1400, 560);

await browser.close();
