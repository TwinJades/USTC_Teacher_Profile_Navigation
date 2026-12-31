// 158 × 82 pixel-grid scenes for two more USTC landmarks.
// Draws only with the primitives supplied by site/assets/campus.mjs:
// { box, disk, canopy, sky, random, LEAF, GINKGO, PINK }.
//
// Facts and reference photos checked before drawing:
// - 郭沫若广场：东区红专路旁。画面取面向老图书馆的视角：前景是长方形静水池
//   （深红花岗岩池沿、青绿色池壁、五块踏步石），中景是三根旗杆和花坛，背景是
//   1959年建的红砖苏式老图书馆（中部四层一排圆拱券窗），三者共用一条中轴线；
//   两侧是草坪、修剪成球形的灌木和悬铃木。画面不出现郭沫若铜像。
//   https://news.ustc.edu.cn/info/1056/64552.htm
//   https://arch.ustc.edu.cn/2022/1208/c30534a584854/page.htm
//   https://zsb.ustc.edu.cn/2024/0115/c35540a628385/page.htm
// - 也西湖（西区的湖，不是东区的眼镜湖）：位于西区校园中心，上世纪80年代师生共建；
//   湖中水杉林立，湖畔有银杏、垂柳和芦苇；湖心岛上有亭，岛边是黑天鹅的木屋；
//   西区图书馆（褐色塔楼、白色拱券环带、顶部两个白色环饰）临湖而立；
//   2021年12月起湖中放养黑天鹅。
//   https://news.ustc.edu.cn/info/1056/79276.htm
//   https://news.ustc.edu.cn/info/1056/67682.htm
//   https://arch.ustc.edu.cn/2022/0328/c30533a550428/page.htm
//   https://arch.ustc.edu.cn/2022/0328/c30533a550423/page.htm
//   https://zsb.ustc.edu.cn/2024/0115/c35540a628384/page.htm

