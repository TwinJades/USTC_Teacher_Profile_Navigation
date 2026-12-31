import {eastLibrary,westLibrary,gaoxinLibrary} from './libraries.mjs';
import {guoPlaza,westLake} from './plaza.mjs';
import {advancedLight,observatory,nightWalk} from './science-scenes.mjs';

// Keep new scenes at the end so the order also defines the gallery legend.
export const scenes=['北门樱花','孺子牛','眼镜湖 · 一鉴亭','郭沫若广场','东区图书馆','也西湖','西区图书馆','高新校区图书馆','合肥先进光源','紫金山天文台','一教夜读'];

const INSCRIPTION_FONT =
  '"KaiTi", "STKaiti", "Kaiti SC", "Songti SC", "SimSun", "Microsoft YaHei", serif';

const W = 158;
const H = 82;

const PINK = ['#c85578', '#ee8caa', '#ffbdd0', '#ffe6ee', '#a83e63'];
const LEAF = ['#3f7a56', '#5fa267', '#8cc581', '#d3e7a0', '#2f6148'];
const GINKGO = ['#a4773b', '#c99d4d', '#e6c26b', '#f5e3a6', '#7f5a31'];
const WILLOW = ['#6f9a55', '#93bb66', '#bfd87f', '#e2efa8', '#587f47'];

function seeded(id) {
  let seed = 2166136261;
  for (const ch of String(id ?? '')) {
    seed ^= ch.charCodeAt(0);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  seed = (seed ^ (seed >>> 16)) >>> 0;
  seed = Math.imul(seed, 0x7feb352d) >>> 0;
  seed = (seed ^ (seed >>> 15)) >>> 0;
  seed = Math.imul(seed, 0x846ca68b) >>> 0;
  seed = (seed ^ (seed >>> 16)) >>> 0;
  return n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  };
}

// Preserve every surviving scene's original seed slot. Redistribute only
// the two retired lecture-hall variants, without overweighting the night view.
const originalSlots=[0,null,1,2,null,3,4,5,6,7,8,9,10];
function chooseScene(random){
  return originalSlots[random(originalSlots.length)] ?? random(scenes.length);
}

export function sceneIndex(id){
  return chooseScene(seeded(id));
}

