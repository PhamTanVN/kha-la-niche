// pixel.js — Tranh pixel art vẽ bằng CHỮ
//
// Mỗi tranh là một danh sách dòng chữ. Mỗi ký tự = 1 ô vuông (pixel):
//   '.'  = trong suốt
//   chữ khác = một màu, màu được khai báo trong bảng "colors" đi kèm
// Ví dụ:  rows = ['.aa.', 'aaaa'],  colors = { a: '#ff0000' }
//
// File này có: icon cá của 6 mức hiếm, tàu cá, cột cờ Việt Nam, trăng, sóng biển
// và hàm buildHarbor() dựng cả cảnh cảng biển cho trang chủ.

// ---------- Hàm vẽ: đổi danh sách dòng chữ thành ảnh SVG ----------
function pixelSvg(rows, colors, scale) {
  const width = Math.max(...rows.map(r => r.length));
  let rects = '';
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (!colors[ch]) { x++; continue; }          // '.' hoặc ký tự không có màu: bỏ qua
      let end = x;                                 // gộp các ô liền nhau cùng màu thành 1 hình chữ nhật
      while (end + 1 < row.length && row[end + 1] === ch) end++;
      rects += `<rect x="${x}" y="${y}" width="${end - x + 1}" height="1" fill="${colors[ch]}"/>`;
      x = end + 1;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${rows.length}" ` +
         `width="${width * scale}" height="${rows.length * scale}" shape-rendering="crispEdges">${rects}</svg>`;
}

// ---------- Icon cá cho 6 mức hiếm (giống bản gốc: mỗi mức một sinh vật) ----------
const TIER_ICONS = {
  // PHÙ DU: sinh vật phù du nhỏ xíu
  plankton: { colors: { a: '#8fa3c4', b: '#5d739c', e: '#e8f1ff' }, rows: [
    '...bbb....',
    '..baaab.b.',
    '.baaaaabb.',
    'baaeaaaab.',
    '.baaaaabb.',
    '..b.b.b.b.' ] },
  // KHÔN LỎI: cá nóc phồng
  tooclever: { colors: { o: '#ff9f43', d: '#c26a1a', w: '#ffe0b8', e: '#0b1526' }, rows: [
    '...d.d.d....',
    '..dooooood.d',
    '.doeoooooodd',
    '.doooooooo.d',
    '.dwwwwwwwd..',
    '..dwwwwwd...',
    '...d.d.d....' ] },
  // THEO ĐÀN: cá nhỏ trong đàn
  schooler: { colors: { c: '#4de3ff', b: '#2a8aa8', w: '#c9f6ff', e: '#0b1526' }, rows: [
    '..bbbb.....b',
    '.bccccbb..bb',
    'bcecccccbbb.',
    'bcccccccccb.',
    '.bccwwwcbb..',
    '..bbbb...bb.' ] },
  // HÀNG HIẾM: bạch tuộc
  rare: { colors: { r: '#ff5252', d: '#a82e2e', w: '#ffffff', e: '#0b1526' }, rows: [
    '..dddddd..',
    '.drrrrrrd.',
    'drwerwerrd',
    'drrrrrrrrd',
    '.drrrrrrd.',
    'drd.rr.drd',
    'd.d.dd.d.d' ] },
  // LẶN SÂU: cá câu (anglerfish) có đèn lồng — giống bản gốc
  deepcut: { colors: { p: '#9d7bff', d: '#5b3fb5', y: '#ffd166', w: '#ffffff', e: '#0b1526' }, rows: [
    '.....yy.....',
    '....y.......',
    '..dpppppd...',
    '.dppppppppd.',
    'dppewppppppd',
    'dwwwwpppppd.',
    '.dpppppppdpp',
    '..dpp..dpp..' ] },
  // TÉP TỶ: con tép vàng đội vương miện
  krillion: { colors: { y: '#ffd166', g: '#ff9f43', d: '#b36a10', w: '#fff4c2', e: '#0b1526' }, rows: [
    '..y.y.y.....',
    '..yyyyy.....',
    '..ggggggg...',
    '.gggggggggw.',
    '.ggggggggwe.',
    '.ggggggggg..',
    '..gggg.ggg..',
    '...dd..dd...' ] },
  // KHÔNG CÓ: bong bóng
  miss: { colors: { b: '#5d739c', w: '#8fa3c4' }, rows: [
    '..bbb..',
    '.b...b.',
    'b..w..b',
    'b.....b',
    '.b...b.',
    '..bbb..' ] }
};

