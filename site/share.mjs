import QRCode from 'qrcode';
import {maxScore,tierOf} from './assets/attribute-scale.mjs';
import {drawCampus} from './assets/campus.mjs';
import {attributes,foil,illustrationGlints} from './assets/card-art.mjs';

const STYLE_ID = 'teacher-share-styles';
const SITE_NAME = '中科大教师导航';
const SITE_FEATURES = '按姓名查找教师档案 · 招生与进组 · 课程 · 可追溯来源';

const SANS =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", "Helvetica Neue", Arial, sans-serif';
const MONO =
  '"SFMono-Regular", "Cascadia Mono", Consolas, "Liberation Mono", Menlo, ui-monospace, monospace';

const CARD_W = 720;
const CARD_PAD = 44;
const CARD_SCALE = 2;

const PAPER = '#fffaf0';
const INK = '#213d36';
const MUTED = '#516b60';
const RULE = '#b9c6b2';
const QR_DARK = '#142132';

const styleText = `
.t-share,
.t-share *,
.t-share *::before,
.t-share *::after { box-sizing: border-box; }
.t-share {
  --ts-bg: var(--surface, #ffffff);
  --ts-subtle: var(--surface-subtle, #fafafa);
  --ts-text: var(--text, #171717);
  --ts-text-2: var(--text-secondary, #4d4d4d);
  --ts-muted: var(--text-muted, #666666);
  --ts-border: var(--border, rgba(0, 0, 0, 0.08));
  --ts-border-strong: var(--border-strong, rgba(0, 0, 0, 0.16));
  --ts-accent: var(--accent, #171717);
  --ts-accent-hover: var(--accent-hover, #383838);
  --ts-accent-text: var(--accent-text, #ffffff);
  --ts-focus: var(--focus, #0070f7);
  --ts-ok: var(--ok, #107d32);
  --ts-bad: var(--bad, #c81e32);
  --ts-radius: var(--radius, 8px);
  margin: 0;
  padding: 0;
  display: grid;
  gap: 12px;
  color: var(--ts-text);
  font-family: inherit;
  font-size: 14px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
[data-theme='dark'] .t-share {
  --ts-bg: var(--surface, #0a0a0a);
  --ts-subtle: var(--surface-subtle, #111111);
  --ts-text: var(--text, #ededed);
  --ts-text-2: var(--text-secondary, #c2c2c2);
  --ts-muted: var(--text-muted, #a1a1a1);
  --ts-border: var(--border, rgba(255, 255, 255, 0.14));
  --ts-border-strong: var(--border-strong, rgba(255, 255, 255, 0.24));
  --ts-accent: var(--accent, #ededed);
  --ts-accent-hover: var(--accent-hover, #cccccc);
  --ts-accent-text: var(--accent-text, #0a0a0a);
  --ts-focus: var(--focus, #50a8ff);
  --ts-ok: var(--ok, #2dd66c);
  --ts-bad: var(--bad, #ff6b72);
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) .t-share {
    --ts-bg: var(--surface, #0a0a0a);
    --ts-subtle: var(--surface-subtle, #111111);
    --ts-text: var(--text, #ededed);
    --ts-text-2: var(--text-secondary, #c2c2c2);
    --ts-muted: var(--text-muted, #a1a1a1);
    --ts-border: var(--border, rgba(255, 255, 255, 0.14));
    --ts-border-strong: var(--border-strong, rgba(255, 255, 255, 0.24));
    --ts-accent: var(--accent, #ededed);
    --ts-accent-hover: var(--accent-hover, #cccccc);
    --ts-accent-text: var(--accent-text, #0a0a0a);
    --ts-focus: var(--focus, #50a8ff);
    --ts-ok: var(--ok, #2dd66c);
    --ts-bad: var(--bad, #ff6b72);
  }
}
.t-share [hidden] { display: none !important; }
.t-share__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  flex-wrap: wrap;
}
.t-share__lead {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.t-share__badge {
  flex: none;
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border: 1px solid var(--ts-border);
  border-radius: calc(var(--ts-radius) + 2px);
  background: var(--ts-subtle);
  color: var(--ts-text);
}
.t-share__badge svg { width: 16px; height: 16px; display: block; }
.t-share__title {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
  line-height: 1.3;
  letter-spacing: -0.01em;
  color: var(--ts-text);
}
.t-share__sub {
  margin: 2px 0 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--ts-muted);
}
.t-share__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.t-share__btn {
  appearance: none;
  -webkit-appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--ts-border-strong);
  border-radius: var(--ts-radius);
  background: var(--ts-bg);
  color: var(--ts-text);
  font: inherit;
  font-size: 13px;
  font-weight: 550;
  line-height: 1;
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}
.t-share__btn svg { width: 15px; height: 15px; flex: none; display: block; }
.t-share__btn:hover { background: var(--ts-subtle); }
.t-share__btn:focus-visible { outline: 2px solid var(--ts-focus); outline-offset: 2px; }
.t-share__btn[disabled] { opacity: 0.55; cursor: progress; }
.t-share__btn--primary {
  background: var(--ts-accent);
  border-color: transparent;
  color: var(--ts-accent-text);
}
.t-share__btn--primary:hover { background: var(--ts-accent-hover); }
.t-share__actions { display:grid; grid-template-columns:auto auto; width:100%; }
.t-share__actions .t-share__btn { border-radius:6px; padding-inline:8px; }
.t-share__btn:active { box-shadow:inset 0 0 0 2px currentColor; }
@media (max-width:350px){.t-share__actions {grid-template-columns:1fr;}}
.t-share__btn--small {
  min-height: 30px;
  padding: 0 10px;
  font-size: 12.5px;
}
.t-share__status {
  margin: 0;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--ts-text-2);
}
.t-share__status:empty { display: none; }
.t-share__status::before {
  content: '';
  flex: none;
  width: 6px;
  height: 6px;
  margin-top: 0.52em;
  border-radius: 50%;
  background: currentColor;
}
.t-share__status[data-state='ok'] { color: var(--ts-ok); }
.t-share__status[data-state='error'] { color: var(--ts-bad); }
.t-share__status[data-state='pending'] { color: var(--ts-muted); }
.t-share__fallback {
  display: grid;
  gap: 10px;
  justify-items: start;
  padding: 12px;
  border: 1px dashed var(--ts-border-strong);
  border-radius: calc(var(--ts-radius) + 4px);
  background: var(--ts-subtle);
}
.t-share__fallback .t-share__md { justify-self: stretch; }
.t-share__collection { min-width: 0; }
.t-share__collection summary { cursor: pointer; padding: 10px 0; font-weight: 600; }
.t-share__collection a { margin-top: 12px; }
.t-share__preview {
  display: block;
  width: min(100%, 480px);
  height: auto;
  margin-inline: auto;
  border: 1px solid var(--ts-border);
  border-radius: 10px;
  background: ${PAPER};
  box-shadow: 0 8px 22px -14px rgba(0, 0, 0, 0.35);
  -webkit-touch-callout: default;
}
.t-share__hint {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--ts-text-2);
}
.t-share__row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.t-share__md {
  width: 100%;
  min-height: 168px;
  max-height: 320px;
  resize: vertical;
  padding: 10px 12px;
  border: 1px solid var(--ts-border-strong);
  border-radius: var(--ts-radius);
  background: var(--ts-bg);
  color: var(--ts-text);
  font-family: ${MONO};
  font-size: 12.5px;
  line-height: 1.6;
  white-space: pre;
  overflow: auto;
  tab-size: 2;
}
.t-share__md:focus-visible { outline: 2px solid var(--ts-focus); outline-offset: 1px; }
@media (max-width: 520px) {
  .t-share__actions { width: 100%; }
  .t-share__actions .t-share__btn { flex: 1 1 auto; }
}
@media (prefers-reduced-motion: reduce) {
  .t-share__btn { transition: none; }
}
`;