export function guoPlaza({ box, disk, canopy, sky, random, LEAF, GINKGO, PINK }) {
  const W = 158;
  const H = 82;
  const px = (x, y, c) => box(x, y, 1, 1, c);

  // The pool, the flagpoles and the library's central bay all sit on this line.
  const AXIS = 79;

  // ------------------------------------------------------------ sky & distance
  sky('#79c5e5', '#ffe8c2', 128, 12, 6, '#ffe6a2');

  // Summer-green garden behind the library, with a few ginkgo crowns.
  box(0, 42, W, 16, '#8fbc83');
  for (let i = 0; i < 13; i += 1) {
    const tx = 3 + i * 13 + random(4);
    canopy(tx, 43 + random(3), 7 + random(3), i % 5 === 2 ? GINKGO : LEAF);
  }

  // ------------------------------------------------------------ old library
  // 1959 red-brick Soviet-style block: symmetrical wings, a higher central
  // five-storey bay with a row of round-arched windows, four-column portico.
  // The facade is authored around x = 99 and drawn through an offset so that
  // its central bay lands on the axis.
  const LX = AXIS - 99;
  const fill = box;
  const round = disk;
  function oldLibrary() {
    const box = (x, y, w, h, c) => fill(x + LX, y, w, h, c);
    const px = (x, y, c) => fill(x + LX, y, 1, 1, c);
    const disk = (cx, cy, r, c) => round(cx + LX, cy, r, c);
    const STONE = '#f5ead2';

    function libraryWindow(wx, wy, h, lit) {
      box(wx - 1, wy - 1, 5, 1, STONE);
      box(wx, wy, 3, h, lit ? '#e9b35f' : '#456c79');
      box(wx, wy, 3, 1, lit ? '#ffe3a1' : '#9bcbd1');
      box(wx + 1, wy, 1, h, '#e6d9bf');
      box(wx + 2, wy + 1, 1, Math.max(1, h - 2), lit ? '#ffe9b0' : '#7fb5c0');
      box(wx - 1, wy + h, 5, 1, '#f3e7ce');
    }

    function wing(x, w, lit) {
      const base = lit ? '#c26048' : '#ad4d39';
      const light = lit ? '#d67a5a' : '#c4694e';
      const dark = lit ? '#9c4634' : '#8b3b2f';
      box(x, 29, w, 25, base);
      for (let i = 0; i < w * 3; i += 1) {
        const fx = x + random(w);
        const fy = 32 + random(20);
        px(fx, fy, i % 3 === 0 ? dark : light);
      }
      // Parapet and cornice.
      box(x - 1, 28, w + 2, 1, '#773a31');
      box(x, 29, w, 2, STONE);
      box(x, 31, w, 1, '#c8b493');
      box(x, 32, w, 1, dark);
      // String courses between three window rows.
      for (const sy of [38, 46]) {
        box(x, sy, w, 1, '#ecdcc0');
        box(x, sy + 1, w, 1, dark);
      }
      box(x, 53, w, 1, '#73342b');

      const start = lit ? x + 2 : x + 3;
      const slots = [];
      for (let wx = start; wx + 2 <= x + w - 2; wx += 7) slots.push(wx);
      slots.forEach((wx, i) => {
        libraryWindow(wx, 33, 4, (!lit && i === 1) || (lit && i === 3));
        libraryWindow(wx, 41, 4, lit && i === 1);
        libraryWindow(wx, 49, 3, false);
      });
    }

    wing(46, 36, false);
    wing(116, 34, true);

    // Central bay.
    box(82, 21, 34, 33, '#b4543e');
    box(82, 21, 2, 33, '#93402f');
    box(113, 21, 3, 33, '#cb6b50');
    box(82, 21, 34, 1, '#d47758');
    for (let i = 0; i < 80; i += 1) {
      const fx = 83 + random(32);
      const fy = 24 + random(27);
      px(fx, fy, i % 3 === 0 ? '#96412f' : '#c96a50');
    }

    // Raised attic and roof cap.
    box(90, 15, 18, 5, '#b95c46');
    box(89, 14, 20, 1, '#6d3a32');
    box(90, 15, 18, 1, '#d67c58');
    box(90, 16, 2, 4, '#f0e3c8');
    box(106, 16, 2, 4, '#f0e3c8');
    box(94, 17, 3, 2, '#3f6572');
    box(101, 17, 3, 2, '#3f6572');
    px(95, 17, '#9ecdd1');
    px(102, 17, '#9ecdd1');
    box(88, 20, 22, 2, STONE);
    box(88, 22, 22, 1, '#b7a485');

    // Main cornice with dentils.
    box(81, 20, 36, 2, '#f7ecd2');
    box(81, 22, 36, 1, '#c5af8f');
    for (let dx = 82; dx < 116; dx += 3) px(dx, 22, '#9a4333');

    // Row of round-arched windows across the whole central bay (the library's
    // signature detail): cream stone piers, recessed glass with rounded heads.
    for (let i = 0; i < 8; i += 1) box(83 + i * 4, 23, 4, 9, '#f3e7cf');
    for (let i = 0; i < 8; i += 1) {
      const wx = 84 + i * 4;
      const top = 23;
      // Recessed glass: three pixels wide with a stepped semicircular top.
      box(wx, top + 2, 3, 7, '#3f6876');
      px(wx + 1, top + 1, '#3f6876');
      // Light catching the head and left edge of the glass.
      box(wx, top + 2, 3, 1, '#a3d2d5');
      px(wx + 1, top + 1, '#bfe2e0');
      px(wx, top + 3, '#7fb5be');
      // Stone transom and short lower mullion.
      box(wx, top + 4, 3, 1, '#e9ddc3');
      box(wx + 1, top + 5, 1, 3, '#e9ddc3');
      // Sill and the shadow it throws on the brick.
      box(wx, top + 8, 3, 1, '#fbf3e1');
      box(wx, top + 9, 3, 1, '#9c4534');
    }

    // String course and rectangular windows below the arches.
    box(82, 33, 34, 2, '#f2e6cd');
    box(82, 35, 34, 1, '#9c4634');
    for (let i = 0; i < 6; i += 1) {
      libraryWindow(85 + i * 5, 37, 4, i === 2 || i === 3);
    }
    box(82, 42, 6, 1, '#eedfc4');
    box(82, 43, 6, 1, '#964130');
    box(110, 42, 6, 1, '#f1e2c8');
    box(110, 43, 6, 1, '#a54a37');

    // Slim side windows either side of the portico.
    function slitWindow(sx, sy) {
      box(sx - 1, sy - 1, 4, 1, STONE);
      box(sx, sy, 2, 3, '#3f6572');
      box(sx, sy, 2, 1, '#9bcbd1');
      box(sx - 1, sy + 3, 4, 1, '#eadcc2');
    }
    slitWindow(84, 45);
    slitWindow(84, 49);
    slitWindow(112, 45);
    slitWindow(112, 49);

    // Four-column entrance with warm doorway glow.
    box(88, 41, 23, 3, '#f6ead0');
    box(88, 41, 23, 1, '#fdf5e2');
    box(88, 44, 23, 1, '#b19b7d');
    box(90, 42, 19, 1, '#e6d6b8');
    box(90, 45, 19, 8, '#2c3c40');
    box(97, 46, 5, 7, '#a97543');
    box(98, 47, 3, 6, '#e0ae6b');
    px(99, 50, '#6a4b31');
    box(92, 46, 3, 5, '#3c5c66');
    box(93, 47, 1, 3, '#7fb5bd');
    box(105, 46, 3, 5, '#3c5c66');
    box(106, 47, 1, 3, '#7fb5bd');
    for (const cx of [89, 94, 102, 107]) {
      box(cx, 45, 2, 8, '#f4e9d2');
      box(cx, 45, 1, 8, '#fdf6e5');
      box(cx + 1, 45, 1, 8, '#c8b594');
      box(cx - 1, 44, 4, 1, '#fbf2dd');
      box(cx - 1, 52, 4, 1, '#d3c2a3');
    }
    px(89, 46, '#ffe09a');
    px(110, 46, '#ffe09a');

    // Clipped evergreens flank the central bay.
    function cedar(cx, topY, baseY) {
      box(cx, topY + 4, 1, baseY - topY - 4, '#6d4a38');
      const h = baseY - topY - 4;
      for (let i = 0; i < h; i += 1) {
        const y = topY + 4 + i;
        const t = i / Math.max(1, h - 1);
        const zig = i % 3 === 0 ? 0.7 : 0.92;
        const half = Math.max(1, Math.round((1 + t * 4.4) * zig));
        box(cx - half, y, half * 2 + 1, 1, i % 3 === 0 ? '#3b6d59' : '#2d5849');
        box(cx - half, y, Math.max(1, half), 1, '#21463b');
        if (half > 1) box(cx + half - 1, y, 2, 1, '#63977a');
      }
    }
    cedar(78, 33, 57);
    cedar(121, 33, 57);

    // Steps running down from the portico.
    box(85, 53, 29, 2, '#f5ead3');
    box(85, 53, 29, 1, '#fdf6e6');
    box(85, 55, 29, 1, '#d8c8ab');
    box(83, 56, 33, 1, '#efe2ca');
    box(83, 57, 33, 1, '#c9b89c');

    // Ivy trailing up the shaded left wing.
    for (const [ix, iy, ir] of [[47, 33, 2], [49, 37, 2], [47, 41, 3], [50, 45, 2], [48, 49, 3], [52, 51, 2]]) {
      disk(ix, iy, ir, LEAF[0]);
      disk(ix, iy - 1, Math.max(1, ir - 1), LEAF[1]);
      px(ix + 1, iy - 2, LEAF[3]);
    }
    for (const [ix, iy] of [[46, 35], [50, 39], [46, 45], [51, 47], [48, 52]]) px(ix, iy, LEAF[2]);
  }
  oldLibrary();

  // ------------------------------------------------------------ hedges & garden bed
  for (const [hx0, hx1] of [[0, 58], [101, 157]]) {
    const hw = hx1 - hx0 + 1;
    box(hx0, 54, hw, 5, '#6fa26a');
    box(hx0, 57, hw, 2, '#4f7d58');
  }
  for (let hx = 2; hx < W; hx += 9) {
    if (hx >= 59 && hx <= 100) continue;
    const r = 4 + random(2);
    const bx = hx + random(3);
    const by = 55 + random(2);
    disk(bx, by, r, hx % 18 === 0 ? '#8cba76' : '#6b9d66');
    disk(bx, by - 1, Math.max(2, r - 3), '#a3cb88');
    if (hx % 27 === 0) {
      px(bx + 1, by - 3, PINK[2]);
      px(bx + 3, by - 2, PINK[1]);
    }
    if (hx % 27 === 18) {
      px(bx, by - 2, '#ffe289');
      px(bx + 2, by - 3, PINK[2]);
    }
  }

  // ------------------------------------------------------------ plaza paving
  box(0, 58, W, 24, '#e6d7ba');
  box(0, 58, W, 2, '#f0e4cb');
  const bands = [
    [60, 64, '#e9dabe'],
    [64, 69, '#e2d2b5'],
    [69, 74, '#e8d9bd'],
    [74, 79, '#decdb0'],
    [79, 82, '#e5d6b9'],
  ];
  for (const [y0, y1, c] of bands) box(0, y0, W, y1 - y0, c);
  // Red-brown joint bands between the granite slabs, as on the real plaza.
  for (const gy of [64, 69, 74, 79]) {
    box(0, gy, W, 1, '#b58f7e');
    box(0, gy + 1, W, 1, '#f1e6cf');
  }
  // Dotted perspective joints fan out from the axis.
  for (const xb of [-48, -10, 18, 44, 66, 88, 110, 136, 170]) {
    for (let y = 60; y < H; y += 2) {
      const x = Math.round(AXIS + (xb - AXIS) * ((y - 56) / (82 - 56)));
      if (x >= 0 && x < W) {
        px(x, y, '#c4a898');
        if (y % 4 === 0 && y + 1 < H) px(x, y + 1, '#d0b9a8');
      }
    }
  }

  // ------------------------------------------------------------ lawns beside the pool
  // Clipped lawns with dome shrubs flank the basin, as in the campus photo.
  const poolHalf = (y) => Math.round(15 + ((y - 62) / 18) * 15);
  for (let y = 63; y < H; y += 1) {
    const inner = AXIS - poolHalf(y) - 9;
    const outer = AXIS + poolHalf(y) + 9;
    const lawn = y === 63 ? '#c9bda4' : y % 4 === 0 ? '#7fae6f' : '#86b576';
    box(0, y, inner, 1, lawn);
    box(outer, y, W - outer, 1, lawn);
    if (y > 63) {
      px(inner - 1, y, '#c9bda4');
      px(outer, y, '#c9bda4');
    }
  }
  function domeShrub(cx, cy, r) {
    disk(cx, cy, r, '#3f6b4c');
    disk(cx, cy - 1, Math.max(2, r - 1), '#55855c');
    disk(cx - 1, cy - 2, Math.max(1, r - 3), '#7ba873');
    px(cx + r - 1, cy + r - 1, '#2f5540');
  }
  for (const [sx, sy, sr] of [[12, 68, 3], [30, 74, 4], [8, 79, 5], [146, 68, 3], [128, 74, 4], [150, 79, 5]]) {
    domeShrub(sx, sy, sr);
  }

  // ------------------------------------------------------------ three flagpoles
  // On the axis just beyond the pool: national flag in the middle, the CAS
  // and USTC flags either side, with a flower bed at their foot.
  box(AXIS - 19, 60, 39, 1, '#b9aa8f');
  box(AXIS - 18, 59, 37, 1, '#6f9a5e');
  for (let fx = AXIS - 18; fx < AXIS + 19; fx += 2) px(fx, 58, fx % 4 === 1 ? '#f2c94c' : '#e0503f');
  function flagpole(x, topY, baseY, red) {
    box(x, topY, 1, baseY - topY + 1, '#f5f0e3');
    box(x + 1, topY + 1, 1, baseY - topY, '#c4bba7');
    px(x, topY - 1, '#f2cf78');
    const body = red ? '#d9372e' : '#2f5fa8';
    const light = red ? '#ee5843' : '#4a7cc4';
    const dark = red ? '#b22124' : '#244a86';
    const rows = [[0, 7], [1, 8], [2, 8], [3, 7], [4, 7], [5, 6]];
    rows.forEach(([r, w], i) => {
      box(x + 2, topY + 1 + r, w, 1, i === 0 ? light : body);
      if (i % 2 === 1) px(x + 1 + w, topY + 1 + r, dark);
    });
    if (red) {
      // A bright five-point star and four small ones.
      box(x + 4, topY + 2, 1, 1, '#ffd95a');
      box(x + 3, topY + 3, 3, 1, '#ffd95a');
      box(x + 4, topY + 4, 1, 1, '#ffd95a');
      px(x + 6, topY + 2, '#ffd95a');
      px(x + 7, topY + 4, '#ffd95a');
    } else {
      box(x + 4, topY + 3, 3, 1, '#f5f0e3');
      px(x + 5, topY + 4, '#dfe6ee');
    }
  }
  // Poles stand at the foot of the library steps, so they reach about as high
  // as the arched-window row; the flags hang just below it.
  flagpole(AXIS - 10, 31, 59, false);
  flagpole(AXIS, 28, 59, true);
  flagpole(AXIS + 10, 31, 59, false);

  // ------------------------------------------------------------ reflecting pool
  // Long rectangular basin on the axis: dark red granite rim, turquoise inner
  // walls, still water and five stepping stones.
  for (let y = 62; y <= 80; y += 1) {
    const half = poolHalf(y);
    const rim = y < 64 ? '#b9705f' : y > 77 ? '#8a4a40' : '#a25b4e';
    box(AXIS - half - 2, y, half * 2 + 5, 1, rim);
    px(AXIS - half - 2, y, '#cf9080');
    px(AXIS + half + 2, y, '#743c34');
  }
  for (let y = 64; y <= 77; y += 1) {
    const half = poolHalf(y);
    // Far wall (rows 64-65) and the two side walls.
    box(AXIS - half, y, half * 2 + 1, 1, y < 66 ? '#48b0ae' : '#2f9397');
    if (y >= 66) {
      const inner = half - 2;
      box(AXIS - inner, y, inner * 2 + 1, 1, y < 69 ? '#5a7d6e' : y < 73 ? '#4c6e63' : '#405f57');
    }
    px(AXIS - half, y, '#86d6d0');
    px(AXIS + half, y, '#1f6f74');
  }
  // Mirror image of the brick facade, broken by a few ripples.
  for (const [fy, x0, x1, c] of [
    [66, 68, 90, '#8a5a4c'], [67, 64, 94, '#a06858'], [68, 70, 88, '#b98a78'],
    [69, 62, 96, '#8f6252'], [70, 72, 86, '#c9a892'], [71, 66, 92, '#6f8a80'],
    [72, 74, 84, '#b98a78'], [73, 68, 90, '#8a5a4c'], [74, 76, 82, '#c9a892'],
  ]) {
    box(x0, fy, x1 - x0 + 1, 1, c);
  }
  for (let i = 0; i < 10; i += 1) {
    const ry = 66 + random(11);
    const half = poolHalf(ry) - 4;
    const rx = AXIS - half + random(half * 2);
    box(rx, ry, 2 + random(4), 1, i % 2 === 0 ? '#7d9a8c' : '#33524c');
  }
  // Five stepping stones in a row across the basin.
  for (let i = 0; i < 5; i += 1) {
    const sx = AXIS - 12 + i * 6;
    box(sx, 70, 4, 2, '#b9ab98');
    box(sx, 70, 4, 1, '#d9cfbd');
    box(sx + 1, 72, 3, 1, '#334a45');
  }
  // Joints on the near rim.
  for (let sx = AXIS - 26; sx < AXIS + 28; sx += 8) box(sx, 78, 1, 3, '#743c34');

  // ------------------------------------------------------------ foreground trees
  // Plane tree on the left: mottled trunk, pale patches, broad green crown.
  box(4, 26, 7, 56, '#7f6c57');
  box(4, 26, 2, 56, '#a08b72');
  box(9, 26, 2, 56, '#574638');
  for (let i = 0; i < 18; i += 1) {
    const ty = 28 + i * 3;
    const tx = 5 + (i % 4);
    box(tx, ty, 2 + (i % 2), 2, i % 3 === 0 ? '#c6b797' : i % 3 === 1 ? '#5f4d3d' : '#95836b');
  }
  // Spreading roots at the base.
  box(1, 79, 5, 3, '#6e5a47');
  box(2, 79, 3, 1, '#9b8b72');
  box(10, 80, 6, 2, '#5a4838');
  box(10, 80, 4, 1, '#84735c');
  // Branches reaching into the canopy.
  for (let i = 0; i < 20; i += 1) {
    const bx = 9 + Math.round(i * 1.45);
    const by = Math.round(27 - i * 0.75 + Math.sin(i / 4) * 1.5);
    box(bx, by, 2, 2, i % 3 === 0 ? '#6b5644' : '#5a4637');
    if (i % 4 === 0) px(bx + 1, by - 1, '#8b765f');
  }
  canopy(6, 14, 13, LEAF);
  canopy(20, 9, 11, LEAF);
  canopy(29, 17, 9, LEAF);
  canopy(10, 26, 8, LEAF);
  canopy(20, 22, 7, LEAF);
  // Sunlit leaf clusters and shade pockets for a fuller pixel canopy.
  for (const [lx, ly, lr, c] of [
    [5, 8, 4, LEAF[2]], [15, 5, 4, LEAF[3]], [26, 12, 4, LEAF[2]],
    [34, 20, 3, LEAF[3]], [12, 21, 4, LEAF[2]], [3, 20, 3, LEAF[1]],
  ]) disk(lx, ly, lr, c);
  for (const [lx, ly] of [[8, 12], [18, 8], [28, 16], [14, 18], [24, 20], [33, 23]]) px(lx, ly, LEAF[4]);

  // Ginkgo tree framing the right edge.
  box(151, 16, 4, 66, '#6a5140');
  box(151, 16, 1, 66, '#8e725a');
  box(154, 16, 1, 66, '#46352b');
  for (let i = 0; i < 14; i += 1) {
    const ty = 20 + i * 4;
    box(152, ty, 2, 2, i % 3 === 0 ? '#b7a685' : i % 3 === 1 ? '#554234' : '#7d6650');
  }
  box(147, 14, 6, 2, '#5c4536');
  box(146, 12, 4, 2, '#6a5140');
  // Darker branches behind the golden crown.
  box(140, 24, 4, 2, '#6f5840');
  box(142, 22, 3, 2, '#6f5840');
  canopy(153, 10, 12, GINKGO);
  canopy(144, 19, 9, GINKGO);
  canopy(154, 28, 9, LEAF);
  canopy(148, 36, 7, GINKGO);
  for (const [lx, ly, lr, c] of [
    [146, 10, 4, GINKGO[3]], [153, 5, 3, GINKGO[2]], [142, 23, 3, GINKGO[2]],
    [151, 30, 3, LEAF[2]], [147, 39, 3, GINKGO[2]],
  ]) disk(lx, ly, lr, c);
  for (const [lx, ly] of [[143, 12], [152, 14], [139, 24], [150, 35], [145, 41]]) px(lx, ly, GINKGO[4]);

  // ------------------------------------------------------------ foreground life
  // Low shrubs and pink flowers in the bottom corners.
  for (const [sx, sy, sr, sc] of [[2, 78, 4, '#4f8258'], [7, 80, 4, '#5f9564'], [1, 73, 3, '#6b9c68'], [153, 75, 4, '#4f8258'], [156, 79, 4, '#3f7a56'], [149, 80, 3, '#5f9564']]) {
    disk(sx, sy, sr, sc);
  }
  for (const [fx, fy, c] of [
    [2, 75, PINK[2]], [4, 74, PINK[1]], [6, 77, PINK[3]], [1, 80, PINK[1]], [8, 78, PINK[2]],
    [151, 73, PINK[2]], [154, 72, PINK[1]], [156, 75, PINK[2]], [149, 78, PINK[3]],
  ]) {
    px(fx, fy, c);
  }

  // Student with a backpack walking across the foreground.
  function walker(x, feetY) {
    box(x - 5, feetY, 11, 1, '#b8a98f');
    box(x - 2, feetY - 5, 2, 5, '#3a4b5e');
    box(x + 1, feetY - 4, 2, 4, '#3a4b5e');
    box(x - 4, feetY - 1, 3, 1, '#f0e9da');
    box(x + 1, feetY - 1, 4, 1, '#f0e9da');
    box(x - 3, feetY - 11, 6, 6, '#e9d7b2');
    box(x - 3, feetY - 11, 2, 6, '#f7ead0');
    box(x + 1, feetY - 9, 2, 4, '#cdb58b');
    box(x + 2, feetY - 10, 3, 5, '#8f5e3c');
    box(x + 3, feetY - 9, 1, 3, '#c88c5a');
    box(x - 2, feetY - 15, 5, 4, '#e7b992');
    box(x - 3, feetY - 16, 6, 2, '#2a2320');
    box(x + 2, feetY - 14, 1, 3, '#2a2320');
    px(x - 1, feetY - 14, '#f3d5b8');
    box(x - 4, feetY - 9, 2, 3, '#e9d7b2');
    px(x - 4, feetY - 6, '#e3b68e');
  }
  walker(128, 81);

  // A campus cat resting near the flowerbed.
  box(20, 81, 7, 1, '#cbbca1');
  box(21, 79, 4, 3, '#d8894c');
  box(22, 79, 2, 2, '#e6a163');
  box(20, 77, 4, 3, '#e39a5b');
  px(20, 76, '#d8894c');
  px(23, 76, '#d8894c');
  px(21, 78, '#3b2c24');
  px(23, 78, '#3b2c24');
  px(24, 79, '#f4e3c8');
  box(24, 80, 2, 2, '#c47a42');
  px(26, 80, '#e0a066');

  // ------------------------------------------------------------ drifting leaves
  for (let i = 0; i < 18; i += 1) {
    const lx = random(W);
    const ly = 18 + random(48);
    px(lx, ly, i % 3 === 0 ? '#f4c75e' : i % 3 === 1 ? '#e8a94a' : PINK[2]);
    if (i % 4 === 0) px(lx + 1, ly + 1, '#ffe6a0');
  }
}

