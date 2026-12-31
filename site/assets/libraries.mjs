// 158 × 82 pixel scenes for three verified USTC libraries (rendered 4×).
// Each scene is drawn from the given helpers only and fills the whole grid.
// The only lettering drawn is the East entrance 圖書館 panel, which the
// official photograph shows; the other two facades carry no plate or text.
// References (official):
// - Gallery: https://lib.ustc.edu.cn/本馆概况/图书馆风貌/
// - East entrance (orange terracotta pylons with inner slit windows, white
//   圖書館 panel, grey granite portal and split grand stairs): 东区图书馆-2
// - East intro: https://lib.ustc.edu.cn/本馆概况/东区图书馆简介 (2013, 6 floors)
// - West (brick tower, white band of five arched windows, white double-arch
//   crown, brick low block; 1997, 12 floors): 西区图书馆-摄影：张海涛 + 西区图书馆简介
// - Gaoxin (white grid-panel monolith with thin strip windows, two-tier red
//   slat podium, ribbon-window wing, lakeside lawn): 高新区图书馆-3 + 高新校区图书馆简介
//   (2021, 13 floors) and https://news.ustc.edu.cn/info/1056/77912.htm

const W = 158;
const H = 82;

// ------------------------------------------------------------------ East
// 东区图书馆正门: warm orange tile pylons & side wings, white panel with gold
// 圖書館, recessed blue curtain wall, stepped stone gateway and split stairs.
export function eastLibrary({ box, disk, canopy, cherryTree, sky, inscription, random, LEAF, GINKGO, PINK }) {
  sky('#63bde4', '#ffe9c4', 128 + random(8), 14, 7, '#ffe2a0');
  for (const [cx, cy, w] of [[14, 8, 22], [42, 19, 14], [104, 6, 16]]) {
    box(cx, cy, w, 2, '#fffaf0');
    box(cx + 3, cy - 2, Math.max(4, w - 8), 2, '#fffaf0');
    box(cx + 1, cy + 2, w - 2, 1, '#f2dfc4');
  }

  // Peeking campus trees behind the building edges.
  canopy(2, 52, 8, LEAF);
  canopy(10, 58, 6, GINKGO);
  canopy(155, 53, 8, LEAF);
  canopy(148, 58, 6, GINKGO);

  // Lawn and paved forecourt.
  box(0, 64, W, 18, '#93bf74');
  for (let i = 0; i < 26; i += 1) {
    const gx = random(12);
    box(random(2) ? gx : 146 + random(12), 67 + random(14), 1 + random(2), 1, i % 2 ? '#7fb066' : '#b2d68c');
  }
  box(12, 66, 134, 16, '#e8dcc4');
  box(12, 66, 134, 1, '#f7eedb');
  box(12, 81, 134, 1, '#d4c6ab');
  for (const py of [70, 75, 80]) box(12, py, 134, 1, '#d4c6ab');
  for (let bx = 22; bx <= 138; bx += 16) {
    for (const [y0, y1] of [[67, 70], [71, 75], [76, 80]]) {
      for (let yy = y0; yy <= y1; yy += 2) box(bx + (yy > 73 ? (bx < 79 ? -1 : 1) : 0), yy, 1, 1, '#d8cab0');
    }
  }
  for (let i = 0; i < 36; i += 1) box(14 + random(130), 67 + random(14), 1 + random(2), 1, i % 3 ? '#efe5cf' : '#d9cbb0');

  // ---- side wings (cream stone with green-glass grid windows)
  function wing(x0, x1) {
    box(x0, 31, x1 - x0, 35, '#efe3c8');
    box(x0, 31, 2, 35, '#fbf3e0');
    box(x1 - 2, 31, 2, 35, '#cdbb98');
    box(x0 - 1, 29, x1 - x0 + 2, 3, '#f8efd9');
    box(x0 - 1, 29, x1 - x0 + 2, 1, '#fffaf0');
    box(x0 - 1, 31, x1 - x0 + 2, 1, '#c7b48e');
    box(x0, 62, x1 - x0, 4, '#d9c9a9');
    box(x0, 62, x1 - x0, 1, '#f3e8cf');
    for (let wy = 34; wy <= 58; wy += 6) {
      for (let wx = x0 + 3; wx <= x1 - 7; wx += 6) {
        box(wx, wy, 4, 4, '#d8c9a9');
        box(wx, wy, 4, 3, '#6e9ea6');
        box(wx, wy, 4, 1, '#9dc7c8');
        box(wx + 1, wy + 1, 1, 2, '#cfe3dc');
        box(wx + 2, wy + 1, 1, 2, '#3f6f7c');
        box(wx, wy + 3, 4, 1, '#fbf3e0');
        box(wx, wy + 4, 4, 1, '#cbb994');
      }
    }
  }
  wing(10, 38);
  wing(120, 148);

  // ---- white name panel between the pylons
  box(62, 23, 34, 2, '#b8b09d');
  box(62, 24, 34, 12, '#e9e6dc');
  box(62, 24, 34, 1, '#fbf9f1');
  box(62, 24, 2, 12, '#f7f4ea');
  box(94, 24, 2, 12, '#cbc7ba');
  for (let px = 65; px < 96; px += 4) box(px, 25, 1, 11, '#d6d3c7');
  box(62, 28, 34, 1, '#dedbd0');
  box(62, 32, 34, 1, '#dedbd0');
  inscription('圖書館', 78.7, 30.6, 5.8, '#8d6522');
  inscription('圖書館', 78.5, 30, 5.8, '#d6a646');
  box(90, 32, 2, 2, '#b43a2f');

  // ---- curtain wall strip under the panel
  box(62, 35, 34, 1, '#b7ad98');
  for (let gx = 62; gx < 96; gx += 5) {
    const w = Math.min(4, 96 - gx);
    box(gx, 36, w, 5, '#4a8aa8');
    box(gx, 36, w, 1, '#8fc8da');
    box(gx, 40, w, 1, '#b9dde2');
    if (gx < 92) box(gx + 4, 36, 1, 5, '#e1ebe4');
    if (gx === 67 || gx === 82) box(gx + 1, 37, 2, 2, '#cdeef2');
  }
  box(62, 41, 34, 1, '#e9e0cb');

  // ---- tall terracotta tile pylons; each carries one column of five slit
  // windows on the side that faces the entrance (photo: no outer slits)
  function pylon(x0, slitX) {
    box(x0, 19, 26, 47, '#de773a');
    box(x0, 19, 2, 47, '#f29855');
    box(x0, 19, 1, 47, '#fbb771');
    box(x0 + 23, 19, 3, 47, '#b6582b');
    box(x0 + 25, 19, 1, 47, '#8f4422');
    for (let ty = 22; ty < 62; ty += 3) {
      box(x0 + 2, ty, 21, 1, (ty % 6 === 0) ? '#e58145' : '#d66f38');
    }
    for (let tx = x0 + 5; tx < x0 + 24; tx += 6) box(tx, 22, 1, 40, '#e27e44');
    box(x0 - 1, 18, 28, 3, '#f6aa64');
    box(x0 - 1, 18, 28, 1, '#ffd08d');
    box(x0 - 1, 21, 28, 1, '#a94e27');
    box(x0, 62, 26, 4, '#a9542c');
    box(x0, 62, 26, 1, '#c96a39');
    box(slitX - 1, 23, 4, 31, '#a94e27');
    for (let sy = 24; sy <= 48; sy += 6) {
      box(slitX, sy, 2, 4, '#2f3b4a');
      box(slitX, sy, 1, 4, '#5f89a3');
      box(slitX + 1, sy + 2, 1, 2, '#8fb9c9');
      box(slitX - 1, sy + 5, 4, 1, '#f0a15c');
    }
  }
  pylon(36, 52);
  pylon(96, 104);

  // ---- stepped grey granite gateway (four receding rings)
  box(56, 41, 46, 25, '#d5cfc1');
  box(56, 41, 46, 2, '#f2eee2');
  box(56, 41, 2, 25, '#e4dfd1');
  box(100, 41, 2, 25, '#a8a293');
  box(59, 44, 40, 22, '#c0b9aa');
  box(59, 44, 40, 2, '#8b8576');
  box(59, 44, 2, 22, '#b0aa9c');
  box(97, 44, 2, 22, '#e0dbce');
  box(62, 46, 34, 20, '#aea89a');
  box(62, 46, 34, 2, '#736d5f');
  box(62, 46, 2, 20, '#9b9586');
  box(94, 46, 2, 20, '#cfc9bb');
  box(64, 48, 30, 18, '#9a9485');
  box(64, 48, 30, 2, '#645f52');
  box(64, 48, 2, 18, '#8a8474');
  box(92, 48, 2, 18, '#bdb7a9');

  // ---- lobby: dark soffit, downlights, dark-framed glass wall, doors, plants
  box(66, 50, 26, 3, '#4a4741');
  box(66, 50, 26, 1, '#2f2d2a');
  for (const lx of [69, 76, 83, 89]) {
    box(lx, 51, 2, 1, '#ffe6a0');
    box(lx, 52, 2, 1, '#f2bd5f');
  }
  box(66, 53, 26, 13, '#316576');
  box(66, 53, 26, 1, '#8ec0c8');
  for (let px = 67; px <= 91; px += 4) {
    box(px, 54, 1, 11, '#234450');
    if (px < 91) {
      box(px + 1, 54, 3, 11, (px % 8 === 3) ? '#3f7f8d' : '#4b8e9a');
      box(px + 1, 58, 3, 1, '#2c5867');
      if (px === 71 || px === 83) box(px + 1, 60, 3, 2, '#cfe6e8');
      if (px === 67 || px === 87) box(px + 1, 55, 2, px === 67 ? 2 : 1, '#9fd0d6');
    }
  }
  box(66, 54, 1, 11, '#2c4f5c');
  // dark-framed door bay under a light transom (photo: no gilded frames)
  box(74, 57, 10, 9, '#1f3d48');
  box(75, 58, 4, 8, '#3d6b78');
  box(79, 58, 4, 8, '#3d6b78');
  box(78, 58, 1, 8, '#17303a');
  box(75, 58, 8, 1, '#9fd0d2');
  box(76, 61, 1, 3, '#cfe6e8');
  box(80, 61, 1, 3, '#cfe6e8');
  box(74, 66, 10, 1, '#9a9484');
  for (const px of [69, 88]) {
    disk(px, 61, 2, '#3f7a56');
    disk(px - 1, 60, 1, '#7cb87b');
    box(px - 2, 63, 4, 3, '#a45a3d');
    box(px - 2, 63, 4, 1, '#cf7a52');
    box(px - 2, 65, 4, 1, '#7f422d');
  }

  // ---- landing and the split grand staircase
  box(58, 65, 42, 3, '#efe6d2');
  box(58, 65, 42, 1, '#fbf4e3');
  box(58, 67, 42, 1, '#c5bba5');
  for (let yy = 68; yy <= 79; yy += 1) {
    const t = (yy - 67) / 12;
    const lOut = Math.round(59 - 24 * t);
    const lIn = Math.round(72 - 4 * t);
    const rIn = Math.round(84 + 3 * t);
    const rOut = Math.round(99 + 24 * t);
    const tread = yy % 2 === 0;
    box(lOut + 4, yy, lIn - lOut - 5, 1, tread ? '#e2d9c6' : '#c9bea8');
    if (tread && lIn - lOut > 9) box(lOut + 5, yy, lIn - lOut - 7, 1, '#f4edda');
    box(rIn + 3, yy, rOut - rIn - 4, 1, tread ? '#e2d9c6' : '#c9bea8');
    if (tread && rOut - rIn > 9) box(rIn + 4, yy, rOut - rIn - 6, 1, '#f4edda');
    box(lIn - 2, yy, 1, 1, '#a79b84');
    box(rOut - 1, yy, 1, 1, '#8f8470');
    const cx0 = lIn + 3;
    const cx1 = rIn;
    if (yy === 68) box(cx0, yy, cx1 - cx0, 1, '#2f3b45');
    else if (yy === 69) box(cx0, yy, cx1 - cx0, 1, '#6fb0bd');
    else {
      box(cx0, yy, cx1 - cx0, 1, yy % 3 === 0 ? '#8b8b86' : '#767671');
      box(cx0, yy, 1, 1, '#bdb49f');
      box(cx1 - 1, yy, 1, 1, '#5d5e5b');
    }
  }
  for (let yy = 71; yy <= 79; yy += 1) {
    const t = (yy - 67) / 12;
    const mid = Math.round((Math.round(72 - 4 * t) + 3 + Math.round(84 + 3 * t)) / 2);
    box(mid, yy, 1, 1, yy % 2 ? '#e6dfcf' : '#b7ad9a');
  }
  function rail(xTop, xBot, thick, postH) {
    for (let yy = 67; yy <= 79; yy += 1) {
      const t = (yy - 67) / 12;
      const x = Math.round(xTop + (xBot - xTop) * t);
      box(x, yy, thick, 1, '#ddd4c0');
      box(x, yy, 1, 1, '#fbf5e6');
      box(x + thick - 1, yy, 1, 1, '#9d927c');
      if (yy % 3 === 1) box(x + 1, yy, 1, 1, '#bfe2e9');
      if (yy === 67) box(x, yy, thick, 1, '#f7f1df');
    }
    box(xBot - 1, 80 - postH, thick + 2, postH, '#e3dac6');
    box(xBot - 1, 80 - postH, thick + 2, 1, '#fcf6e7');
    box(xBot + thick, 81 - postH, 1, postH - 1, '#9d927c');
  }
  rail(58, 34, 4, 3);
  rail(72, 68, 3, 2);
  rail(84, 87, 3, 2);
  rail(97, 121, 4, 3);

  // ---- low shrubs at the foot of the wings
  for (const [sx, sy, sr] of [[16, 63, 3], [22, 63, 4], [29, 63, 3], [34, 64, 2], [124, 64, 2], [129, 63, 3], [136, 63, 4], [142, 64, 3]]) {
    disk(sx, sy, sr, '#3f7a56');
    disk(sx - 1, sy - 1, sr - 1, '#5fa267');
    disk(sx - 1, sy - 2, 1, '#9ccf8a');
    if (sx % 3 === 1) box(sx + 1, sy - 2, 1, 1, '#ffd6df');
  }

  // ---- tiny people on the stairs and forecourt
  function person(px, py, shirt, hair) {
    box(px - 2, py, 4, 1, '#c6baa2');
    box(px - 1, py - 6, 2, 2, '#f0c9a0');
    box(px - 1, py - 7, 2, 1, hair || '#3a2b25');
    box(px, py - 5, 1, 1, '#f0c9a0');
    box(px - 1, py - 5, 2, 3, shirt);
    box(px - 2, py - 5, 1, 2, '#d9a441');
    box(px - 1, py - 2, 1, 2, '#2f3542');
    box(px + 1, py - 2, 1, 2, '#2f3542');
  }
  person(55, 74, '#3d7ec4');
  person(96, 71, '#d9584a', '#2f2521');
  person(132, 78, '#f0c24a', '#4a3326');

  // ---- foreground trees: golden ginkgo left, pink cherry right
  disk(9, 79, 5, '#d8cbb2');
  box(5, 55, 4, 27, '#6b4a36');
  box(5, 55, 1, 27, '#8d6749');
  box(8, 55, 1, 27, '#4a3127');
  box(2, 60, 4, 2, '#5a3d2e');
  box(9, 57, 3, 2, '#5a3d2e');
  canopy(4, 46, 11, GINKGO);
  for (let i = 0; i < 10; i += 1) {
    const fx = 4 + random(22);
    const fy = 78 + random(4);
    box(fx, fy, 1 + random(2), 1, i % 2 ? '#f2d37f' : '#ffe9ab');
  }
  cherryTree(152, 82, 14, 8, PINK);
  for (let i = 0; i < 12; i += 1) {
    box(136 + random(20), 76 + random(6), 1 + random(2), 1, i % 2 ? '#ffd6df' : '#f6b3c4');
  }
  for (let i = 0; i < 8; i += 1) {
    box(48 + random(64), 79 + random(3), 1, 1, '#e9c673');
  }
}