export function drawCampus(ctx, x, y, id) {
  const random=seeded(id);
  const scene=chooseScene(random);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(4, 4);
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();

  function box(bx, by, bw, bh, color) {
    if (bw <= 0 || bh <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(bx, by, bw, bh);
  }

  function disk(cx, cy, r, color) {
    const radius = Math.round(r);
    if (radius <= 0) return;
    for (let i = -radius; i <= radius; i += 1) {
      const span = Math.round(Math.sqrt(radius * radius - i * i));
      box(cx - span, cy + i, 2 * span + 1, 1, color);
    }
  }

  function sky(top, bottom, sunX, sunY, sunR, sunColor) {
    const air = ctx.createLinearGradient(0, 0, 0, 58);
    air.addColorStop(0, top);
    air.addColorStop(1, bottom);
    box(0, 0, W, H, air);
    disk(sunX, sunY, sunR + 2, '#fff4d9');
    disk(sunX, sunY, sunR, sunColor);
    for (let i = 0; i < 7; i += 1) {
      const a = random(150) - 10;
      const b = 5 + random(28);
      const w = 16 + random(15);
      box(a + 2, b + 2, w - 4, 1, '#f2e4cd');
      box(a, b, w, 2, '#fffdf4');
      box(a + 3, b - 2, Math.max(4, w - 8), 2, '#fffdf4');
      box(a + 6, b - 4, Math.max(3, w - 15), 2, '#fffdf4');
    }
    for (let i = 0; i < 3; i += 1) {
      const a = 58 + random(62);
      const b = 7 + random(15);
      box(a, b, 2, 1, '#385553');
      box(a + 2, b + 1, 1, 1, '#385553');
      box(a + 3, b, 2, 1, '#385553');
    }
  }

  // Tiny inscription on the gate lintel / sculpture plaque. Falls back to
  // pixel blocks when a minimal canvas implementation has no text API.
  function inscription(value, cx, cy, size, color) {
    if (typeof ctx.fillText === 'function') {
      ctx.save();
      ctx.fillStyle = color;
      ctx.font = `700 ${size}px ${INSCRIPTION_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(value, cx, cy);
      ctx.restore();
      return;
    }
    const unit = Math.max(1, Math.round(size * 0.58));
    const start = Math.round(cx - (value.length * unit) / 2);
    for (let i = 0; i < value.length; i += 1) {
      box(start + i * unit, Math.round(cy - size / 2), Math.max(1, unit - 1), Math.round(size), color);
    }
  }

  function canopy(cx, cy, r, palette) {
    const radius = Math.max(4, Math.round(r));
    const blobs = [
      [-0.56, 0.14, 0.55],
      [0.56, 0.1, 0.55],
      [0, -0.42, 0.58],
      [-0.3, 0.42, 0.48],
      [0.34, 0.4, 0.48],
      [0, -0.02, 0.62],
      [-0.7, -0.2, 0.36],
      [0.7, -0.18, 0.36],
    ];
    for (const [ox, oy, rr] of blobs) {
      disk(Math.round(cx + ox * radius), Math.round(cy + oy * radius + 1), Math.max(2, rr * radius), palette[0]);
    }
    for (const [ox, oy, rr] of blobs) {
      disk(Math.round(cx + ox * radius), Math.round(cy + oy * radius), Math.max(2, rr * radius), palette[1]);
    }
    for (const [ox, oy, rr] of blobs) {
      disk(Math.round(cx + ox * radius - 1), Math.round(cy + oy * radius - 2), Math.max(2, rr * radius * 0.7), palette[2]);
    }
    const dots = Math.max(6, Math.round(radius * 1.1));
    for (let i = 0; i < dots; i += 1) {
      const dx = Math.round((random(200) / 100 - 1) * radius * 0.85);
      const dy = Math.round((random(200) / 100 - 1) * radius * 0.6);
      box(cx + dx, cy + dy, 1 + random(2), 1, i % 3 === 0 ? palette[4] : palette[3]);
    }
  }

  function cherryTree(bx, by, h, r, palette) {
    box(bx - 1, by - h, 3, h, '#5a4037');
    box(bx - 1, by - h, 1, h, '#7a5a49');
    box(bx + 1, by - h, 1, h, '#3f2e28');
    box(bx - 1, by - h - 3, 2, 8, '#4e3830');
    box(bx - Math.max(3, Math.round(r * 0.5)), by - h + 1, Math.max(3, Math.round(r * 0.5)), 1, '#4e3830');
    box(bx + 2, by - h, Math.max(3, Math.round(r * 0.45)), 1, '#4e3830');
    const whiteH = Math.max(4, Math.min(8, Math.round(h * 0.24)));
    box(bx - 2, by - whiteH, 4, whiteH, '#f2ecdd');
    box(bx - 2, by - whiteH, 1, whiteH, '#fffaf0');
    box(bx + 1, by - whiteH, 1, whiteH, '#d4cab6');
    const cy = by - h - Math.round(r * 0.78);
    const cx = bx + (bx < 79 ? Math.round(r * 0.26) : -Math.round(r * 0.26));
    canopy(cx, cy, r, palette);
  }

  // ---------------------------------------------------------------- 老北门
  function sceneGate() {
    sky('#8fd0dd', '#ffe9c8', 22 + random(16), 15, 8, '#ffe1a6');

    // Trees outside the gate.
    for (const [bx, by, r, p] of [
      [8, 61, 12, LEAF],
      [19, 59, 8, GINKGO],
      [141, 59, 9, LEAF],
      [151, 61, 12, GINKGO],
    ]) {
      box(bx - 1, by - r, 3, r, '#5b4134');
      canopy(bx, by - r - 2, r, p);
    }

    // Lawn, and the avenue narrowing to its vanishing point inside the gate.
    box(0, 57, W, 25, '#9ac27a');
    box(0, 59, W, 2, '#88b470');
    box(44, 53, 70, 4, '#a6cc84');
    for (let i = 0; i < 42; i += 1) {
      box(random(W), 62 + random(20), 1 + random(3), 1, i % 3 ? '#7fae6c' : '#b1d48d');
    }
    for (let yy = 54; yy < H; yy += 1) {
      const half = Math.max(1, yy - 53);
      box(79 - half, yy, half * 2, 1, yy % 7 === 0 ? '#deccaa' : yy % 2 ? '#eadab8' : '#e5d4b1');
      box(79 - half, yy, 1, 1, '#f6ebd2');
      box(79 + half - 1, yy, 1, 1, '#c9b48c');
    }

    // Two rows of cherry trees along the avenue, receding to the vanishing point:
    // bases sink and crowns rise toward it, both shrinking with distance.
    for (const s of [0.12, 0.2, 0.3, 0.45, 0.62, 0.82, 1]) {
      const by = Math.round(53 + 15 * s);
      const off = Math.round(by - 53 + 3 + 5 * s);
      const r = Math.round(1.5 + 6.5 * s);
      const cy = Math.round(53 - 6 * s);
      for (const side of [-1, 1]) {
        const bx = 79 + side * off;
        if (s > 0.5) {
          cherryTree(bx, by, by - cy - Math.round(r * 0.78), r, PINK);
          continue;
        }
        // Far trees are only a few pixels: a thin trunk under a small crown.
        box(bx, cy, 1, by - cy, '#6b4d40');
        if (s > 0.25) box(bx, by - 2, 1, 2, '#f0e8d8');
        disk(bx, cy, r, PINK[0]);
        disk(bx, cy - 1, Math.max(1, r - 1), PINK[1]);
        box(bx - 1, cy - r, 2, 1, PINK[2]);
      }
    }

    // Gate shadow and pillars (cream concrete, simple 1950s silhouette).
    box(25, 72, 108, 2, '#86ad73');
    const pillar = (px) => {
      box(px, 41, 16, 28, '#efe2c2');
      box(px, 41, 2, 28, '#fff6de');
      box(px + 12, 41, 2, 28, '#cdbb98');
      box(px - 1, 39, 18, 4, '#f7ecd1');
      box(px - 1, 43, 18, 1, '#b8a582');
      for (let jy = 47; jy < 68; jy += 6) box(px + 2, jy, 12, 1, '#ddcdab');
      for (let i = 0; i < 4; i += 1) box(px + 3 + random(10), 46 + random(20), 1, 1, '#d6c4a0');
      box(px - 2, 68, 20, 5, '#d8c7a3');
      box(px - 2, 68, 20, 1, '#f6ebcf');
      box(px - 2, 71, 20, 2, '#b3a181');
    };
    pillar(30);
    pillar(112);

    // Lintel beam with the red calligraphy.
    box(24, 27, 110, 14, '#f0e3c6');
    box(22, 24, 114, 3, '#fbf0d8');
    box(22, 27, 114, 1, '#cbb995');
    box(24, 39, 110, 2, '#d8c7a3');
    box(24, 27, 2, 12, '#fff6de');
    box(132, 27, 2, 12, '#cdbb98');
    box(32, 29, 1, 9, '#e3d4b4');
    box(126, 29, 1, 9, '#e3d4b4');
    inscription('中国科学技术大学', 79, 33.9, 6.2, '#b23826');

    // Low hedges flanking the gate.
    for (const [hx, hw] of [[0, 28], [131, 27]]) {
      box(hx, 67, hw, 7, '#6da368');
      for (let i = 0; i < hw; i += 4) {
        disk(hx + i + 2, 66, 4 + random(2), i % 8 ? '#79b172' : '#5e9560');
      }
      box(hx, 68, hw, 1, '#4f8258');
      for (let i = 0; i < Math.floor(hw / 8); i += 1) {
        box(hx + 2 + random(hw - 4), 64 + random(4), 2, 1, '#ffd9e2');
      }
    }

    // Old wisteria: leafy crown and long purple racemes hanging beside the
    // inscription, never over the red characters.
    for (let i = 0; i < 18; i += 1) {
      const left = i % 2 === 0;
      const vx = left ? 10 + random(40) : 108 + random(38);
      const vy = 20 + random(8);
      disk(vx, vy, 3 + random(3), i % 3 ? '#5b9860' : '#7bb673');
      box(vx - 2, vy + 2, 4, 1, '#3e7350');
    }
    for (let i = 0; i < 4; i += 1) {
      disk(52 + random(52), 21 + random(2), 2 + random(2), i % 2 ? '#5b9860' : '#7bb673');
    }
    for (let s = 0; s < 30; s += 1) {
      const left = s % 2 === 0;
      const vx = left ? 11 + random(38) : 109 + random(36);
      const top = 25 + random(5);
      const len = 8 + random(22);
      for (let d = 0; d < len; d += 2) {
        const width = d > len * 0.6 ? (random(2) ? 2 : 1) : 3;
        const bx = vx + (d > 4 && random(3) === 0 ? (random(2) ? 1 : -1) : 0);
        box(bx, top + d, width, 2, d % 6 === 0 ? '#dac8f2' : d % 6 === 2 ? '#a986d8' : '#8d6ac5');
      }
    }
    for (let vy = 41; vy < 68; vy += 4) box(27 + (vy % 8 ? 0 : 1), vy, 2, 4, '#6f5140');

    // Fallen petals along the path.
    for (let i = 0; i < 28; i += 1) {
      box(26 + random(106), 61 + random(20), 1 + random(2), 1, i % 3 ? '#ffd3de' : '#f6a7bb');
    }
  }

  // ------------------------------------------------------------ 孺子牛
  function sceneOx() {
    sky('#98cfdd', '#ffe8c0', 118 + random(14), 15, 8, '#ffe0a0');

    // Distant tree line.
    box(0, 49, W, 16, '#7fb075');
    for (let i = 0; i < 12; i += 1) {
      canopy(i * 14 + random(8), 45 + random(6), 7 + random(4), i % 4 === 3 ? GINKGO : LEAF);
    }

    // Red-brick campus building behind the hedge.
    box(102, 37, 50, 18, '#b65741');
    box(101, 35, 52, 2, '#8a3a2e');
    box(102, 37, 50, 1, '#d57758');
    for (let wy = 40; wy < 52; wy += 5) {
      for (let wx = 106; wx < 148; wx += 7) {
        box(wx, wy, 4, 3, '#fcf0d5');
        box(wx, wy + 2, 4, 1, '#7b9aa0');
      }
    }

    // Framing trees.
    for (const [bx, by, r, p] of [[6, 64, 13, LEAF], [153, 63, 13, LEAF]]) {
      box(bx - 1, by - r, 3, r, '#5b4134');
      canopy(bx, by - r - 3, r, p);
    }

    // Hedge, plaza and the stepped granite pedestal.
    for (let hx = -2; hx < W + 4; hx += 7) {
      disk(hx + random(4), 61 + random(2), 5 + random(2), hx % 14 ? '#4f8d5e' : '#3f7a56');
    }
    box(0, 62, W, 5, '#3f7a56');
    box(0, 64, W, 2, '#2f6148');
    for (let i = 0; i < 44; i += 1) {
      box(random(W), 57 + random(6), 1, 1, i % 2 ? '#7db87b' : '#5da068');
    }

    box(0, 66, W, 16, '#e7d7b6');
    box(0, 66, W, 1, '#f3e8ce');
    for (let py = 71; py < H; py += 5) box(0, py, W, 1, '#d6c39f');
    for (let i = 0; i < 14; i += 1) box(random(W), 67 + random(4), 1, 4, '#dccba9');
    box(40, 76, 80, 2, '#c8b48d');
    box(46, 78, 68, 1, '#d2c09b');

    // Bottom step with bronze plaque.
    box(42, 70, 76, 6, '#d9c9a8');
    box(42, 70, 76, 2, '#f2e5cb');
    box(42, 74, 76, 2, '#b9a786');
    box(48, 65, 64, 6, '#e3d4b6');
    box(48, 65, 64, 1, '#f8efda');
    box(48, 69, 64, 2, '#c4b291');
    box(50, 62, 60, 4, '#d6c5a3');
    box(52, 60, 56, 6, '#ebdec3');
    box(52, 60, 56, 1, '#fbf2dd');
    box(52, 65, 56, 1, '#c4b291');

    box(68, 71, 22, 5, '#5c4a36');
    box(69, 72, 20, 3, '#7a6244');
    inscription('孺子牛', 79, 73.6, 3.1, '#f4d997');

    // A pale sculpted globe and two foreshortened calves leaning into it.
    disk(79,32,15,'#657780');disk(78,31,14,'#c3d2d0');disk(76,29,11,'#f4efe1');
    disk(82,26,5,'#9cb1b1');disk(86,31,4,'#91a4aa');disk(73,35,4,'#afc0c1');
    function drawOx() {
      const dark='#53636b',body='#d6d6c7',light='#f6efdc',hi='#fffef1';
      const shade='#98a4a4',horn='#fff8df',hornShade='#96a09f';

      // planted legs
      box(54, 52, 4, 9, body);
      box(55, 53, 2, 7, light);
      box(53, 59, 6, 2, dark);
      box(54, 59, 4, 1, shade);
      box(68, 52, 4, 9, body);
      box(69, 53, 2, 7, light);
      box(67, 59, 6, 2, dark);
      // lifted foreleg and kicked-back hind leg
      box(48, 54, 6, 3, body);
      box(44, 55, 5, 3, body);
      box(45, 56, 4, 1, light);
      box(41, 56, 4, 3, dark);
      box(42, 57, 3, 2, shade);
      box(72, 53, 5, 3, body);
      box(76, 52, 3, 3, body);
      box(78, 51, 2, 2, dark);

      // body mass, shoulder hump and highlights
      disk(65, 47, 10, dark);
      box(55, 43, 18, 12, dark);
      disk(65, 47, 10, body);
      box(56, 44, 16, 11, body);
      disk(69, 42, 6, body);
      disk(68, 41, 4, light);
      box(57, 53, 15, 2, shade);
      disk(59, 50, 4, shade);
      box(60, 44, 10, 2, light);
      box(64, 43, 6, 1, hi);

      // neck and lowered head with muzzle, horn and ear
      box(52, 44, 8, 8, body);
      box(53, 45, 6, 3, light);
      box(47, 46, 10, 8, dark);
      box(48, 47, 8, 6, body);
      disk(51, 49, 4, body);
      box(42, 49, 7, 4, dark);
      box(43, 50, 6, 3, shade);
      box(44, 50, 5, 2, body);
      box(51, 47, 4, 2, light);
      box(52, 46, 3, 1, hi);
      box(44, 52, 1, 1, dark);
      box(52, 49, 1, 1, dark);
      box(51, 48, 1, 1, '#f5e6c2');
      box(54, 44, 2, 2, shade);
      box(50, 45, 2, 2, hornShade);
      box(49, 43, 2, 2, horn);
      box(50, 41, 2, 2, horn);
      box(52, 40, 2, 2, horn);
      box(54, 40, 1, 1, horn);
      box(55, 44, 2, 2, hornShade);
      box(56, 42, 2, 2, hornShade);

      // tail curling back toward the globe
      box(75, 43, 3, 3, shade);
      box(77, 41, 2, 4, shade);
      box(78, 40, 1, 2, dark);
    }
    ctx.save();
    ctx.translate(35,6);ctx.scale(.86,.86);drawOx();
    ctx.restore();
    ctx.save();
    ctx.translate(120,3);ctx.scale(-1,1);drawOx();
    ctx.restore();

    // Fallen petals on the plaza.
    for (let i = 0; i < 22; i += 1) {
      const px = 6 + random(146);
      const py = 68 + random(13);
      if (px > 66 && px < 92 && py > 69 && py < 77) continue;
      box(px, py, 1 + random(2), 1, i % 3 ? '#ffd6df' : '#f2a4b8');
    }
  }

  // ------------------------------------------------------------ 眼镜湖·一鉴亭
  function scenePavilion() {
    sky('#8ecbd8', '#ffeccd', 24 + random(14), 14, 8, '#ffe1a8');

    // Far bank.
    box(0, 51, W, 4, '#93b77b');
    box(0, 53, W, 2, '#6f9b78');
    for (let i = 0; i < 11; i += 1) {
      const tx = 6 + i * 15 + random(6);
      const ty = 47 + random(4);
      const pink = i === 1 || i === 7;
      canopy(tx, ty, 7 + random(3), pink ? PINK : LEAF);
    }

    // Lake surface.
    const water = ctx.createLinearGradient(0, 54, 0, H);
    water.addColorStop(0, '#a8d7dd');
    water.addColorStop(0.55, '#83bccb');
    water.addColorStop(1, '#5f9eaf');
    box(0, 54, W, 28, water);
    for (let i = 0; i < 42; i += 1) {
      box(random(150), 56 + random(25), 3 + random(9), 1, i % 3 ? '#c5e5e8' : '#6da8b8');
    }

    // Willow on the far right bank, draping over the water.
    box(146, 29, 3, 26, '#5d4535');
    box(146, 29, 1, 26, '#7b5b45');
    box(138, 27, 9, 2, '#5d4535');
    box(132, 29, 8, 1, '#5d4535');
    box(150, 26, 8, 2, '#5d4535');
    box(154, 28, 4, 1, '#5d4535');
    canopy(146, 25, 10, WILLOW);
    for (let i = 0; i < 22; i += 1) {
      const sx = 126 + random(30);
      const top = 24 + random(8);
      const len = 6 + random(20);
      for (let d = 0; d < len; d += 2) {
        const col = d % 4 === 0 ? '#d9e89a' : d % 4 === 2 ? '#b5d47a' : '#88b661';
        box(sx + (d > len * 0.5 && random(3) === 0 ? 1 : 0), top + d, 1, 2, col);
      }
    }

    // Reflection of the pavilion in the lake.
    for (let yy = 65; yy < 81; yy += 1) {
      const t = (yy - 65) / 16;
      const half = Math.round(22 - t * 5);
      if (yy % 3 === 1) continue;
      for (let rx = -half; rx < half; rx += 7) {
        if (random(3) === 0) continue;
        const col = yy < 70 ? (yy % 2 ? '#c09a84' : '#d9c8ab') : yy % 2 ? '#9a6f63' : '#88aeb4';
        box(86 + rx, yy, 4 + random(3), 1, col);
      }
    }

    // Stone platform and the hexagonal pavilion.
    box(62, 60, 48, 4, '#e8dabd');
    box(62, 60, 48, 1, '#fbf2dd');
    box(62, 63, 48, 1, '#c9b794');
    box(62, 64, 48, 2, '#8f7f67');
    box(64, 66, 44, 2, '#5c7f88');
    box(78, 64, 16, 2, '#e0d0ad');
    box(78, 65, 16, 1, '#9a8a70');

    // Open interior, railings, lantern.
    box(68, 45, 38, 15, '#3f6a69');
    box(68, 45, 38, 2, '#2e5254');
    box(69, 54, 36, 1, '#f1e4c6');
    box(69, 57, 36, 1, '#e6d6b5');
    box(69, 60, 36, 1, '#f4e7ca');
    for (let rx = 71; rx < 105; rx += 4) {
      box(rx, 54, 1, 6, '#e9d8b8');
      box(rx + 1, 55, 1, 4, '#a84934');
    }
    box(85, 45, 1, 2, '#5c3a2c');
    box(84, 47, 4, 4, '#cf4a33');
    box(84, 47, 1, 4, '#e97852');
    box(84, 51, 4, 1, '#f0c16c');
    box(86, 52, 1, 2, '#e8b25e');

    const column = (cx) => {
      box(cx, 44, 3, 17, '#8f3b30');
      box(cx, 44, 1, 17, '#c15a45');
      box(cx + 2, 44, 1, 17, '#6a2a25');
      box(cx - 1, 59, 5, 2, '#dfcfaf');
      box(cx - 1, 44, 5, 1, '#6f2e28');
    };
    for (const cx of [66, 78, 92, 104]) column(cx);

    // Roof: flared eave with upturned golden corners and a finial.
    for (let ry = 24; ry <= 41; ry += 1) {
      const t = (ry - 24) / 17;
      const half = Math.round(3 + 35 * Math.pow(t, 1.35));
      const left = 86 - half;
      const tone = ry % 4 === 0 ? '#7f322b' : ry % 4 === 2 ? '#a54638' : '#8f3a30';
      box(left, ry, half * 2, 1, tone);
      box(left, ry, 1, 1, '#642823');
      box(left + half * 2 - 1, ry, 1, 1, '#642823');
    }
    box(46, 41, 80, 2, '#7c302a');
    box(46, 41, 80, 1, '#a34537');
    box(46, 43, 80, 1, '#5a2622');
    box(43, 40, 7, 2, '#9c4135');
    box(40, 38, 5, 2, '#a94a3a');
    box(39, 36, 3, 2, '#e8bd70');
    box(42, 37, 4, 1, '#7f322b');
    box(122, 40, 7, 2, '#9c4135');
    box(127, 38, 5, 2, '#a94a3a');
    box(130, 36, 3, 2, '#e8bd70');
    box(126, 37, 4, 1, '#7f322b');
    box(86, 15, 1, 8, '#e6b96c');
    disk(86, 19, 2, '#f0cb83');
    box(85, 23, 3, 2, '#6f2e28');
    for (const ry of [30, 35]) {
      const t = (ry - 24) / 17;
      const half = Math.round(3 + 35 * Math.pow(t, 1.35));
      box(86 - Math.round(half * 0.55), ry, 2, 1, '#c96a4d');
      box(86 + Math.round(half * 0.45), ry, 2, 1, '#c96a4d');
    }

    // Zigzag corridor (曲廊) from the platform to the left bank.
    function causeway(x0, y0, w) {
      box(x0, y0, w, 3, '#eadcc0');
      box(x0, y0, w, 1, '#fcf3de');
      box(x0, y0 + 2, w, 1, '#cbb994');
      box(x0, y0 + 3, w, 2, '#8d7f67');
      box(x0, y0 + 5, w, 1, '#5a8f9f');
      box(x0, y0 - 3, w, 1, '#e8d6b4');
      for (let px = x0 + 3; px < x0 + w - 2; px += 7) {
        box(px, y0 - 2, 1, 4, '#b44938');
        box(px, y0 - 4, 2, 1, '#f5e6c8');
      }
    }
    causeway(40, 63, 24);
    box(38, 66, 7, 4, '#e5d6b8');
    box(38, 66, 7, 1, '#fbf2dc');
    box(38, 69, 7, 2, '#b4a382');
    box(38, 71, 7, 1, '#5a8f9f');
    causeway(24, 69, 21);
    box(22, 72, 7, 4, '#e5d6b8');
    box(22, 72, 7, 1, '#fbf2dc');
    box(22, 75, 7, 2, '#b4a382');
    box(22, 77, 7, 1, '#5a8f9f');
    causeway(8, 75, 21);

    // Near bank where the corridor lands.
    box(0, 78, 14, 4, '#8fbd7c');
    box(0, 78, 14, 1, '#b9d795');
    box(0, 80, 9, 2, '#c9bca0');
    box(0, 80, 9, 1, '#e4d8bd');
    for (let i = 0; i < 6; i += 1) box(random(12), 78 + random(3), 1, 2, '#5e9560');

    // Lotus pads and blossoms in the foreground water.
    function lotus(cx, cy) {
      disk(cx, cy, 4, '#3f7c5d');
      disk(cx - 1, cy - 1, 3, '#5fa474');
      box(cx - 4, cy, 3, 1, '#2f6148');
      box(cx + 1, cy - 5, 2, 3, '#f4a8be');
      box(cx - 1, cy - 4, 2, 2, '#ffd0dd');
      box(cx + 2, cy - 4, 2, 2, '#f7bccb');
      box(cx + 1, cy - 3, 1, 1, '#fff0c2');
    }
    lotus(34, 78);
    lotus(46, 80);
    lotus(118, 78);
    lotus(131, 80);

    // A few drifting petals on the water.
    for (let i = 0; i < 12; i += 1) {
      box(30 + random(100), 61 + random(19), 1 + random(2), 1, i % 2 ? '#ffd6df' : '#f6e9d7');
    }
  }

  const draw=[sceneGate,sceneOx,scenePavilion,
    guoPlaza,eastLibrary,westLake,westLibrary,gaoxinLibrary,advancedLight,observatory,nightWalk][scene];
  draw({box,disk,canopy,cherryTree,sky,inscription,random,LEAF,GINKGO,PINK});

  ctx.restore();
}