export function westLake({ box, disk, canopy, sky, random, LEAF, GINKGO, PINK }) {
  const W = 158;
  const H = 82;
  const px = (x, y, c) => box(x, y, 1, 1, c);
  const RUST = ['#7d3a29', '#a84a2d', '#cf6a36', '#e99a4a', '#f5c67a'];
  const AUTUMN = ['#8f4a28', '#b9652f', '#dd8a3d', '#f3bc62', '#7a3d24'];
  const WILLOW = ['#6f8f4a', '#93ad5e', '#b9ca79', '#e0e6a2', '#587b44'];

  // ------------------------------------------------------------ sky & distance
  sky('#79c3e7', '#ffe7bb', 134, 11, 6, '#ffe7a6');

  // Soft campus skyline and far tree belt behind the lake.
  box(124, 42, 16, 5, '#cbb796');
  box(125, 41, 14, 1, '#e3d4b8');
  for (let wx = 127; wx < 138; wx += 3) box(wx, 43, 1, 2, '#a38e72');
  box(0, 43, W, 6, '#8caf75');
  for (let i = 0; i < 12; i += 1) {
    const tx = 5 + i * 8 + random(4);
    if (tx > 86 && tx < 126) continue;
    canopy(tx, 43 + random(2), 6 + random(3), i % 3 === 0 ? GINKGO : i % 3 === 1 ? AUTUMN : LEAF);
  }

  // ------------------------------------------------------------ west library tower
  // 1997 building: brown tower, white arcade band, two white loop ornaments.
  function drawTower() {
    // Low glazed podium at the tree line.
    box(89, 42, 35, 6, '#8a6645');
    box(90, 42, 32, 3, '#7fb1bf');
    box(91, 42, 30, 1, '#c7e0e3');
    for (const mx of [95, 101, 107, 113, 119]) box(mx, 42, 1, 4, '#6d543c');
    box(89, 45, 35, 3, '#a17a50');

    // Side wings.
    box(91, 21, 5, 22, '#a4794b');
    box(91, 20, 5, 1, '#eedcbc');
    box(95, 21, 1, 22, '#8a6340');
    for (let wy = 24; wy < 42; wy += 4) {
      box(92, wy, 1, 2, '#5e4a38');
      px(92, wy, '#9fc2c6');
    }
    box(112, 24, 10, 19, '#c79861');
    box(112, 23, 10, 1, '#f1e0c2');
    box(112, 24, 2, 19, '#9a7048');
    for (const wx of [115, 118, 121]) {
      for (let wy = 26; wy < 42; wy += 4) {
        box(wx, wy, 1, 2, '#5f4c3c');
        px(wx, wy, '#a8c8cb');
      }
    }

    // Main shaft, shaded on the left and sunlit on the right.
    box(96, 9, 16, 38, '#ba8b58');
    box(96, 9, 2, 38, '#946940');
    box(110, 9, 2, 38, '#d6ab70');
    box(102, 14, 1, 32, '#caa06a');
    box(106, 14, 1, 32, '#caa06a');
    for (let wy = 21; wy < 44; wy += 4) {
      for (const wx of [99, 103, 107]) {
        box(wx, wy, 2, 2, '#5b493a');
        px(wx, wy, '#9dbec2');
        if (wy % 8 === 1) px(wx + 1, wy + 1, '#b98c59');
      }
      box(98, wy + 2, 12, 1, '#a98052');
    }
    box(98, 43, 12, 3, '#8f6842');

    // Crown with the white arcade band, a slim spire and two white ring ornaments.
    box(98, 9, 12, 2, '#f6ecd4');
    box(99, 6, 10, 3, '#c69a62');
    box(99, 6, 10, 1, '#e2bd86');
    box(98, 5, 12, 1, '#8f633c');
    box(104, 3, 1, 3, '#e8d7b5');
    px(104, 2, '#f5e8ca');
    box(96, 10, 16, 5, '#f3e8ce');
    for (let i = 0; i < 8; i += 1) {
      const ax = 97 + i * 2;
      box(ax, 12, 1, 2, '#7d5b40');
      px(ax, 11, '#a0825e');
      px(ax + 1, 12, '#f6eedb');
      px(ax + 1, 13, '#e2d3b5');
    }
    box(96, 14, 16, 1, '#b99b72');

    // Two white loop ornaments above the crown, mirrored around x = 104.
    const loop = [
      [100, 7], [99, 7], [98, 6], [98, 5], [99, 4], [100, 3],
      [101, 3], [102, 4], [102, 5], [101, 6], [101, 7],
    ];
    for (const [lx, ly] of loop) {
      px(lx, ly, '#fbf5e6');
      px(208 - lx, ly, '#fbf5e6');
      if (ly >= 6) {
        px(lx - 1, ly, '#cbbda2');
        px(208 - lx + 1, ly, '#cbbda2');
      }
    }
    px(100, 4, '#fbf5e6');
    px(108, 4, '#fbf5e6');
  }
  drawTower();

  // ------------------------------------------------------------ far shore
  box(0, 46, W, 3, '#86a96d');
  box(0, 46, W, 1, '#b4cf8b');
  // Golden / green broadleaf trees left of the tower.
  for (const [tx, ty, tr, pal] of [
    [44, 43, 7, GINKGO], [56, 42, 7, GINKGO], [67, 43, 6, LEAF],
    [78, 43, 7, GINKGO], [86, 45, 5, AUTUMN], [10, 44, 7, GINKGO],
  ]) {
    box(tx - 1, 44, 2, 5, '#6d4c38');
    canopy(tx, ty, tr, pal);
  }
  // Rust-red metasequoia (水杉) right of the tower.
  function metasequoia(cx, topY, baseY, maxHalf, pal) {
    const h = baseY - topY;
    box(cx, topY + 2, 1, h - 2, '#6b4332');
    for (let i = 0; i < h; i += 1) {
      const y = topY + i;
      const t = i / Math.max(1, h - 1);
      const zig = i % 4 === 0 ? 0.62 : i % 4 === 2 ? 0.86 : 1;
      const half = Math.round((0.6 + t * maxHalf) * zig);
      if (half < 0) continue;
      box(cx - half, y, half * 2 + 1, 1, i % 4 < 2 ? pal[2] : pal[1]);
      box(cx - half, y, Math.max(1, half), 1, pal[0]);
      if (half >= 1) {
        box(cx + half - 1, y, 2, 1, pal[3]);
        if (i % 3 === 0) px(cx + half, y, pal[4]);
      }
    }
  }
  // A stand of them along the far shore, tallest beside the library tower.
  metasequoia(84, 28, 49, 4, RUST);
  metasequoia(119, 24, 49, 5, RUST);
  metasequoia(126, 15, 49, 6, RUST);
  metasequoia(133, 21, 49, 5, RUST);
  metasequoia(140, 27, 49, 4, RUST);
  metasequoia(146, 32, 49, 3, RUST);

  // ------------------------------------------------------------ lake water
  box(0, 49, W, 33, '#6aa8b5');
  box(0, 49, W, 2, '#9dced2');
  box(0, 51, W, 4, '#84bdc6');
  box(0, 55, W, 5, '#70b0be');
  box(0, 60, W, 6, '#5d9eb0');
  box(0, 66, W, 7, '#4c8da1');
  box(0, 73, W, 9, '#3f7f93');

  // Sky shimmer and sun-glitter path.
  for (let i = 0; i < 26; i += 1) {
    const gy = 52 + i + random(3);
    const gx = 128 + random(22) - Math.round((gy - 52) * 0.2);
    box(gx, gy, 2 + random(5), 1, i % 3 === 0 ? '#fff6dc' : i % 3 === 1 ? '#f4dea5' : '#c9e8e4');
  }
  // Reflections of far-shore trees.
  for (let i = 0; i < 46; i += 1) {
    const rx = random(150);
    const ry = 50 + random(8);
    const cols = ['#d8b96a', '#b69655', '#7d9a73', '#e7cb80'];
    box(rx, ry, 2 + random(6), 1, cols[i % 4]);
  }
  // West library reflection: inverted, broken by ripples.
  for (let ry = 50; ry < 66; ry += 1) {
    if (ry % 6 === 5) continue;
    const off = [0, 1, 0, -1][ry % 4];
    const x = 97 + off;
    box(x, ry, 20, 1, ry < 53 ? '#ead7b2' : ry < 59 ? '#bf9b6c' : '#8d7760');
    box(x + 3, ry, 3, 1, '#f8efd9');
    box(x + 8, ry, 2, 1, '#5e4c3c');
    box(x + 13, ry, 2, 1, '#5e4c3c');
    box(x + 17, ry, 3, 1, '#a1cfd3');
    if (ry % 2 === 1) px(x + 6, ry, '#ecd9b5');
  }
  for (const wy of [54, 58, 62, 65]) {
    box(94, wy, 26, 1, '#5c9cb0');
    for (let wx = 96; wx < 120; wx += 5) px(wx, wy, '#8ec3cc');
  }
  // Reflections of the rusty metasequoias.
  for (const [cx, w] of [[84, 4], [119, 5], [126, 6], [133, 5], [140, 4], [146, 3]]) {
    for (let ry = 50; ry < 66; ry += 1) {
      if (ry % 4 === 3) continue;
      const off = [0, 1, 0, -1][ry % 4];
      const half = Math.max(1, Math.round((1 - (ry - 50) / 18) * w));
      box(cx - half + off, ry, half * 2 + 1, 1, ry % 2 === 0 ? '#a95a37' : '#84452f');
      px(cx + half - 1 + off, ry, '#e4a156');
    }
  }
  // Mirror image of the far-shore tree line: the water is calm, so each crown
  // reads as a vertical streak broken by ripples.
  for (const [tx, tr, c, c2] of [
    [10, 7, '#c9a85c', '#a98b4a'], [44, 7, '#c9a85c', '#a98b4a'], [56, 7, '#c9a85c', '#a98b4a'],
    [67, 6, '#5f8f6b', '#4a7a5c'], [78, 7, '#c9a85c', '#a98b4a'], [86, 5, '#b0703c', '#8f5a34'],
  ]) {
    for (let ry = 50; ry < 58; ry += 1) {
      if (ry % 4 === 3) continue;
      const off = [0, 1, 0, -1][ry % 4];
      const half = Math.max(2, Math.round((1 - (ry - 50) / 12) * tr));
      box(tx - half + off, ry, half * 2 + 1, 1, ry % 2 === 0 ? c : c2);
    }
  }
  // General ripples over open water.
  for (let i = 0; i < 56; i += 1) {
    const rx = random(150);
    const ry = 50 + random(30);
    box(rx, ry, 2 + random(7), 1, i % 3 === 0 ? '#a9d9dd' : i % 3 === 1 ? '#3f7d92' : '#5597ab');
  }
  // Far-shore bushes overlapping the tower's base and reflection.
  for (const [bx, by, br, pal] of [
    [88, 48, 6, GINKGO], [95, 47, 5, LEAF], [102, 48, 5, LEAF],
    [109, 47, 5, GINKGO], [116, 48, 5, LEAF], [122, 47, 5, AUTUMN],
  ]) {
    canopy(bx, by, br, pal);
  }
  for (let x = 86; x < 128; x += 4) px(x, 51, '#4d8795');

  // ------------------------------------------------------------ lake island
  // Shadow on the water, then the grassy mound over a stone embankment.
  box(44, 52, 44, 4, '#3d7788');
  box(52, 47, 26, 2, '#8ab274');
  box(48, 48, 34, 4, '#7fa76a');
  box(45, 49, 40, 3, '#88b071');
  box(44, 50, 42, 2, '#94bb79');
  for (let i = 0; i < 8; i += 1) box(48 + random(32), 48 + random(4), 2 + random(3), 1, '#a8cc86');
  box(45, 51, 40, 1, '#d2c4a9');
  box(44, 52, 42, 1, '#b9aa8f');
  box(46, 53, 38, 1, '#9e8f76');
  box(48, 54, 34, 1, '#857761');
  for (let x = 46; x < 84; x += 4) px(x, 55, '#5f9aaa');

  // A metasequoia at the island's tip, and low shrubs at the far end.
  metasequoia(46, 25, 51, 4, RUST);
  disk(85, 49, 4, '#6f9a66');
  disk(84, 47, 3, '#8db57a');

  // Three plank swan houses on the embankment.
  function swanHouse(x) {
    box(x, 45, 5, 5, '#c98a5c');
    box(x, 45, 1, 5, '#e0a878');
    box(x + 4, 45, 1, 5, '#9a5a3c');
    box(x + 2, 47, 1, 3, '#2a2320');
    box(x - 1, 44, 7, 1, '#4a362e');
    box(x, 43, 5, 1, '#5c443a');
    px(x + 2, 42, '#5c443a');
  }
  swanHouse(49);
  swanHouse(55);
  swanHouse(61);

  // Low open pavilion with a dark tiled hip roof.
  function pavilion() {
    box(68, 50, 17, 1, '#fbf3e1');
    box(68, 51, 17, 1, '#cfc0a4');
    box(69, 45, 15, 5, '#2f4f4d');
    box(70, 46, 13, 4, '#3b5f5c');
    // People resting in the shade.
    px(72, 48, '#e7b992');
    px(73, 48, '#d9a441');
    px(78, 48, '#e7b992');
    px(79, 48, '#3f6b7a');
    for (const cx of [69, 73, 79, 83]) {
      box(cx, 45, 1, 5, '#7a3b30');
      px(cx, 45, '#a85a48');
    }
    box(69, 49, 15, 1, '#a94738');
    box(67, 44, 19, 1, '#5a332b');
    for (let ry = 38; ry <= 43; ry += 1) {
      const t = (ry - 38) / 5;
      const half = Math.round(2 + t * 8);
      const left = 76 - half;
      box(left, ry, half * 2 + 1, 1, ry % 2 === 0 ? '#4f5458' : '#5c6166');
      box(left, ry, Math.max(1, Math.round(half * 0.45)), 1, '#3d4246');
      box(left + half * 2 + 1 - Math.max(1, Math.round(half * 0.3)), ry, Math.max(1, Math.round(half * 0.3)), 1, '#747a7f');
    }
    box(65, 44, 23, 1, '#3a3f43');
    px(64, 43, '#4f5458');
    px(88, 43, '#5c6166');
    box(74, 37, 5, 1, '#3d4246');
  }
  pavilion();

  // Island reflection: swan houses, pavilion and metasequoia mirrored below.
  for (let ry = 56; ry < 62; ry += 1) {
    if (ry % 3 === 2) continue;
    const off = [0, 1, 0, -1][ry % 4];
    box(48 + off, ry, 18, 1, ry < 58 ? '#8a6a54' : '#6a5a52');
    box(51 + off, ry, 2, 1, '#b8ab98');
    box(57 + off, ry, 2, 1, '#b8ab98');
    box(63 + off, ry, 2, 1, '#b8ab98');
    const half = 6 + Math.round((ry - 56) / 2);
    box(76 - half + off, ry, half * 2 + 1, 1, ry < 58 ? '#4a5257' : '#3d4549');
    box(73 + off, ry, 6, 1, '#cfc4ae');
    px(76 - half + off, ry, '#c9e3e3');
    px(76 + half + off, ry, '#4a8b9c');
  }
  for (let ry = 56; ry < 64; ry += 1) {
    if (ry % 4 === 3) continue;
    const off = [0, 1, 0, -1][ry % 4];
    const half = Math.max(1, Math.round((1 - (ry - 56) / 10) * 3));
    box(46 - half + off, ry, half * 2 + 1, 1, ry % 2 === 0 ? '#a95a37' : '#84452f');
  }

  // ------------------------------------------------------------ left bank & lawn
  const shore = [
    [58, 0], [59, 1], [60, 2], [61, 4], [62, 7], [63, 11], [64, 16],
    [65, 22], [66, 28], [67, 34], [68, 38], [69, 41], [70, 43], [71, 45],
    [72, 47], [74, 49], [76, 51], [78, 52], [80, 54], [82, 55],
  ];
  function edgeAt(y) {
    for (let i = 0; i < shore.length - 1; i += 1) {
      const [y0, x0] = shore[i];
      const [y1, x1] = shore[i + 1];
      if (y >= y0 && y <= y1) return Math.round(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0));
    }
    return y < 58 ? 0 : 55;
  }
  // Autumn leaf-strewn lawn sloping into the water.
  for (let y = 59; y < H; y += 1) {
    const edge = edgeAt(y);
    const grass = y % 5 === 0 ? '#c4a358' : y % 5 === 2 ? '#d3b160' : y % 5 === 4 ? '#cbaa5b' : '#cfae5c';
    box(0, y, edge, 1, grass);
    if (edge > 2) {
      box(edge - 2, y, 2, 1, y % 3 === 0 ? '#f0d586' : '#a98a4e');
      box(edge, y, 2, 1, '#3c7384');
      box(edge + 2, y, 2, 1, '#5f9dab');
      // Golden ginkgo crowns mirrored in the water beside the bank.
      if (y % 2 === 0) box(edge + 4, y, 2 + (y % 3), 1, y % 4 === 0 ? '#c9a85c' : '#a98b4a');
    }
  }
  // Dappled shade and sunlit tufts on the lawn.
  for (let i = 0; i < 30; i += 1) {
    const gy = 62 + random(20);
    const e = edgeAt(gy);
    if (e > 4) box(random(Math.max(1, e - 3)), gy, 3 + random(6), 1, i % 2 === 0 ? '#b8954b' : '#e2c370');
  }
  // Drifting fallen ginkgo leaves on the lawn.
  for (let i = 0; i < 42; i += 1) {
    const gy = 64 + random(18);
    const e = edgeAt(gy);
    if (e > 2) px(random(e), gy, i % 3 === 0 ? '#f7d46e' : i % 3 === 1 ? '#e9b34a' : '#ffe79a');
  }

  // Reeds and stones along the water's edge.
  for (const [ry, off] of [[61, 1], [64, 2], [72, 1], [78, 2], [81, 1]]) {
    const rx = edgeAt(ry) - off;
    const rh = 4 + random(3);
    box(rx, ry - rh + 1, 1, rh, '#b39a5a');
    px(rx, ry - rh + 1, '#e6cf86');
    px(rx - 1, ry - 1, '#8f9a58');
    px(rx + 1, ry - 2, '#c9b26a');
  }
  for (const [ry, off] of [[61, 2], [66, 2], [76, 2]]) {
    const sx = edgeAt(ry) - off;
    box(sx - 2, ry, 4, 2, '#a8a294');
    px(sx - 2, ry, '#d6d0c2');
    px(sx + 1, ry + 1, '#8a8579');
  }

  // ------------------------------------------------------------ foreground ginkgo grove
  function whitewashedTrunk(x, top, base, w) {
    box(x - 2, base, w + 4, 1, '#a88a4e');
    box(x, top, w, base - top + 1, '#755744');
    box(x, top, Math.max(1, Math.floor(w / 3)), base - top + 1, '#97785e');
    box(x + w - 2, top, 2, base - top + 1, '#55402f');
    for (let i = 0; i < 10; i += 1) {
      const ty = top + 3 + i * 3;
      if (ty >= base - 8) break;
      px(x + 1 + (i % 2), ty, i % 3 === 0 ? '#b79e80' : '#433225');
      if (i % 2 === 0) box(x + 2, ty + 1, Math.max(1, w - 3), 1, '#876a53');
    }
    // Whitewashed lower trunk (as along the real lakeside), with a ragged
    // lime line and a couple of bare-bark gaps.
    const whiteH = 8;
    box(x, base - whiteH + 1, w, whiteH, '#e8dfca');
    box(x, base - whiteH + 1, 2, whiteH, '#f4ecda');
    box(x + w - 2, base - whiteH + 1, 2, whiteH, '#c2b59d');
    box(x, base - whiteH, w, 1, '#d6cbb4');
    px(x, base - whiteH, '#c2b59d');
    px(x + w - 1, base - whiteH, '#e8dfca');
    px(x + 1, base - 2, '#d2c6af');
    px(x + w - 2, base - 4, '#c2b59d');
    px(x + 2, base - 6, '#b8ab93');
    box(x - 1, base, w + 2, 1, '#b7ab93');
    // Flared roots.
    box(x - 3, base - 1, 3, 2, '#6b4b36');
    box(x + w, base - 1, 4, 2, '#5a3f2e');
    px(x - 3, base - 1, '#9b7c61');
  }

  // Back tree, mid tree, near tree: three golden ginkgos along the bank.
  whitewashedTrunk(17, 30, 69, 6);
  whitewashedTrunk(33, 38, 71, 5);
  whitewashedTrunk(4, 26, 68, 6);

  // Canopy masses, layered back to front.
  canopy(24, 24, 11, GINKGO);
  canopy(39, 34, 9, GINKGO);
  canopy(44, 40, 7, AUTUMN);
  canopy(16, 34, 8, GINKGO);
  canopy(8, 18, 14, GINKGO);
  canopy(22, 12, 14, GINKGO);
  canopy(34, 20, 11, GINKGO);
  canopy(12, 30, 10, GINKGO);
  // Sunlit clumps, amber accents and a few deep shade pockets.
  for (const [lx, ly, lr, c] of [
    [10, 11, 3, '#efd07a'], [23, 7, 3, '#efd07a'], [35, 16, 2, GINKGO[2]],
    [14, 26, 3, '#ebc96e'], [43, 37, 2, AUTUMN[3]], [27, 20, 2, '#f0d482'],
    [4, 22, 2, GINKGO[1]], [37, 27, 2, GINKGO[2]], [20, 32, 2, GINKGO[2]],
    [7, 17, 2, '#e1b95c'], [30, 11, 2, '#e7c06a'], [16, 20, 2, '#d9ad52'],
  ]) disk(lx, ly, lr, c);
  // Small leaf sprays break up the larger clumps.
  for (let i = 0; i < 46; i += 1) {
    const lx = 2 + random(46);
    const ly = 4 + random(38);
    const inside = (lx - 18) ** 2 / (26 ** 2) + (ly - 18) ** 2 / (20 ** 2) < 1
      || (lx - 18) ** 2 / (20 ** 2) + (ly - 34) ** 2 / (10 ** 2) < 1
      || (lx - 40) ** 2 / (12 ** 2) + (ly - 34) ** 2 / (10 ** 2) < 1;
    if (!inside) continue;
    const c = i % 4 === 0 ? '#f6dd8e' : i % 4 === 1 ? '#d9ad52' : i % 4 === 2 ? '#f1c76a' : '#8a5e2f';
    box(lx, ly, 1 + (i % 2), 1, c);
  }
  for (const [lx, ly, c] of [
    [6, 12, GINKGO[4]], [18, 5, GINKGO[4]], [30, 14, GINKGO[4]], [40, 24, AUTUMN[4]],
    [46, 40, AUTUMN[4]], [12, 22, GINKGO[4]], [22, 28, GINKGO[4]], [33, 32, GINKGO[4]],
  ]) px(lx, ly, c);

  // ------------------------------------------------------------ bench & reader
  // Painted cast-iron and timber bench under the ginkgos, facing the lake.
  box(30, 76, 15, 1, '#a98c50');
  box(31, 67, 2, 6, '#a86b40');
  box(31, 67, 2, 1, '#e0aa72');
  box(32, 68, 1, 5, '#7d4d32');
  box(32, 72, 11, 2, '#c18752');
  box(32, 72, 11, 1, '#e7b47d');
  box(32, 74, 11, 1, '#8e5a37');
  box(33, 75, 1, 1, '#4f382c');
  box(41, 75, 1, 1, '#4f382c');
  box(35, 70, 1, 2, '#6e4a34');
  // Reader with a book; backpack rests beside the bench.
  box(36, 69, 3, 4, '#d9a441');
  box(36, 69, 1, 4, '#eec070');
  box(36, 66, 3, 3, '#e7b992');
  box(36, 66, 3, 1, '#2a2320');
  box(38, 66, 1, 3, '#2a2320');
  box(39, 68, 2, 2, '#d9a441');
  px(41, 69, '#e7b992');
  box(40, 69, 3, 2, '#f7eed8');
  box(41, 69, 1, 2, '#c9b58c');
  box(38, 72, 3, 2, '#3c4b5a');
  box(41, 72, 2, 3, '#3c4b5a');
  box(42, 75, 2, 1, '#f0e9da');
  box(29, 74, 3, 3, '#3f6b7a');
  box(29, 74, 3, 1, '#6b97a3');
  box(30, 76, 1, 1, '#f4e9d2');

  // Bottom-left flower bed with pink blossoms.
  disk(2, 78, 4, '#4f8258');
  disk(7, 81, 4, '#5e9564');
  disk(1, 73, 3, '#6b9c68');
  for (const [fx, fy, c] of [
    [1, 74, PINK[2]], [3, 73, PINK[1]], [5, 76, PINK[3]], [2, 79, PINK[1]],
    [7, 78, PINK[2]], [8, 81, PINK[3]], [4, 82, PINK[2]],
  ]) px(fx, fy, c);
  for (const [fx, fy] of [[2, 75], [6, 78], [3, 81]]) px(fx, fy, '#bce09a');

  // ------------------------------------------------------------ right bank & willow
  for (let y = 44; y < H; y += 1) {
    const edge = y < 52 ? 152 : y < 62 ? 150 : y < 68 ? 152 : y < 74 ? 155 : 153;
    box(edge, y, W - edge, 1, y < 52 ? '#75966a' : '#587f55');
    px(edge, y, '#b8b08f');
    px(edge - 1, y, '#3f7585');
  }
  // Shrubs on the right bank.
  for (const [bx, by, br, c] of [[153, 52, 4, '#6f9a66'], [151, 58, 4, '#4f8258'], [155, 63, 4, '#5f9564'], [152, 68, 3, '#4f8258']]) {
    disk(bx, by, br, c);
    disk(bx, by - 1, Math.max(1, br - 2), '#8db57a');
  }
  // A few pink blossoms on the far right (echoing 芳华园 flowers).
  for (const [fx, fy, c] of [[150, 55, PINK[2]], [153, 57, PINK[1]], [156, 60, PINK[2]], [151, 64, PINK[3]]]) px(fx, fy, c);
  // Willow trunk and boughs.
  box(150, 35, 4, 33, '#5d4838');
  box(150, 35, 1, 33, '#80664d');
  box(153, 35, 1, 33, '#42332a');
  box(144, 34, 7, 2, '#5d4838');
  box(138, 36, 7, 1, '#5d4838');
  box(153, 32, 5, 2, '#5d4838');
  canopy(152, 27, 11, WILLOW);
  canopy(143, 34, 8, WILLOW);
  canopy(156, 38, 7, WILLOW);
  // Drooping willow strands over the water.
  for (let i = 0; i < 27; i += 1) {
    const sx = 136 + random(21);
    const top = 32 + random(10);
    const len = 8 + random(22);
    for (let d = 0; d < len; d += 2) {
      const col = d % 6 === 0 ? '#d9e29a' : d % 6 === 2 ? '#b5c977' : '#86a85c';
      const bend = d > len * 0.6 && random(3) === 0 ? 1 : 0;
      box(sx + bend, top + d, 1, 2, col);
    }
  }
  // Willow fronds mirrored in the water below them.
  for (let i = 0; i < 6; i += 1) {
    const sx = 137 + i * 2;
    const len = 5 + random(8);
    for (let d = 0; d < len; d += 2) {
      if ((d + i) % 4 === 3) continue;
      px(sx, 53 + d, d % 4 === 0 ? '#7fa06a' : '#5d8a63');
    }
  }
  // Foreground stones and reeds at the bottom-right corner.
  for (const [rx, ry, rw, rh, c] of [
    [152, 78, 6, 4, '#8f8b7d'], [155, 75, 3, 5, '#a8a290'],
    [149, 81, 5, 1, '#b5b0a0'], [156, 80, 2, 2, '#6b6a60'],
  ]) box(rx, ry, rw, rh, c);
  box(153, 78, 4, 1, '#c9c3b1');
  for (const [rx, ry, rh] of [[151, 72, 7], [153, 70, 9], [155, 73, 6]]) {
    box(rx, ry, 1, rh, '#9b9a5a');
    px(rx, ry, '#e0c778');
    px(rx + 1, ry + 3, '#6f8f4a');
  }

  // ------------------------------------------------------------ black swans
  // Adult black swans with curved necks, red bills and white wing plumes.
  function swan(cx, cy, dir) {
    const rbox = (x0, x1, y0, y1, c) => {
      const x = dir > 0 ? cx + x0 : cx - x1;
      box(x, cy + y0, x1 - x0 + 1, y1 - y0 + 1, c);
    };
    // Wake and reflection first.
    rbox(-5, 5, 3, 3, '#1b4a58');
    rbox(-4, 4, 4, 4, '#2b6170');
    rbox(-2, 3, 5, 5, '#3f7887');
    box(cx - 7, cy + 4, 15, 1, '#b4dfe2');
    box(cx - 4, cy + 6, 9, 1, '#7ebac6');
    px(cx - 8, cy + 4, '#e0f5f5');
    // Tail feathers and white plumes.
    rbox(3, 5, -2, 0, '#18252a');
    rbox(4, 6, -3, -2, '#1b2a2f');
    rbox(4, 5, -3, -3, '#f1ede1');
    rbox(5, 6, -2, -2, '#d6d2c7');
    // Body.
    rbox(-3, 3, -1, 2, '#1b282d');
    rbox(-3, 3, 2, 2, '#23363c');
    rbox(-2, 2, -2, -1, '#2e444b');
    rbox(0, 2, -2, -1, '#435c64');
    rbox(-1, 2, -1, 0, '#253a41');
    // Neck in an S-curve.
    rbox(-4, -2, -3, 1, '#1f2e33');
    rbox(-5, -3, -5, -2, '#223338');
    rbox(-4, -4, -4, -2, '#496168');
    rbox(-3, -3, -1, 0, '#2c4047');
    // Head and bill.
    rbox(-6, -4, -6, -4, '#1f2e33');
    rbox(-5, -5, -6, -5, '#3f565d');
    rbox(-8, -6, -5, -4, '#dc4334');
    rbox(-9, -8, -5, -5, '#f26a4d');
    rbox(-8, -8, -4, -4, '#f4e9dc');
    rbox(-6, -6, -5, -5, '#0c1315');
    rbox(-5, -5, -6, -6, '#f3efe4');
  }
  // A grey cygnet paddling between the two adults.
  function cygnet(cx, cy, dir) {
    box(cx - 2, cy + 2, 5, 1, '#215260');
    box(cx - 4, cy + 3, 9, 1, '#b6dfe3');
    if (dir > 0) {
      box(cx - 2, cy - 1, 4, 3, '#aab1ad');
      box(cx - 1, cy - 2, 2, 1, '#d8d4c9');
      box(cx - 2, cy, 2, 2, '#c4c5bd');
      box(cx + 1, cy - 2, 2, 3, '#555f5f');
      box(cx + 2, cy - 2, 2, 1, '#3a4446');
      px(cx + 2, cy - 1, '#e3dfd2');
      px(cx + 3, cy - 1, '#d64a3a');
    } else {
      box(cx - 2, cy - 1, 4, 3, '#aab1ad');
      box(cx - 1, cy - 2, 2, 1, '#d8d4c9');
      box(cx, cy, 2, 2, '#c4c5bd');
      box(cx - 3, cy - 2, 2, 3, '#555f5f');
      box(cx - 4, cy - 2, 2, 1, '#3a4446');
      px(cx - 3, cy - 1, '#e3dfd2');
      px(cx - 4, cy - 1, '#d64a3a');
    }
  }
  // Black swans and a grey cygnet drift across the open water.
  swan(90, 67, 1);
  swan(104, 73, -1);
  swan(129, 64, 1);
  cygnet(119, 71, 1);
  // Calm rings around the birds.
  for (const [rx, ry, rw, c] of [
    [122, 68, 15, '#9bd0d8'], [116, 75, 10, '#93c8d1'], [99, 79, 12, '#7fb9c5'],
    [84, 72, 12, '#8fc5d1'], [138, 58, 5, '#c9e7e4'], [146, 73, 5, '#c9e7e4'],
  ]) {
    box(rx, ry, rw, 1, c);
  }

  // ------------------------------------------------------------ drifting leaves
  for (const [lx, ly, c] of [
    [44, 10, '#f5c85c'], [52, 18, '#e9a23f'], [60, 8, '#ffe28a'], [48, 28, '#f5c85c'],
    [68, 15, '#e9a23f'], [88, 20, '#ffe28a'], [112, 5, '#f5c85c'], [118, 17, '#e9a23f'],
    [138, 18, '#ffe28a'], [146, 27, '#f5c85c'], [58, 32, '#e9a23f'], [70, 26, '#ffe28a'],
    [92, 35, '#f5c85c'], [108, 38, '#e9a23f'], [120, 44, '#ffe28a'], [140, 48, '#f5c85c'],
    [56, 44, '#ffe28a'], [62, 38, '#f5c85c'],
  ]) {
    px(lx, ly, c);
    if (lx % 2 === 0) px(lx + 1, ly + 1, c);
  }
  // Floating ginkgo leaves on the water.
  for (const [lx, ly, c] of [
    [72, 68, '#f2c25a'], [78, 72, '#e9a23f'], [84, 66, '#ffe28a'], [96, 76, '#f2c25a'],
    [142, 68, '#e9a23f'], [145, 75, '#f5c85c'], [68, 58, '#f2c25a'], [90, 60, '#e9a23f'],
    [142, 56, '#ffe28a'], [66, 76, '#e2a047'],
  ]) {
    px(lx, ly, c);
    px(lx + 1, ly, '#fff0b4');
  }
}