// ------------------------------------------------------------------ West
// 西区图书馆: slender brick tower whose raised upper volume carries two white
// crown frames (gable outline closed by a base bar, semicircular arc hanging
// below), a white band of five arched windows, punched window columns, brick
// low block with a fan-light entrance, receding end wings, golden-hour lawn.
export function westLibrary({ box, disk, canopy, sky, random, LEAF, GINKGO }) {
  // Brown-red brick of the shaft and the podium block (photo: brick, not orange).
  const BRICK = '#b05e3e';
  const BRICK_LIGHT = '#cf7a55';
  const BRICK_HIGHLIGHT = '#e39670';
  const BRICK_DARK = '#8f4530';
  const BRICK_DEEP = '#70342a';
  const BRICK_LINE = '#a25238';
  sky('#7ab5e0', '#ffe4bc', 131, 19, 8, '#ffd48f');
  for (const [cx, cy, w] of [[8, 16, 26], [16, 19, 20], [44, 10, 18], [70, 22, 14]]) {
    box(cx, cy, w, 2, '#ffe9e2');
    box(cx + 4, cy - 2, w - 8, 2, '#fff4ec');
    box(cx + 2, cy + 2, w - 4, 1, '#f7cfc0');
  }

  // Distant autumn treeline at the horizon.
  const SAGE = ['#436b50', '#5f8860', '#86a878', '#bdd29a', '#355846'];
  const AMBER = ['#86633a', '#ab7d45', '#d0a158', '#ebc885', '#694c2e'];
  for (const [tx, ty, tr, pal] of [[4, 54, 9, SAGE], [17, 57, 8, AMBER], [28, 58, 6, SAGE], [151, 55, 9, SAGE], [140, 59, 7, AMBER], [133, 60, 5, SAGE]]) {
    canopy(tx, ty, tr, pal);
  }
  box(0, 58, W, 10, '#a7a273');

  // ---- receding right end wing (drawn first, behind the tower)
  box(117, 50, 18, 16, BRICK_DARK);
  box(116, 49, 20, 2, '#f2e9d3');
  box(116, 49, 20, 1, '#fffaf0');
  box(116, 51, 20, 1, BRICK_DEEP);
  for (let f = 0; f < 3; f += 1) {
    const wy = 54 + f * 4;
    for (let wx = 119; wx <= 132; wx += 5) {
      const lit = random(4) !== 0;
      box(wx, wy, 3, 2, lit ? '#f8dda4' : '#6c8d9c');
      box(wx, wy, 3, 1, lit ? '#ffeec2' : '#8fb0bd');
      box(wx + 1, wy, 1, 2, '#e9dcc0');
    }
  }
  box(117, 64, 18, 2, BRICK_DEEP);
  box(117, 64, 18, 1, BRICK_DARK);
  box(135, 50, 1, 16, BRICK_DEEP);
  // rooftop mast and dish
  box(126, 46, 1, 3, '#8f8674');
  box(128, 47, 1, 2, '#8f8674');
  box(126, 46, 3, 1, '#c9c2b0');
  disk(130, 47, 2, '#e8e2d2');
  disk(130, 46, 1, '#fbf7ec');
  box(128, 49, 5, 1, '#c9c2b0');

  // ---- tower shaft: slender brick shaft, five punched columns + ribbon bay
  box(88, 16, 28, 50, BRICK);
  box(88, 16, 1, 50, BRICK_HIGHLIGHT);
  box(89, 16, 1, 50, BRICK_LIGHT);
  box(113, 16, 2, 50, BRICK_DARK);
  box(115, 16, 1, 50, BRICK_DEEP);
  for (let fy = 19; fy < 62; fy += 4) box(90, fy, 23, 1, BRICK_LINE);
  for (let r = 0; r < 8; r += 1) {
    const wy = 33 + r * 4;
    for (let c = 0; c < 5; c += 1) {
      const wx = 90 + c * 4;
      const unlit = random(4) === 0;
      box(wx, wy, 3, 2, unlit ? '#6c8d9c' : '#f4c97e');
      box(wx, wy, 3, 1, unlit ? '#8fb0bd' : '#ffe3a3');
      box(wx + 1, wy, 1, 2, '#f2e9d3');
    }
    const lit = random(4) !== 0;
    box(110, wy, 4, 2, lit ? '#f4c97e' : '#6c8d9c');
    box(110, wy, 4, 1, lit ? '#ffe3a3' : '#8fb0bd');
    box(112, wy, 1, 2, '#f2e9d3');
  }
  // plinth and lit side door
  box(88, 62, 28, 4, BRICK_DARK);
  box(88, 62, 28, 1, BRICK_LIGHT);
  box(99, 63, 6, 3, '#ffd88f');
  box(99, 63, 6, 1, '#fff0c2');
  box(101, 63, 1, 3, BRICK_DEEP);
  box(103, 63, 1, 3, BRICK_DEEP);

  // ---- white band of five arched windows (the library's signature top floor)
  box(90, 22, 19, 8, '#f7f1e2');
  box(90, 22, 19, 1, '#fffdf6');
  box(90, 29, 19, 1, '#c9bda6');
  for (let i = 0; i < 5; i += 1) {
    const ax = 90 + i * 4;
    box(ax + 1, 24, 1, 1, '#5b7c88');
    box(ax, 25, 3, 4, '#5b7c88');
    box(ax, 25, 1, 3, '#a8c4cc');
  }

  // ---- raised upper volume carrying the two white crown frames
  box(91, 7, 20, 10, BRICK);
  box(91, 7, 2, 10, BRICK_LIGHT);
  box(109, 7, 2, 10, BRICK_DARK);
  // each frame: two posts, gable outline, base bar and a hanging half ring;
  // a one-pixel shadow keeps the white outline legible against clouds
  const FRAME = [
    [1, 0, 1, 2], [6, 0, 1, 2],
    [1, 2, 2, 1], [5, 2, 2, 1],
    [0, 3, 2, 1], [6, 3, 2, 1],
    [0, 4, 1, 2], [7, 4, 1, 2],
    [0, 6, 8, 1],
    [0, 7, 2, 1], [6, 7, 2, 1],
    [1, 8, 2, 1], [5, 8, 2, 1],
    [2, 9, 4, 1],
  ];
  function crownFrame(x0) {
    for (const [dx, dy, w, h] of FRAME) box(x0 + dx + 1, dy, w, h, '#6f8494');
    for (const [dx, dy, w, h] of FRAME) box(x0 + dx, dy, w, h, '#fffdf6');
  }
  crownFrame(92);
  crownFrame(102);
  box(100, 0, 1, 7, '#7f7a6c');

  // ---- low main block: brick, four rows of punched windows, white coping
  box(38, 41, 50, 25, BRICK);
  box(38, 41, 2, 25, BRICK_LIGHT);
  box(86, 41, 2, 25, BRICK_DARK);
  box(38, 63, 50, 3, BRICK_DARK);
  box(38, 63, 50, 1, BRICK);
  box(38, 65, 50, 1, BRICK_DEEP);
  // receding left end wing
  box(32, 44, 6, 22, BRICK_DARK);
  box(32, 44, 6, 1, BRICK);
  box(32, 44, 1, 22, BRICK_DEEP);
  box(38, 44, 1, 22, BRICK_DEEP);
  for (let f = 0; f < 4; f += 1) {
    const wy = 47 + f * 5;
    box(34, wy, 2, 2, (f === 0) ? '#ffd792' : '#5c8494');
    box(34, wy, 2, 1, (f === 0) ? '#ffeec2' : '#7ba3b0');
  }
  // roof coping
  box(37, 38, 51, 3, '#f2e9d3');
  box(37, 38, 51, 1, '#fffaf0');
  box(37, 41, 51, 1, BRICK_DEEP);
  // floors: punched windows with a white mullion and sill
  for (let f = 0; f < 4; f += 1) {
    const wy = 44 + f * 5;
    for (let wx = 41; wx <= 83; wx += 5) {
      if (wy >= 52 && wx >= 60) continue;
      const lit = random(3) !== 0;
      box(wx, wy, 3, 2, lit ? '#ffd693' : '#6c9aab');
      box(wx, wy, 3, 1, lit ? '#ffe9b5' : '#8fb6c2');
      box(wx + 1, wy, 1, 2, '#f2e9d3');
      box(wx, wy + 2, 3, 1, '#e4d6b8');
    }
  }

  // entrance: white portal with a semicircular fan light over lit doors
  box(62, 52, 22, 14, '#f7f1e2');
  box(62, 52, 22, 1, '#fffdf6');
  box(62, 52, 1, 14, '#fffdf6');
  box(83, 52, 1, 14, '#d8cdb8');
  for (let i = 0; i < 4; i += 1) {
    const half = 5 - i;
    box(73 - half, 57 - i, half * 2, 1, i === 0 ? '#4f7f92' : '#5f8c9a');
  }
  box(73, 54, 1, 4, '#f7f1e2');
  box(66, 58, 14, 8, '#2f5563');
  box(66, 58, 14, 1, '#457b8a');
  box(68, 60, 5, 6, '#ffd88f');
  box(73, 60, 5, 6, '#ffd88f');
  box(68, 60, 5, 1, '#fff0c2');
  box(73, 60, 5, 1, '#fff0c2');
  box(72, 60, 1, 6, '#2b4f5c');
  box(67, 60, 1, 6, '#e9d6a3');
  box(78, 60, 1, 6, '#e9d6a3');
  box(69, 62, 1, 2, '#b9762e');
  box(76, 62, 1, 2, '#b9762e');
  box(61, 66, 24, 2, '#efe4cb');
  box(61, 66, 24, 1, '#fbf3e1');
  box(61, 68, 24, 1, '#c8b997');

  // ---- lawn, mowing stripes and curved path
  box(0, 66, W, 16, '#9fc67c');
  for (let sx = 0; sx < W; sx += 12) box(sx, 66, 6, 16, '#95bf74');
  box(0, 66, W, 2, '#86b36b');
  box(0, 66, W, 1, '#7aa862');
  // landing pad in front of the portico
  box(58, 68, 30, 2, '#ecdfc3');
  box(58, 68, 30, 1, '#f7eedb');
  box(58, 70, 30, 1, '#c9b895');
  // curving path toward lower-left
  for (let yy = 70; yy <= 81; yy += 1) {
    const t = (yy - 69) / 13;
    const cx = Math.round(73 - 38 * t + 3 * Math.sin(t * Math.PI));
    const half = Math.round(5.5 + 3.5 * t);
    box(cx - half, yy, half * 2 + 1, 1, yy % 4 === 0 ? '#e2d3b5' : '#ecdfc3');
    box(cx - half, yy, 1, 1, '#c9b895');
    box(cx + half, yy, 1, 1, '#cdbc99');
    box(cx - half + 2, yy, half * 2 - 3, 1, yy % 3 === 0 ? '#f5ecd7' : '#eee2c9');
    if (yy % 5 === 0) box(cx - half + 3, yy, 1, 1, '#c9b895');
  }

  // grass texture, flowers and fallen leaves
  for (let i = 0; i < 46; i += 1) {
    const gx = random(W);
    const gy = 67 + random(15);
    const onPath = gx > 28 && gx < 88 && gy > 69;
    if (onPath && i % 2) continue;
    box(gx, gy, 1 + random(2), 1, i % 3 ? '#7fae66' : '#b7d992');
  }
  for (let i = 0; i < 16; i += 1) {
    const fx = random(W);
    const fy = 68 + random(13);
    if (fx > 26 && fx < 92 && fy > 69) continue;
    box(fx, fy, 1, 1, ['#fff4d6', '#ffd6df', '#ffe08a'][i % 3]);
    box(fx, fy + 1, 1, 1, '#5f9460');
  }
  for (let i = 0; i < 16; i += 1) {
    box(4 + random(150), 70 + random(11), 1 + random(2), 1, i % 2 ? '#f2d37f' : '#e8b95e');
  }

  // low shrubs along the block base (avoiding the entrance and path)
  for (const [sx, sy, sr] of [[41, 64, 3], [46, 64, 3], [51, 64, 4], [57, 64, 3], [84, 64, 3], [86, 66, 2], [124, 65, 2], [130, 64, 3], [136, 64, 3]]) {
    disk(sx, sy, sr, '#3f7a56');
    disk(sx - 1, sy - 1, sr - 1, '#5fa267');
    disk(sx - 1, sy - 2, 1, '#9ccf8a');
    if (sx % 2 === 1) box(sx, sy - 2, 1, 1, '#ffd6df');
  }

  // ---- foreground trees: golden ginkgo left, deep green right
  disk(11, 79, 6, '#86b16a');
  box(9, 58, 4, 24, '#5f4333');
  box(9, 58, 1, 24, '#87634b');
  box(12, 58, 1, 24, '#422c23');
  box(5, 64, 5, 2, '#5a3f30');
  box(13, 61, 4, 2, '#5a3f30');
  canopy(12, 49, 12, GINKGO);

  disk(148, 79, 5, '#86b16a');
  box(145, 62, 4, 20, '#513c30');
  box(145, 62, 1, 20, '#735848');
  box(148, 62, 1, 20, '#3a2a24');
  box(140, 66, 5, 2, '#513c30');
  box(149, 64, 4, 2, '#513c30');
  canopy(146, 54, 10, LEAF);

  // warm path lamp and two walking students
  box(42, 63, 2, 14, '#51483f');
  box(42, 63, 1, 14, '#6f6457');
  box(39, 62, 5, 1, '#51483f');
  box(38, 62, 3, 3, '#ffe6a8');
  box(39, 63, 1, 1, '#fff6d8');
  disk(39, 65, 2, '#ffe6a8');
  disk(39, 65, 1, '#fff6d8');
  box(42, 77, 3, 1, '#8a7f6a');

  function walker(px, py, shirt, hair) {
    box(px - 2, py, 4, 1, '#c3b79f');
    box(px - 1, py - 6, 2, 2, '#f0c9a0');
    box(px - 1, py - 7, 2, 1, hair || '#3a2b25');
    box(px, py - 5, 1, 1, '#f0c9a0');
    box(px - 1, py - 5, 2, 3, shirt);
    box(px - 2, py - 5, 1, 2, '#d9a441');
    box(px - 1, py - 2, 1, 2, '#2f3542');
    box(px + 1, py - 2, 1, 2, '#2f3542');
  }
  walker(54, 76, '#3d7ec4');
  walker(46, 78, '#d9584a', '#2f2521');
}