// Trả về ảnh SVG (chuỗi HTML) của icon theo mức. scale = mỗi ô vuông rộng bao nhiêu px
function tierIcon(tierKey, scale) {
  const icon = TIER_ICONS[tierKey] || TIER_ICONS.miss;
  return pixelSvg(icon.rows, icon.colors, scale);
}

// ---------- Cờ đỏ sao vàng ----------
const STAR_BIG = ['...Y...', '...Y...', '..YYY..', 'YYYYYYY', '.YYYYY.', '..YYY..', '.YY.YY.'];
const STAR_SMALL = ['..Y..', '.YYY.', 'YYYYY', '.YYY.', '.Y.Y.'];
const FLAG_COLORS = { R: '#da251d', Y: '#ffff00' };

// Tạo các dòng của lá cờ rộng w, cao h, rồi đặt ngôi sao vào giữa
function vnFlagRows(w, h, star) {
  const rows = [];
  const left = Math.floor((w - star[0].length) / 2);
  const top = Math.floor((h - star.length) / 2);
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      const sy = y - top, sx = x - left;
      const isStar = sy >= 0 && sy < star.length && sx >= 0 && sx < star[0].length && star[sy][sx] === 'Y';
      row += isStar ? 'Y' : 'R';
    }
    rows.push(row);
  }
  return rows;
}

// ---------- Các tranh trong cảnh cảng ----------
const HARBOR_COLORS = {
  P: '#c8d4e8', O: '#ffd166',                    // cột cờ, quả cầu trên đỉnh
  W: '#c98f5a', D: '#6b3f2a',                    // gỗ sáng, gỗ tối (cầu tàu, cọc)
  K: '#2b2f3a', G: '#8fa3c4', c: '#4de3ff',      // cột buồm, mái cabin, cửa sổ
  B: '#2f6fb5', R: '#da251d', Y: '#ffff00',      // thân tàu xanh, vạch đỏ, vàng
  T: '#8a5a3a', L: '#fff3b0', n: '#7fe9ff',      // gỗ nâu, đèn, lưới
  N: '#e0b567', S: '#e8b48a', b: '#b8863f', w: '#ffffff'  // nón lá, da, thúng, trắng
};

// Cột cờ: quả cầu + cột + cầu tàu gỗ (lá cờ vẽ riêng để cho nó bay phấp phới)
function poleRows() {
  const rows = ['...O'];
  for (let i = 0; i < 36; i++) rows.push('...P');
  rows.push('WWWWWWWWWWWWWWWWWWWWWWWWWWWW');
  rows.push('DDDDDDDDDDDDDDDDDDDDDDDDDDDD');
  for (let i = 0; i < 4; i++) rows.push('.D...D...D...D...D...D...D.');
  return rows;
}

// Tàu cá lớn có cabin + cờ đỏ sao vàng trên cột buồm
const BOAT_BIG = [
  '..............K', '..............K', '..............K',
  '........GGGGGGK', '........WWWWWWK', '........WccWccK', '........WWWWWWK',
  '..T.........................T',
  '..TTTTTTTTTTTTTTTTTTTTTTTTTTT',
  '.BBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  '.BRRRRRRRRRRRRRRRRRRRRRRRRRRRB',
  '..BBBBBBBBBBBBBBBBBBBBBBBBBBB',
  '...BBBBBBBBBBBBBBBBBBBBBBBBB',
  '.....BBBBBBBBBBBBBBBBBBBBB'
];
// Tàu nhỏ có đèn câu mực + lưới
const BOAT_SMALL = [
  '..........L', '..........K', '..........K', '..........K',
  '......nnnnK', '......n.n.K', '......nnnnK',
  '.TTTTTTTTTTTTTTTTTTT',
  'BBBBBBBBBBBBBBBBBBBBB',
  '.BYYYYYYYYYYYYYYYYYB.',
  '..BBBBBBBBBBBBBBBBB',
  '....BBBBBBBBBBBBB'
];
// Thuyền thúng với người đội nón lá
const BASKET_BOAT = [
  '......NN', '.....NNNN', '....NNNNNN', '...NNNNNNNN',
  '......SS', '.....cccc', '....cccccc',
  '..TTTTTTTTTT', '.TbbbbbbbbbbT', '..TbbbbbbbbT', '...TTTTTTTT'
];
const MOON_ROWS = ['..yyy..', '.yy....', 'yy.....', 'yy.....', 'yy.....', '.yy....', '..yyy..'];
const CLOUD_ROWS = ['....ccc.....', '..ccccccc...', 'ccccccccccc.', '.ccccccccccc'];

