import QRCode from 'qrcode';

const STYLE_ID = 'teacher-share-styles';
const SITE_NAME = '中科大教师导航';
const SITE_FEATURES = '按姓名查找教师档案 · 招生与进组 · 课程 · 可追溯来源';
const CARD_NOTE = '信息整理自公开来源，完整内容与出处见详情页。';

const SANS =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", "Helvetica Neue", Arial, sans-serif';
const MONO =
  '"SFMono-Regular", "Cascadia Mono", Consolas, "Liberation Mono", Menlo, ui-monospace, monospace';

const CARD_W = 720;
const CARD_PAD = 48;
const CARD_SCALE = 2;

const PAPER = '#fbfaf7';
const INK = '#152131';
const INK_SOFT = '#445262';
const MUTED = '#526378';
const RULE = '#e5e0d7';
const ACCENT = '#24557f';
const ACCENT_DEEP = '#17324d';
const ACCENT_SOFT = '#eef4fa';
const ACCENT_LINE = '#cbdbea';
const TAG_BG = '#f0f3f6';
const TAG_LINE = '#d8e0e8';
const TAG_INK = '#1f3a56';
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

/** Only the fields allowed on the share card: name, units, titles, roles, <=3 directions, undergraduate. */
function extractProfile(teacher) {
  const t = teacher && typeof teacher === 'object' ? teacher : {};
  return {
    name: cleanText(t.name) || '未命名教师',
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

function setLetterSpacing(ctx, value) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = value;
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

function ellipsize(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
    if (/[\uD800-\uDBFF]$/.test(out)) out = out.slice(0, -1);
  }
  return `${out.trimEnd()}…`;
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

function drawEmblem(ctx, profile, serial, y) {
  const seed = parseInt(serial, 16) || 0;
  const unit = profile.units.join(' ');
  const petals = /物理|天文/.test(unit) ? 3 : /数学/.test(unit) ? 8 : /化学|材料/.test(unit) ? 6 : 4 + seed % 4;
  const hue = 168 + seed % 85;
  const foil = ctx.createLinearGradient(40, y, CARD_W - 40, y + 264);
  foil.addColorStop(0, `hsl(${hue}, 95%, 72%)`);
  foil.addColorStop(.52, '#fff2ba');
  foil.addColorStop(1, '#bc9bff');
  ctx.fillStyle = '#101e38';
  ctx.fillRect(0, 0, CARD_W, y + 266);
  ctx.fillStyle = foil;
  ctx.fillRect(0, y + 262, CARD_W, 4);
  ctx.textBaseline = 'middle';
  setFont(ctx, 600, 20);
  ctx.fillText(SITE_NAME, CARD_PAD, y);
  ctx.textAlign = 'right';
  ctx.fillText('稀有度 · 暂未评级', CARD_W - CARD_PAD, y);
  setFont(ctx, 500, 16, MONO);
  ctx.fillText('NO. ' + serial, CARD_W - CARD_PAD, y + 230);
  ctx.textAlign = 'left';
  ctx.fillText('USTC / FACULTY', CARD_PAD, y + 230);
  ctx.translate(CARD_W / 2, y + 122);
  ctx.strokeStyle = foil;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, 117, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(seed % 180 * Math.PI / 180);
  for (let i = 0; i < petals; i++) {
    ctx.rotate(Math.PI / petals);
    for (let j = 0; j < 6; j++) {
      ctx.globalAlpha = 1 - j * .15;
      ctx.beginPath();
      ctx.ellipse(0, 0, 106 - j * 4, 21 + seed % 16 + j * 3, j * .04, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(106, 0, 4, 0, 2 * Math.PI);
    ctx.fill();
  }
}

function buildCardCanvas(profile, url) {
  const mctx = document.createElement('canvas').getContext('2d');
  if (!mctx) throw new Error('Canvas 2D is unavailable');

  const W = CARD_W;
  const PAD = CARD_PAD;
  const CW = W - PAD * 2;
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });

  const blocks = [];
  const add = (height, gapBefore, draw) => {
    blocks.push({ height, gapBefore, draw });
  };

  const serial = new URL(url).pathname.split('/').filter(Boolean).at(-1).slice(-8).toUpperCase();
  add(266, 0, (ctx, y) => drawEmblem(ctx, profile, serial, y));

  // 2. Name (shrinks first, then wraps up to 2 lines)
  let nameSize = 54;
  const nameWeight = 700;
  mctx.font = canvasFont(nameWeight, nameSize, SANS);
  while (nameSize > 34 && mctx.measureText(profile.name).width > CW) {
    nameSize -= 2;
    mctx.font = canvasFont(nameWeight, nameSize, SANS);
  }
  let nameLines;
  if (mctx.measureText(profile.name).width <= CW) {
    nameLines = [profile.name];
  } else {
    nameSize = 34;
    mctx.font = canvasFont(nameWeight, nameSize, SANS);
    nameLines = wrapLines(mctx, profile.name, CW, 2);
  }
  const nameLineHeight = Math.round(nameSize * 1.24);
  const nameHeight = nameLines.length * nameLineHeight + 20;
  add(nameHeight, 36, (ctx, y) => {
    ctx.save();
    ctx.fillStyle = INK;
    setFont(ctx, nameWeight, nameSize, SANS);
    ctx.textBaseline = 'top';
    nameLines.forEach((line, index) => {
      ctx.fillText(line, PAD, y + index * nameLineHeight);
    });
    ctx.fillStyle = ACCENT;
    roundedRect(ctx, PAD, y + nameLines.length * nameLineHeight + 10, 38, 3, 1.5);
    ctx.fill();
    ctx.restore();
  });

  // 3. Text rows: 院系 / 职称 / 导师
  const labelW = 86;
  const valueX = PAD + labelW;
  const valueW = CW - labelW;
  const rows = [
    ['院系', profile.units.join(' · '), 3],
    ['职称', profile.titles.join('、'), 2],
    ['导师', profile.roles.join('、'), 2],
  ].filter(([, value]) => value);
  const rowFontSize = 21;
  const rowLineHeight = 33;
  let rowCount = 0;
  for (const [label, value, maxLines] of rows) {
    setFont(mctx, 500, rowFontSize, SANS);
    const lines = wrapLines(mctx, value, valueW, maxLines);
    add(lines.length * rowLineHeight, rowCount === 0 ? 24 : 8, (ctx, y) => {
      ctx.save();
      ctx.textBaseline = 'top';
      ctx.fillStyle = MUTED;
      setFont(ctx, 600, 13.5, SANS);
      setLetterSpacing(ctx, '1.5px');
      ctx.fillText(label, PAD, y + 8);
      setLetterSpacing(ctx, '0px');
      ctx.fillStyle = INK;
      setFont(ctx, 500, rowFontSize, SANS);
      lines.forEach((line, index) => {
        ctx.fillText(line, valueX, y + index * rowLineHeight);
      });
      ctx.restore();
    });
    rowCount += 1;
  }

  // 4. Research directions: at most 3 tags
  if (profile.directions.length) {
    const tagFontSize = 17.5;
    const tagPadX = 13;
    const tagH = 38;
    const tagGapX = 8;
    const tagGapY = 8;
    const measured = [];
    setFont(mctx, 500, tagFontSize, SANS);
    for (const direction of profile.directions) {
      const text = ellipsize(mctx, direction, valueW - tagPadX * 2);
      const width = Math.min(valueW, Math.ceil(mctx.measureText(text).width) + tagPadX * 2);
      measured.push({ text, width });
    }
    const positions = [];
    let cursorX = 0;
    let rowIndex = 0;
    for (const tag of measured) {
      if (cursorX > 0 && cursorX + tag.width > valueW) {
        rowIndex += 1;
        cursorX = 0;
      }
      positions.push({ ...tag, x: valueX + cursorX, row: rowIndex });
      cursorX += tag.width + tagGapX;
    }
    const tagBlockH = (rowIndex + 1) * tagH + rowIndex * tagGapY;
    add(tagBlockH, rows.length ? 8 : 24, (ctx, y) => {
      ctx.save();
      ctx.fillStyle = MUTED;
      setFont(ctx, 600, 13.5, SANS);
      setLetterSpacing(ctx, '1.5px');
      ctx.textBaseline = 'top';
      ctx.fillText('研究方向', PAD, y + 10);
      setLetterSpacing(ctx, '0px');
      setFont(ctx, 500, tagFontSize, SANS);
      for (const tag of positions) {
        const ty = y + tag.row * (tagH + tagGapY);
        roundedRect(ctx, tag.x, ty, tag.width, tagH, 11);
        ctx.fillStyle = TAG_BG;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = TAG_LINE;
        roundedRect(ctx, tag.x + 0.5, ty + 0.5, tag.width - 1, tagH - 1, 10.5);
        ctx.stroke();
        ctx.fillStyle = TAG_INK;
        ctx.textBaseline = 'middle';
        ctx.fillText(tag.text, tag.x + tagPadX, ty + tagH / 2 + 0.5);
      }
      ctx.restore();
    });
  }

  // 5. Explicit undergraduate recruitment, original wording
  if (profile.undergraduate) {
    const boxPadTop = 17;
    const boxPadBottom = 18;
    const boxPadX = 20;
    const labelH = 18;
    const labelGap = 7;
    const textFontSize = 20;
    const textLineHeight = 31;
    const contentW = CW - boxPadX * 2;
    setFont(mctx, 500, textFontSize, SANS);
    const lines = wrapLines(mctx, profile.undergraduate, contentW, 5);
    const boxH = boxPadTop + labelH + labelGap + lines.length * textLineHeight + boxPadBottom;
    add(boxH, 24, (ctx, y) => {
      ctx.save();
      roundedRect(ctx, PAD, y, CW, boxH, 14);
      ctx.fillStyle = ACCENT_SOFT;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = ACCENT_LINE;
      roundedRect(ctx, PAD + 0.5, y + 0.5, CW - 1, boxH - 1, 13.5);
      ctx.stroke();
      ctx.fillStyle = ACCENT;
      roundedRect(ctx, PAD, y + 14, 4, boxH - 28, 2);
      ctx.fill();

      ctx.fillStyle = ACCENT;
      setFont(ctx, 700, 13, SANS);
      setLetterSpacing(ctx, '1.6px');
      ctx.textBaseline = 'top';
      ctx.fillText('本科进组', PAD + boxPadX, y + boxPadTop);

      setLetterSpacing(ctx, '0px');
      ctx.fillStyle = ACCENT_DEEP;
      setFont(ctx, 500, textFontSize, SANS);
      const textTop = y + boxPadTop + labelH + labelGap;
      lines.forEach((line, index) => {
        ctx.fillText(line, PAD + boxPadX, textTop + index * textLineHeight);
      });
      ctx.restore();
    });
  }

  // 6. Divider
  add(1, 28, (ctx, y) => {
    ctx.fillStyle = RULE;
    ctx.fillRect(PAD, y, CW, 1);
  });

  // 7. Footer: readable URL + site features + QR tile
  const qrSize = 152;
  const qrX = PAD + CW - qrSize;
  const leftW = CW - qrSize - 28;
  const captionH = 17;
  const urlLineHeight = 23;
  const featLineHeight = 23;
  const noteLineHeight = 19;

  setFont(mctx, 600, 15, MONO);
  const urlLines = wrapLines(mctx, url, leftW, 4);
  setFont(mctx, 500, 15, SANS);
  const featureLines = wrapLines(mctx, SITE_FEATURES, leftW, 3);
  setFont(mctx, 500, 12.5, SANS);
  const noteLines = wrapLines(mctx, CARD_NOTE, leftW, 2);

  const cap1Y = 0;
  const urlY = cap1Y + captionH + 7;
  const cap2Y = urlY + urlLines.length * urlLineHeight + 15;
  const featY = cap2Y + captionH + 6;
  const noteY = featY + featureLines.length * featLineHeight + 9;
  const leftH = noteY + noteLines.length * noteLineHeight;
  const footerH = Math.max(qrSize, leftH);

  add(footerH, 26, (ctx, y) => {
    ctx.save();
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    ctx.fillStyle = MUTED;
    setFont(ctx, 600, 12.5, SANS);
    setLetterSpacing(ctx, '1.4px');
    ctx.fillText('扫码访问详情页', PAD, y + cap1Y);

    setLetterSpacing(ctx, '0px');
    ctx.fillStyle = INK;
    setFont(ctx, 600, 15, MONO);
    urlLines.forEach((line, index) => {
      ctx.fillText(line, PAD, y + urlY + index * urlLineHeight);
    });

    ctx.fillStyle = MUTED;
    setFont(ctx, 600, 12.5, SANS);
    setLetterSpacing(ctx, '1.4px');
    ctx.fillText('本站功能', PAD, y + cap2Y);

    setLetterSpacing(ctx, '0px');
    ctx.fillStyle = INK_SOFT;
    setFont(ctx, 500, 15, SANS);
    featureLines.forEach((line, index) => {
      ctx.fillText(line, PAD, y + featY + index * featLineHeight);
    });

    ctx.fillStyle = MUTED;
    setFont(ctx, 500, 12.5, SANS);
    noteLines.forEach((line, index) => {
      ctx.fillText(line, PAD, y + noteY + index * noteLineHeight);
    });

    drawQrTile(ctx, qr, qrX, y, qrSize);
    ctx.restore();
  });

  let cursorY = 46;
  for (const block of blocks) {
    cursorY += block.gapBefore;
    cursorY += block.height;
  }
  const height = Math.ceil(cursorY + 46);

  const canvas = document.createElement('canvas');
  canvas.width = W * CARD_SCALE;
  canvas.height = height * CARD_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  ctx.scale(CARD_SCALE, CARD_SCALE);

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, height);

  let y = 46;
  for (const block of blocks) {
    y += block.gapBefore;
    ctx.save();
    block.draw(ctx, y);
    ctx.restore();
    y += block.height;
  }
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
    alt: `${profile.name}教师收藏卡，稀有度暂未评级，扫码查看档案`,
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
  const cardTitle = makeEl('summary', {}, '预览教师收藏卡');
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
      setStatus('收藏卡生成失败，请重试或复制 Markdown。', 'error');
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