const ICON_QR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2"/><path d="M14 14h3v3h-3zM20.5 14v.01M14 20.5h.01M17.5 20.5h3M20.5 17.5v3"/></svg>`;
const ICON_IMAGE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M4 17.5l4.8-4.4a1.4 1.4 0 0 1 1.9 0l3.1 2.9 2-1.8a1.4 1.4 0 0 1 1.9 0L20 16.5"/></svg>`;
const ICON_MD = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M13.5 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9z"/><path d="M13.5 3.5V9H19"/><path d="M8.5 13.5h7M8.5 17h4.5"/></svg>`;

const mounts = new WeakMap();

function cleanText(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

function stringList(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const out = [];
  for (const item of value) {
    const text = cleanText(item);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }
  return out;
}

function axesDescription(axes) {
  const groups={S:'基准',A:'专业',B:'特色'};
  return axes.map(a=>a.value===null?'缺项':`${groups[tierOf[a.label]]??''}属性${a.label}：${a.value}`).join('，');
}

export function normalizeScore(score) {
  if (!score || typeof score !== 'object' || !Array.isArray(score.axes)) return null;
  const axes = [];
  for (const axis of score.axes) {
    if (!axis || typeof axis !== 'object') continue;
    const label = cleanText(axis.label);
    if (!label) continue;
    const numeric = typeof axis.value === 'number' && Number.isFinite(axis.value);
    const value = numeric ? Math.max(0, Math.min(maxScore, Math.round(axis.value))) : null;
    const item = {label, value};
    if (axis.unstable === true) item.unstable = true;
    axes.push(item);
  }
  if (axes.length !== 6) return null;
  return {axes, grade: cleanText(score.grade), ...(score.pending?{pending:true}:{})};
}

function extractProfile(teacher) {
  const t = teacher && typeof teacher === 'object' ? teacher : {};
  return {
    name: cleanText(t.name) || '未命名教师',
    id: t.id,
    score: normalizeScore(t.cardScore),
    units: stringList(t.units),
    titles: stringList(t.titles),
    roles: stringList(t.roles),
    directions: stringList(t.directions).slice(0, 3),
    undergraduate: cleanText(t.undergraduate),
  };
}

function detailUrl(teacher) {
  const id = cleanText(teacher?.id);
  const u = new URL(window.location.href);
  u.hash = '';
  u.search = '';
  const matched = u.pathname.match(/^(.*\/teacher\/[^/]+)\/?(?:index\.html?)?$/i);
  if (matched) {
    u.pathname = `${matched[1]}/`;
    return u.href;
  }
  if (/\/index\.html?$/i.test(u.pathname)) u.pathname = u.pathname.replace(/\/index\.html?$/i, '/');
  else if (!u.pathname.endsWith('/')) u.pathname = u.pathname.replace(/\/[^/]*$/, '/');
  return new URL(`teacher/${encodeURIComponent(id)}/`, u.href).href;
}

function escapeMarkdown(text) {
  return cleanText(text).replace(/([\\`*_[\]<>])/g, '\\$1');
}

function buildMarkdown(profile, url) {
  const lines = [`**${escapeMarkdown(profile.name)}**`, ''];
  const meta = [];
  if (profile.units.length) meta.push(`- **院系**：${profile.units.map(escapeMarkdown).join(' · ')}`);
  if (profile.titles.length) meta.push(`- **职称**：${profile.titles.map(escapeMarkdown).join('、')}`);
  if (profile.roles.length) meta.push(`- **导师**：${profile.roles.map(escapeMarkdown).join('、')}`);
  if (profile.directions.length) {
    meta.push(`- **研究方向**：${profile.directions.map(escapeMarkdown).join('、')}`);
  }
  if (profile.undergraduate) meta.push(`- **本科进组**：${escapeMarkdown(profile.undergraduate)}`);
  if (meta.length) lines.push(...meta, '');
  lines.push(`**本站功能**：${SITE_FEATURES}`, '');
  lines.push(`**详情页**：<${url}>`);
  return lines.join('\n');
}

function safeFilename(name) {
  const base = cleanText(name)
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 40);
  return base || 'teacher';
}

function canvasFont(weight, size, family = SANS) {
  return `${weight} ${size}px ${family}`;
}

function setFont(ctx, weight, size, family = SANS) {
  ctx.font = canvasFont(weight, size, family);
}


function roundedRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

const TOKEN_RE = /[A-Za-z0-9_@./:#?&=+%~-]+|\s+|[\s\S]/gu;

function wrapLines(ctx, text, maxWidth, maxLines) {
  const lines = [];
  const paragraphs = String(text ?? '').split(/\r?\n/);
  for (const raw of paragraphs) {
    const para = raw.replace(/\s+/g, ' ').trim();
    if (!para) continue;
    let line = '';
    const tokens = para.match(TOKEN_RE) || [];
    for (const token of tokens) {
      if (/^\s+$/.test(token)) {
        if (!line) continue;
        if (ctx.measureText(`${line} `).width <= maxWidth) line += ' ';
        continue;
      }
      const candidate = line + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line.trim()) {
        lines.push(line.trimEnd());
        line = '';
      }
      let rest = token;
      if (ctx.measureText(rest).width <= maxWidth) {
        line = rest;
        continue;
      }
      while (rest && ctx.measureText(rest).width > maxWidth) {
        let cut = rest.length - 1;
        while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > maxWidth) cut -= 1;
        if (cut > 1 && /[\uD800-\uDBFF]/.test(rest[cut - 1])) cut -= 1;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    if (line.trim()) lines.push(line.trimEnd());
  }
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[kept.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
      if (/[\uD800-\uDBFF]$/.test(last)) last = last.slice(0, -1);
    }
    kept[kept.length - 1] = `${last.trimEnd()}…`;
    return kept;
  }
  return lines;
}

function drawQrTile(ctx, qr, x, y, size) {
  roundedRect(ctx, x, y, size, size, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#d9e0e8';
  roundedRect(ctx, x + 0.5, y + 0.5, size - 1, size - 1, 15.5);
  ctx.stroke();
  ctx.restore();

  const count = qr.modules.size;
  const total = count + 8;
  const tileDev = size * CARD_SCALE;
  const insetDev = 16;
  const modDev = Math.max(2, Math.floor((tileDev - insetDev * 2) / total));
  const moduleLogical = modDev / CARD_SCALE;
  const usedLogical = (modDev * total) / CARD_SCALE;
  const startX = x + (size - usedLogical) / 2 + 4 * moduleLogical;
  const startY = y + (size - usedLogical) / 2 + 4 * moduleLogical;

  ctx.fillStyle = QR_DARK;
  const data = qr.modules.data;
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (data[row * count + col]) {
        ctx.fillRect(startX + col * moduleLogical, startY + row * moduleLogical, moduleLogical, moduleLogical);
      }
    }
  }
}

export function buildCardCanvas(profile, url) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  const pad = CARD_PAD;
  const width = CARD_W - 2 * pad;
  const right = CARD_W - pad;
  const serial = profile.id.slice(-8).toUpperCase();
  const rows = [];
  function row(label, value, maxLines) {
    if (!value) return;
    setFont(ctx, 500, 24);
    rows.push({label,lines:wrapLines(ctx, value, width - 122, maxLines)});
  }
  const titles = profile.titles.filter(title => !profile.titles.includes(`特任${title}`));
  const roles = profile.roles.filter(role => role.includes('导师'));
  row('职称', titles.join(' · '), 2);
  row('导师', roles.join(' · '), 2);
  const directions = profile.directions.map(s => s.split(/\s+基本情况(?:\s|$)/)[0]);
  row('研究方向', directions.join('  /  '), 4);
  row('本科进组', profile.undergraduate, 5);
  let size = 62;
  setFont(ctx, 700, size);
  while (size > 36 && ctx.measureText(profile.name).width > width) setFont(ctx, 700, size -= 2);
  const names = wrapLines(ctx, profile.name, width, 2);
  setFont(ctx, 600, 26);
  const units = wrapLines(ctx, profile.units.join(' · '), width, 3);
  const axes = profile.score?.axes ?? [];
  const hasScore = axes.length === 6;
  const scoreBlockHeight = hasScore ? 310 : 0;
  const height = 460 + names.length * (size + 12) + units.length * 40 +
    rows.reduce((h, r) => h + r.lines.length * 36 + 14, 0) +
    scoreBlockHeight + (hasScore ? 277 : 205);
  canvas.width = CARD_W * CARD_SCALE;
  canvas.height = height * CARD_SCALE;
  ctx.scale(CARD_SCALE, CARD_SCALE);
  if (profile.score?.grade) {
    foil(ctx, CARD_W, height, serial, profile.score.grade);
  } else {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, CARD_W, height);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(15, 15, CARD_W - 30, height - 30);
  }
  ctx.textBaseline = 'middle';
  function text(value, x, y, pixels, weight = 500, color = INK, family = SANS, align = 'left') {
    setFont(ctx, weight, pixels, family);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }
  function line(y) {
    ctx.fillStyle = RULE;
    ctx.fillRect(pad, y, width, 2);
  }
  text('USTC', pad, 55, 30, 800, INK, MONO);
  text('教师图鉴', pad + 92, 55, 21, 700);
  text('NO. ' + serial, hasScore ? 420 : right, 55, 19, 600, MUTED, MONO, 'right');
  drawCampus(ctx, pad, 90, profile.id);
  illustrationGlints(ctx, serial, profile.score?.grade);
  if (hasScore && !profile.score.grade) text('?', right, 55, 36, 800, MUTED, MONO, 'right');
  let y = 444;
  for (const name of names) {
    text(name, pad, y + size / 2, size, 700);
    y += size + 12;
  }
  for (const unit of units) {
    text(unit, pad, y + 18, 26, 600, MUTED);
    y += 40;
  }
  if (rows.length) line(y + 12);
  y += 29;
  for (const {label,lines} of rows) {
    text(label, pad, y + 18, 21, 600, MUTED);
    for (const value of lines) {
      text(value, pad + 122, y + 18, 24);
      y += 36;
    }
    y += 14;
  }
  if (hasScore) {
    line(y);
    attributes(ctx, axes, y + 14, SANS, MONO);
  }
  const foot = height - (hasScore ? 252 : 180);
  line(foot);
  text(SITE_NAME, pad, foot + 60, 28, 700);
  text(profile.score?.pending?'上次测评 · 新材料待补评':'扫码查看完整档案与公开来源', pad, foot + 105, 21, 500, MUTED);
  if (hasScore) {
    line(foot + 160);
    text('六维评分由中国科大大模型公共服务平台 d3-turbo 辅助生成，非校方评价。', CARD_W/2, foot+181, 17, 500, MUTED, SANS, 'center');
    text('评分与稀有度纯属娱乐，不具备任何实际参考意义。', CARD_W/2, foot+208, 18, 600, INK, SANS, 'center');
  }
  drawQrTile(ctx, QRCode.create(url, {errorCorrectionLevel:'M'}), right - 142, foot + 10, 142);
  return canvas;
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG encoding failed'));
      }, 'image/png');
    } catch (error) {
      reject(error);
    }
  });
}

async function copyImageBlob(blob) {
  try {
    if (!window.isSecureContext) return false;
    if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function') return false;
    if (typeof ClipboardItem === 'undefined') return false;
    const item = new ClipboardItem({ 'image/png': blob });
    await navigator.clipboard.write([item]);
    return true;
  } catch {
    return false;
  }
}

async function copyText(text) {
  if (
    window.isSecureContext &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to legacy path
    }
  }
  try {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.setAttribute('aria-hidden', 'true');
    helper.style.cssText =
      'position:fixed;top:0;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';
    (document.body || document.documentElement).appendChild(helper);
    helper.focus({ preventScroll: true });
    helper.select();
    helper.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    helper.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

function makeEl(tag, attrs = {}, text) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  if (text !== undefined) node.textContent = text;
  return node;
}

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = styleText;
  (document.head || document.documentElement).appendChild(style);
}

export function mountShare(container, teacher) {
  if (!container || !(container instanceof Element)) {
    throw new Error('mountShare(container, teacher): container must be an Element');
  }
  const previous = mounts.get(container);
  if (previous) previous.dispose();

  ensureStyles();

  const profile = extractProfile(teacher);
  const url = detailUrl(teacher);
  const markdown = buildMarkdown(profile, url);
  const pngName = `${safeFilename(profile.name)}-教师档案.png`;

  // ---- static chrome -------------------------------------------------------
  const section = makeEl('section', {
    class: 't-share',
    'data-share': 'panel',
  });

  const head = makeEl('div', { class: 't-share__head' });
  const lead = makeEl('div', { class: 't-share__lead' });
  const badge = makeEl('span', { class: 't-share__badge' });
  badge.innerHTML = ICON_QR;
  const heading = makeEl('div', {});
  const title = makeEl('h2', { class: 't-share__title' }, '分享');
  const sub = makeEl('p', { class: 't-share__sub' }, '图片附有本页二维码');
  heading.append(title, sub);
  lead.append(badge, heading);

  const actions = makeEl('div', {
    class: 't-share__actions',
    role: 'group',
    'aria-label': '分享方式',
  });
  const imageBtn = makeEl('button', {
    type: 'button',
    class: 't-share__btn t-share__btn--primary',
    'data-share-action': 'image',
  });
  imageBtn.innerHTML = ICON_IMAGE;
  imageBtn.append(makeEl('span', {}, '复制图片'));
  const mdBtn = makeEl('button', {
    type: 'button',
    class: 't-share__btn',
    'data-share-action': 'markdown',
  });
  mdBtn.innerHTML = ICON_MD;
  mdBtn.append(makeEl('span', {}, '复制 Markdown'));
  actions.append(imageBtn, mdBtn);
  head.append(lead, actions);

  const status = makeEl('p', {
    class: 't-share__status',
    role: 'status',
    'aria-live': 'polite',
    'data-share-status': '',
  });

  // ---- image fallback: preview + download + retry --------------------------
  const imageFallback = makeEl('div', {
    class: 't-share__fallback',
    'data-share-fallback': 'image',
    hidden: true,
  });
  const preview = makeEl('img', {
    class: 't-share__preview',
    alt: `${profile.name}教师分享图片，扫码查看档案。${profile.score ? `${profile.score.pending?'新材料待补评，以下为上次测评。':''}稀有度 ${profile.score.grade??'?'}，${axesDescription(profile.score.axes)}。AI 测评纯属娱乐，不具备实际参考意义。` : ''}`,
    decoding: 'async',
  });
  const imageHint = makeEl(
    'p',
    { class: 't-share__hint' },
    '未能自动复制图片。可下载 PNG，或长按／右键点击上方图片选择“复制图片”。',
  );
  const imageRow = makeEl('div', { class: 't-share__row' });
  const downloadPng = makeEl('a', {
    class: 't-share__btn t-share__btn--primary t-share__btn--small',
    download: pngName,
    'data-share-action': 'download-png',
  });
  downloadPng.textContent = '下载 PNG';
  const retryBtn = makeEl(
    'button',
    {
      type: 'button',
      class: 't-share__btn t-share__btn--small',
      'data-share-action': 'retry-image',
    },
    '重试复制',
  );
  const collection = makeEl('details', { class: 't-share__collection' });
  const cardTitle = makeEl('summary', {}, '预览分享图片');
  collection.append(cardTitle, preview, downloadPng);
  imageFallback.append(imageHint, imageRow);
  imageRow.append(retryBtn);

  // ---- markdown fallback: auto-selected textarea + select / download --------
  const mdFallback = makeEl('div', {
    class: 't-share__fallback',
    'data-share-fallback': 'markdown',
    hidden: true,
  });
  const mdHint = makeEl(
    'p',
    { class: 't-share__hint' },
    '未能自动写入剪贴板。已选中下方 Markdown，请按 Ctrl／⌘ + C 复制（移动端长按选择“复制”）。',
  );
  const mdArea = makeEl('textarea', {
    class: 't-share__md',
    readonly: true,
    spellcheck: 'false',
    'aria-label': 'Markdown 源码，可手动复制',
    'data-share-markdown': '',
  });
  mdArea.value = markdown;
  const mdRow = makeEl('div', { class: 't-share__row' });
  const selectBtn = makeEl(
    'button',
    {
      type: 'button',
      class: 't-share__btn t-share__btn--small',
      'data-share-action': 'select-markdown',
    },
    '全选',
  );
  const downloadMd = makeEl('a', {
    class: 't-share__btn t-share__btn--small',
    download: `${safeFilename(profile.name)}-教师档案.md`,
    'data-share-action': 'download-markdown',
  });
  downloadMd.textContent = '下载 Markdown';
  mdRow.append(selectBtn, downloadMd);
  mdFallback.append(mdHint, mdArea, mdRow);

  section.append(head, collection, status, imageFallback, mdFallback);

  // ---- state & helpers -----------------------------------------------------
  let disposed = false;
  let busy = false;
  let cardBlob = null;
  let cardBlobUrl = '';
  let cardPending = null;
  let mdDownloadUrl = '';

  function setStatus(message, state) {
    status.textContent = message || '';
    if (state) status.dataset.state = state;
    else delete status.dataset.state;
  }

  function setBusy(next) {
    busy = next;
    imageBtn.disabled = next;
    mdBtn.disabled = next;
    retryBtn.disabled = next;
    if (next) section.setAttribute('aria-busy', 'true');
    else section.removeAttribute('aria-busy');
  }

  function ensureCard() {
    if (cardBlob && cardBlobUrl) return Promise.resolve({ blob: cardBlob, url: cardBlobUrl });
    if (cardPending) return cardPending;
    const task = (async () => {
      const canvas = buildCardCanvas(profile, url);
      const blob = await canvasToBlob(canvas);
      if (disposed) throw new Error('Card disposed');
      if (cardBlobUrl) URL.revokeObjectURL(cardBlobUrl);
      cardBlob = blob;
      cardBlobUrl = URL.createObjectURL(blob);
      return { blob, url: cardBlobUrl };
    })();
    cardPending = task;
    return task.finally(() => {
      if (cardPending === task) cardPending = null;
    });
  }

  collection.addEventListener('toggle', async () => {
    if (!collection.open || preview.hasAttribute('src')) return;
    try {
      const card = await ensureCard();
      preview.src = card.url;
      downloadPng.href = card.url;
    } catch {
      collection.open = false;
      setStatus('分享图片生成失败，请重试或复制 Markdown。', 'error');
    }
  });

  function selectMarkdown() {
    if (mdFallback.hidden) return;
    try {
      mdArea.focus({ preventScroll: true });
    } catch {
      mdArea.focus();
    }
    mdArea.setSelectionRange(0, mdArea.value.length);
  }

  function showMarkdownFallback() {
    mdFallback.hidden = false;
    if (!mdDownloadUrl) {
      mdDownloadUrl = URL.createObjectURL(
        new Blob([markdown], { type: 'text/markdown;charset=utf-8' }),
      );
      downloadMd.href = mdDownloadUrl;
    }
    selectMarkdown();
  }

  // ---- actions -------------------------------------------------------------
  async function handleImage() {
    if (busy) return;
    setBusy(true);
    setStatus('正在生成分享图片…', 'pending');
    try {
      const { blob } = await ensureCard();
      const copied = await copyImageBlob(blob);
      if (copied) {
        imageFallback.hidden = true;
        setStatus('已复制分享图片，可直接粘贴到聊天或文档中。', 'ok');
      } else {
        collection.open = true;
        imageFallback.hidden = false;
        setStatus('未能自动复制图片：可下载 PNG，或长按／右键图片复制。', 'error');
      }
    } catch (error) {
      if (typeof console !== 'undefined') console.warn('[share] 生成分享图片失败', error);
      setStatus('分享图片生成失败，请改用“复制 Markdown”。', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkdown() {
    if (busy) return;
    setBusy(true);
    setStatus('正在复制 Markdown…', 'pending');
    try {
      const ok = await copyText(markdown);
      if (ok) {
        mdFallback.hidden = true;
        setStatus('已复制 Markdown 源码。', 'ok');
      } else {
        showMarkdownFallback();
        setStatus('未能自动复制：已选中下方 Markdown，请手动复制。', 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRetryImage() {
    if (busy) return;
    setBusy(true);
    try {
      const { blob } = await ensureCard();
      const copied = await copyImageBlob(blob);
      if (copied) {
        imageFallback.hidden = true;
        setStatus('已复制分享图片，可直接粘贴到聊天或文档中。', 'ok');
      } else {
        setStatus('仍未能自动复制：请下载 PNG，或长按／右键图片复制。', 'error');
      }
    } catch (error) {
      if (typeof console !== 'undefined') console.warn('[share] 复制分享图片失败', error);
      setStatus('仍未能自动复制：请下载 PNG，或长按／右键图片复制。', 'error');
    } finally {
      setBusy(false);
    }
  }

  imageBtn.addEventListener('click', handleImage);
  mdBtn.addEventListener('click', handleMarkdown);
  retryBtn.addEventListener('click', handleRetryImage);
  selectBtn.addEventListener('click', () => {
    selectMarkdown();
    setStatus('已全选 Markdown，请按 Ctrl／⌘ + C 复制。', 'ok');
  });

  function dispose() {
    disposed = true;
    if (cardBlobUrl) URL.revokeObjectURL(cardBlobUrl);
    if (mdDownloadUrl) URL.revokeObjectURL(mdDownloadUrl);
    cardBlob = null;
    cardBlobUrl = '';
    mdDownloadUrl = '';
    if (mounts.get(container)?.dispose === dispose) mounts.delete(container);
  }

  mounts.set(container, { dispose });
  container.replaceChildren(section);
  return { element: section, dispose };
}
