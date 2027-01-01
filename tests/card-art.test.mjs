import test from 'node:test';
import assert from 'node:assert/strict';
import {attributes} from '../site/assets/card-art.mjs';
import {buildCardCanvas, normalizeScore} from '../site/share.mjs';

function mockContext() {
  const texts = [];
  const rects = [];
  const paths = [];
  let path = null;
  const gradient = () => ({addColorStop() {}});
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    lineJoin: 'miter',
    save() {},
    restore() {},
    scale() {},
    translate() {},
    rotate() {},
    transform() {},
    clip() {},
    setLineDash() {},
    beginPath() {
      path = [];
      paths.push(path);
    },
    moveTo(x, y) {
      path?.push([x, y]);
    },
    lineTo(x, y) {
      path?.push([x, y]);
    },
    arcTo() {},
    closePath() {},
    quadraticCurveTo() {},
    rect() {},
    fill() {},
    stroke() {},
    fillRect(x, y, w, h) {
      rects.push({x, y, w, h, fillStyle: ctx.fillStyle});
    },
    strokeRect() {},
    fillText(text, x, y) {
      texts.push({text: String(text), x, y, font: ctx.font, fillStyle: ctx.fillStyle});
    },
    strokeText() {},
    measureText(text) {
      const match = /\d+(?:\.\d+)?px/.exec(ctx.font);
      const size = match ? Number.parseFloat(match[0]) : 16;
      return {width: String(text).length * size * 0.6};
    },
    createLinearGradient: gradient,
    createRadialGradient: gradient,
  };
  return {ctx, texts, rects, paths};
}

test('属性图与方格条几何封顶100，显示0-150真实数值', () => {
  const {ctx, texts, rects, paths} = mockContext();
  const axes = [
    {label: '学术影响', value: 137},
    {label: '科研活力', value: 100},
    {label: '原创突破', value: 144},
    {label: '交叉广度', value: 64},
    {label: '公共服务', value: 0},
    {label: '?', value: null},
  ];
  attributes(ctx, axes, 0, 'sans-serif', 'monospace');
  const shown = texts.map(t => t.text);
  for (const value of ['137', '100', '144', '64', '0', '?']) {
    assert.ok(shown.includes(value), `应显示真实分值 ${value}`);
  }

  const ink = name => texts.find(t => t.text === name).fillStyle;
  const labels = ['学术影响', '原创突破', '公共服务'];
  assert.equal(ink('公共服务'), ink('交叉广度'));
  assert.equal(new Set(labels.map(ink)).size, 3);
  for (const label of labels) assert.equal(ink(label), ink(label.slice(0,2)));
  const polygons = paths.filter(p => p.length === 6);
  assert.equal(polygons.length, 4);
  const data = polygons[3];
  const radii = data.map(([x, y]) => Math.hypot(x - 132, y - 140));
  for (const r of radii) assert.ok(r <= 102 + 1e-9, `雷达半径 ${r} 越过外圈`);
  assert.ok(Math.abs(radii[0] - 102) < 1e-9, '137 应封顶在外圈');
  assert.ok(Math.abs(radii[2] - 102) < 1e-9, '超过 100 的数值也应封顶');
  assert.ok(radii[3] < 102 && radii[3] > 0);
  assert.ok(radii[4] === 0 && radii[5] === 0);

  const fills = rects.filter(r => r.x === 380 && r.h === 18 && r.fillStyle !== '#e6e2d2');
  assert.deepEqual(fills.map(r => r.w), [198, 198, 198, 127, 0]);
  for (const r of rects) {
    if (r.x >= 380) assert.ok(r.w <= 198, `方格条宽度 ${r.w} 越过轨道`);
  }
});

test('分享评分保留 0-150 数值，高值绘制不越界', () => {
  const score = normalizeScore({
    grade: 'SSR',
    axes: [
      {label: '学术影响', value: 137},
      {label: '科研活力', value: 121},
      {label: '原创突破', value: 150},
      {label: '交叉广度', value: 99},
      {label: '国际交流', value: 0},
      {label: '课程教学', value: null},
    ],
  });
  assert.deepEqual(score.axes.map(a => a.value), [137, 121, 150, 99, 0, null]);
  const bounded = normalizeScore({
    axes: [
      {label: 'a', value: 250},
      {label: 'b', value: -8},
      {label: 'c', value: 0},
      {label: 'd', value: 100},
      {label: 'e', value: 200},
      {label: 'f', value: '150'},
    ],
  });
  assert.deepEqual(bounded.axes.map(a => a.value), [150, 0, 0, 100, 150, null]);

  const {ctx, texts} = mockContext();
  const previous = globalThis.document;
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, 'canvas');
      return {width: 0, height: 0, getContext: () => ctx};
    },
  };
  try {
    const profile = {
      name: '测试教师',
      id: 't0123456789abcdef',
      score,
      units: ['数学科学学院'],
      titles: ['教授'],
      roles: ['博士生导师'],
      directions: ['基础数学'],
      undergraduate: '',
    };
    const canvas = buildCardCanvas(profile, 'https://example.test/teacher/t0123456789abcdef/');
    assert.ok(canvas.width > 0 && canvas.height > 0);
    const shown = texts.map(t => t.text);
    for (const value of ['137', '121', '150', '99', '0', '?']) {
      assert.ok(shown.includes(value), `分享图应显示真实分值 ${value}`);
    }
  } finally {
    globalThis.document = previous;
  }
});