// ---------- Dựng cảnh trang chủ: trời chiều + trăng + sao + mây + tàu cá + cột cờ + sóng ----------
// world: phần tử #world (cuộn theo camera).  waterY: độ cao mặt nước (px) trong world.
// Trả về canvas sóng để app.js vẽ chuyển động mỗi khung hình.
function buildHarbor(world, waterY) {
  const add = el => { world.appendChild(el); return el; };

  // Bầu trời
  const sky = add(document.createElement('div'));
  sky.className = 'sky';
  sky.style.height = waterY + 'px';
  for (let i = 0; i < 40; i++) {
    const star = document.createElement('i');
    star.className = 'star';
    star.style.left = (Math.random() * 100) + '%';
    star.style.top = (Math.random() * waterY * 0.62) + 'px';
    star.style.animationDelay = (Math.random() * 3) + 's';
    sky.appendChild(star);
  }

  // Tạo một "sprite" (tranh pixel) đặt trên mặt nước.
  // sink = số hàng pixel chìm dưới nước.  left = vị trí ngang (viết kiểu CSS, vd '30%').
  function sprite(rows, colors, scale, left, sink, className) {
    const el = add(document.createElement('div'));
    el.className = 'sprite ' + (className || '');
    el.style.left = left;
    el.style.top = (waterY - (rows.length - sink) * scale) + 'px';
    el.innerHTML = pixelSvg(rows, colors, scale);
    return el;
  }

  sprite(MOON_ROWS, { y: '#ffe9a8' }, 6, '68%', 100, 'moon').style.top = '44px';
  sprite(CLOUD_ROWS, { c: '#9fb4d8' }, 5, '6%', 100, 'cloud').style.top = '96px';
  sprite(CLOUD_ROWS, { c: '#9fb4d8' }, 4, '62%', 100, 'cloud slow').style.top = (waterY - 130) + 'px';

  // Màn hình lớn thì vẽ tàu to hơn (scale = mỗi ô pixel rộng bao nhiêu px)
  const wide = window.innerWidth >= 900;
  const boatScale = wide ? 5 : 3;

  // Cầu tàu + cột cờ bên trái. Lá cờ đặt ở đỉnh cột và bay phấp phới.
  const poleScale = wide ? 5 : 4;
  const pole = sprite(poleRows(), HARBOR_COLORS, poleScale, '2%', 6, '');
  const flag = add(document.createElement('div'));
  flag.className = 'sprite flagwave';
  flag.style.left = 'calc(2% + ' + (4 * poleScale) + 'px)';
  flag.style.top = (parseFloat(pole.style.top) + 1 * poleScale) + 'px';
  flag.innerHTML = pixelSvg(vnFlagRows(19, 13, STAR_BIG), FLAG_COLORS, poleScale);

  // Tàu cá: mỗi tàu có một lá cờ nhỏ trên cột buồm (chỉ tàu lớn)
  const big = sprite(BOAT_BIG, HARBOR_COLORS, boatScale, '27%', 2, 'boat');
  const bigFlag = add(document.createElement('div'));
  bigFlag.className = 'sprite flagwave boat';
  bigFlag.style.left = 'calc(27% + ' + (15 * boatScale) + 'px)';
  bigFlag.style.top = (parseFloat(big.style.top) - 7 * boatScale) + 'px';
  bigFlag.innerHTML = pixelSvg(vnFlagRows(10, 7, STAR_SMALL), FLAG_COLORS, boatScale);
  big.style.animationDelay = bigFlag.style.animationDelay = '0s';

  sprite(BOAT_SMALL, HARBOR_COLORS, boatScale, '56%', 2, 'boat').style.animationDelay = '-1.2s';
  sprite(BASKET_BOAT, HARBOR_COLORS, boatScale, wide ? '78%' : '80%', 2, 'boat').style.animationDelay = '-2.1s';

  // Sóng nước: canvas đặt ngay mặt nước, nằm đè lên đáy tàu cho tàu "nổi" trên nước
  const waves = add(document.createElement('canvas'));
  waves.className = 'waves';
  waves.style.top = (waterY - 8) + 'px';
  waves.width = window.innerWidth;
  waves.height = 36;
  return waves;
}

// Vẽ sóng, gọi mỗi khung hình. time tăng dần theo thời gian.
function drawWaves(canvas, time) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const body = ctx.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, 'rgba(11,45,82,0.96)');
  body.addColorStop(1, 'rgba(11,45,82,0)');
  for (let x = 0; x < w; x += 6) {
    const y = 8 + Math.round(Math.sin(x * 0.045 + time) * 1.5) * 2;   // nhích từng bậc cho ra kiểu pixel
    ctx.fillStyle = body;
    ctx.fillRect(x, y, 6, h - y);
    ctx.fillStyle = 'rgba(140,225,255,0.6)';
    ctx.fillRect(x, y, 6, 2);
  }
}