// ------------------------------------------------------------------ Gaoxin
// 高新区图书馆: white grid-panel monolith with thin strip windows over a
// two-tier red slat podium, white ribbon-window wing, lakefront lawn with
// saplings, deck, reeds and reflections. No sign plate on the podium.
export function gaoxinLibrary({ box, disk, canopy, sky, random, LEAF }) {
  sky('#57b3e6', '#d6f0f3', 24, 14, 7, '#fff2bc');
  for (const [cx, cy, w] of [[10, 10, 24], [128, 12, 24], [92, 5, 14]]) {
    box(cx, cy, w, 2, '#fffdf6');
    box(cx + 4, cy - 2, w - 8, 2, '#fffdf6');
    box(cx + 2, cy + 2, w - 4, 1, '#e6f2f2');
  }
  for (let i = 0; i < 5; i += 1) {
    const bx = 10 + random(140);
    const by = 22 + random(20);
    box(bx, by, 2, 1, '#3d5f6b');
    box(bx + 2, by + 1, 1, 1, '#3d5f6b');
    box(bx + 3, by, 2, 1, '#3d5f6b');
  }

  // ---- far-left low wing (red slats under a white roof)
  box(0, 58, 36, 7, '#b84a32');
  for (let sx = 0; sx < 36; sx += 2) {
    box(sx, 58, 1, 7, '#dd714f');
    box(sx + 1, 58, 1, 7, '#8f3526');
    if (sx % 6 === 0) box(sx, 59, 1, 5, '#f0956e');
  }
  box(0, 57, 38, 2, '#f2f3f0');
  box(0, 57, 38, 1, '#ffffff');
  box(0, 59, 38, 1, '#b9c2c2');
  // low dark curved roof over the pavilion
  box(3, 55, 30, 2, '#46525c');
  box(7, 54, 22, 1, '#46525c');
  box(11, 53, 14, 1, '#5b6770');
  box(6, 60, 20, 3, '#35596a');
  for (let wx = 6; wx < 26; wx += 3) {
    box(wx, 60, 2, 3, (wx + 2) % 2 ? '#4d7c8d' : '#6fa3b2');
    box(wx + 2, 60, 1, 3, '#d9e1dd');
  }
  box(30, 60, 4, 3, '#f4d391');

  // ---- main tower (white grid panels, thin dark strip windows)
  box(51, 6, 56, 2, '#f7f9f7');
  box(51, 6, 56, 1, '#ffffff');
  box(51, 8, 56, 1, '#b9c4c4');
  box(52, 8, 54, 57, '#edf0ee');
  box(52, 8, 2, 57, '#fbfcfa');
  box(100, 8, 6, 57, '#d5dcdc');
  box(105, 8, 1, 57, '#b6c1c2');
  // wide panel joints (photo: 12 columns of flat panels, no extra texture)
  for (let gx = 58; gx < 100; gx += 6) box(gx, 9, 1, 56, '#dbe1df');
  for (let gy = 11; gy < 65; gy += 3) box(52, gy, 53, 1, '#dfe5e3');
  // six thin strip windows: two close together, then four evenly spaced
  function strip(y, x0, x1) {
    box(x0, y, x1 - x0, 1, '#4c5f68');
    for (let wx = x0 + 5; wx < x1 - 1; wx += 9) box(wx, y, 1, 1, '#8fa0a6');
  }
  strip(15, 61, 95);
  strip(20, 61, 100);
  strip(27, 62, 97);
  strip(35, 62, 97);
  strip(43, 62, 95);
  strip(51, 62, 97);
  // glazed ground floor of the tower, seen above the lower red block
  box(52, 54, 38, 3, '#4d7183');
  box(52, 54, 38, 1, '#8fb3c1');
  for (let cx = 56; cx < 90; cx += 8) box(cx, 54, 1, 3, '#f4f6f3');

  // ---- red perforated-aluminium slat podium: a low block and a taller one
  function slats(x0, x1, y0, y1) {
    box(x0, y0, x1 - x0, y1 - y0, '#b84a32');
    box(x0, y0, x1 - x0, 1, '#ffd2b0');
    box(x0, y0 + 1, x1 - x0, 1, '#e88a62');
    for (let fx = x0; fx < x1; fx += 2) {
      box(fx, y0 + 2, 1, y1 - y0 - 3, (fx % 6 === 0) ? '#f0956e' : '#dd714f');
      box(fx + 1, y0 + 2, 1, y1 - y0 - 3, '#8f3526');
    }
    box(x0, y1 - 1, x1 - x0, 1, '#7c2e22');
  }
  slats(50, 90, 57, 65);
  slats(90, 112, 51, 65);
  // entrance in the lower red block
  box(66, 59, 11, 1, '#f7f4ec');
  box(66, 60, 11, 5, '#2f4f5c');
  box(67, 60, 4, 4, '#4d8c98');
  box(72, 60, 4, 4, '#4d8c98');
  box(67, 60, 4, 1, '#8fc2c8');
  box(72, 60, 4, 1, '#8fc2c8');
  box(71, 60, 1, 4, '#e9e6dc');
  box(66, 60, 1, 4, '#d9dedb');
  box(76, 60, 1, 4, '#b4bcba');
  box(69, 61, 1, 2, '#ffd88f');
  box(74, 61, 1, 2, '#ffd88f');

  // ---- right white podium wing with ribbon glazing
  box(112, 54, 44, 11, '#e9ecea');
  box(111, 53, 46, 2, '#f9fbf9');
  box(111, 53, 46, 1, '#ffffff');
  box(111, 55, 46, 1, '#b9c3c2');
  for (let gx = 116; gx < 154; gx += 6) box(gx, 56, 1, 8, '#d2d9d7');
  box(112, 59, 44, 1, '#cfd7d5');
  box(113, 60, 42, 3, '#4d7183');
  for (let wx = 113; wx < 155; wx += 4) {
    box(wx, 60, 3, 3, random(3) ? '#55798b' : '#8fb3c1');
    box(wx, 60, 3, 1, '#86aab8');
    box(wx + 3, 60, 1, 3, '#e4e9e6');
  }
  box(112, 63, 44, 2, '#c9553a');
  box(112, 63, 44, 1, '#e27a55');
  box(153, 54, 3, 11, '#c3cccb');
  // small side doorway in the right wing
  box(134, 59, 8, 6, '#2f5563');
  box(135, 60, 3, 5, '#7fb0b8');
  box(139, 60, 3, 5, '#7fb0b8');
  box(138, 60, 1, 5, '#e4e9e6');
  box(134, 59, 8, 1, '#f4f6f3');

  // ---- water body (lake fills the foreground and the left inlet)
  box(0, 65, W, 17, '#8cc8d3');
  box(0, 67, W, 2, '#7fbdcb');
  box(0, 71, W, 2, '#73b3c3');
  box(0, 75, W, 2, '#65a5ba');
  box(0, 79, W, 3, '#5795ae');

  // ---- reflections: tower, red podium, right wing, left inlet
  for (let yy = 71; yy <= 80; yy += 1) {
    const dx = (yy % 3) - 1;
    for (let rx = 54; rx < 104; rx += 4) {
      if ((rx + yy) % 5 === 0) continue;
      const w = 2 + ((rx * 3 + yy) % 2);
      box(rx + dx, yy, w, 1, yy < 74 ? '#d7ecec' : yy < 78 ? '#c2e0e2' : '#aad2d9');
    }
  }
  for (let yy = 71; yy <= 73; yy += 1) {
    for (let rx = 52; rx < 110; rx += 5) {
      const w = 2 + ((rx + yy) % 2);
      box(rx + (yy % 2), yy, w, 1, yy === 71 ? '#e9a184' : yy === 72 ? '#d88166' : '#c96f58');
    }
  }
  for (let rx = 114; rx < 156; rx += 5) {
    box(rx + (rx % 3), 71, 3, 1, '#d3e7e7');
    box(rx + ((rx + 1) % 3), 72, 2, 1, '#bcdcdf');
    if (rx % 2) box(rx, 73, 3, 1, '#a8d2d8');
  }
  box(1, 67, 4, 1, '#e09174');
  box(2, 68, 3, 1, '#eab08e');
  box(2, 70, 3, 1, '#c9785f');

  // ---- lakeside lawn bank with a curved left edge
  for (let yy = 65; yy <= 69; yy += 1) {
    const xStart = Math.round(9 - (69 - yy) * 1.0);
    box(xStart, yy, W - xStart, 1, yy === 65 ? '#b2da88' : yy === 66 ? '#9dcd78' : yy === 67 ? '#93c571' : yy === 68 ? '#89bc6a' : '#7eb262');
    box(xStart, yy, 1, 1, yy === 65 ? '#d6eeb2' : '#a7d47c');
    box(xStart - 1, yy, 1, 1, '#5d9cb0');
  }
  for (let fx = 13; fx < W; fx += 7) {
    const w = 3 + ((fx * 3) % 5);
    box(fx, 70, w, 1, '#78ab5f');
    box(fx + 1, 71, Math.max(1, w - 2), 1, '#3f7f98');
  }
  for (let i = 0; i < 40; i += 1) {
    const gx = 9 + random(148);
    const gy = 66 + random(4);
    box(gx, gy, 1 + random(2), 1, i % 3 ? '#6fa85f' : '#c0e094');
  }
  for (let i = 0; i < 10; i += 1) {
    const fx = 14 + random(140);
    const fy = 66 + random(3);
    box(fx, fy, 1, 1, i % 2 ? '#fff4d6' : '#ffd6df');
  }

  // front steps of the podium
  box(63, 65, 16, 2, '#ece6d7');
  box(63, 65, 16, 1, '#fbf8ee');
  box(63, 67, 16, 1, '#c2bcab');

  // ---- timber deck over the water
  box(102, 65, 20, 4, '#b98155');
  box(102, 65, 20, 1, '#d9a271');
  box(102, 67, 20, 1, '#9c6b46');
  for (let dx = 104; dx < 122; dx += 4) box(dx, 66, 1, 3, '#8f5f3f');
  box(102, 69, 20, 2, '#a06f48');
  box(102, 69, 20, 1, '#c08a5c');
  box(102, 70, 20, 1, '#7d5435');
  for (const px of [104, 112, 119]) {
    box(px, 71, 2, 4, '#7a5236');
    box(px, 71, 1, 4, '#936547');
    box(px, 75, 4, 1, '#3f7f98');
  }
  box(106, 64, 8, 1, '#f1e9d6');

  // ---- ripples and sparkles over the open water
  for (let i = 0; i < 64; i += 1) {
    const rx = random(W - 8);
    const ry = 71 + random(11);
    if (rx > 100 && rx < 124 && ry < 73) continue;
    const w = 2 + random(6);
    box(rx, ry, w, 1, i % 3 === 0 ? '#d8f1f3' : i % 3 === 1 ? '#4a8aa2' : '#aad9e0');
  }
  for (let i = 0; i < 14; i += 1) {
    const rx = random(W - 4);
    const ry = 72 + random(9);
    box(rx, ry, 1, 1, '#eefafb');
    box(rx + 1, ry, 2, 1, '#e2f5f6');
  }

  // ---- young staked saplings along the bank
  function sapling(px, baseY, h, r) {
    box(px, baseY - h, 1, h, '#7d5c45');
    box(px - 2, baseY - 4, 1, 4, '#8195a0');
    box(px - 1, baseY - 2, 1, 1, '#6f8490');
    box(px + 2, baseY - 4, 1, 4, '#8195a0');
    box(px + 1, baseY - 2, 1, 1, '#6f8490');
    box(px - 2, baseY - 4, 5, 1, '#9aacb5');
    box(px - 1, baseY - 5, 3, 1, '#c7d2d6');
    canopy(px, baseY - h - 1, r, LEAF);
  }
  sapling(34, 69, 10, 5);
  sapling(45, 69, 9, 5);
  sapling(127, 69, 8, 4);
  sapling(137, 69, 10, 5);
  sapling(147, 69, 9, 4);

  // ---- two white ducks and lily pads on the lake
  function duck(px, py) {
    box(px, py, 4, 1, '#fffdf4');
    box(px + 1, py - 1, 3, 2, '#fffdf4');
    box(px + 3, py - 2, 2, 2, '#fffdf4');
    box(px + 4, py - 2, 1, 1, '#3a3a38');
    box(px + 5, py - 1, 1, 1, '#f2a24a');
    box(px + 1, py + 1, 4, 1, '#bfe3e8');
    box(px - 1, py + 2, 5, 1, '#a9d7de');
  }
  duck(43, 77);
  duck(50, 80);
  for (const [lx, ly, lr] of [[126, 78, 3], [133, 80, 2], [137, 76, 2]]) {
    disk(lx, ly, lr, '#3f7f5e');
    disk(lx - 1, ly - 1, lr - 1, '#5c9a70');
    box(lx - lr, ly, 1, 1, '#2f6148');
    if (lr === 3) {
      box(lx, ly - 2, 2, 2, '#f7b6c8');
      box(lx, ly - 2, 1, 1, '#ffe1ea');
    }
  }

  // ---- foreground reeds (left and right bottom corners)
  function reeds(px, baseY, count) {
    for (let i = 0; i < count; i += 1) {
      const sx = px + i * 2 + random(2);
      const h = 5 + random(7);
      box(sx, baseY - h, 1, h, i % 3 === 0 ? '#3f7a56' : '#5f9f66');
      box(sx + 1, baseY - h + 2 + random(2), 2 + random(2), 1, '#84bb72');
      if (i % 3 === 1) {
        box(sx - 1, baseY - h - 1, 3, 3, '#7a5537');
        box(sx - 1, baseY - h - 1, 1, 2, '#a07650');
      }
    }
  }
  box(0, 81, 24, 1, '#4a8060');
  box(0, 80, 20, 1, '#5f9a72');
  box(138, 81, 20, 1, '#4a8060');
  box(140, 80, 18, 1, '#5f9a72');
  reeds(3, 82, 8);
  reeds(145, 82, 6);
}
