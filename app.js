// app.js — Logic của game "Khá Là Niche"
// Cách đọc: đi từ trên xuống dưới.
//   1. Cấu hình & lấy phần tử HTML
//   2. Hàm tiện ích nhỏ (chuẩn hoá chữ, xáo trộn, âm thanh...)
//   3. Hiệu ứng biển (canvas)
//   4. Chọn câu hỏi & chấm điểm
//   5. Luồng game (bắt đầu -> trả lời -> kết quả -> kết thúc)
//   6. Các màn hình (menu, kết quả, tổng kết)
// Câu hỏi nằm trong data.js; data-adapter.js ánh xạ dữ liệu vào framework này.

// ============================================================
// 1. CẤU HÌNH & LẤY PHẦN TỬ HTML
// ============================================================
const ROUND_SECONDS = 25;       // số giây cho mỗi câu
const QUESTIONS_PER_GAME = 7;   // số câu mỗi lượt
const MAX_TRIES = 2;            // được gõ tối đa 2 lần nếu đáp án chưa có trong từ điển
const MAX_QUESTION_DEPTH = 3500;
const MAX_MARKER_TRAVEL = 1600;
const QUESTION_STRIDE = 440;
const MAX_WORLD_TRAVEL = QUESTIONS_PER_GAME * (MAX_MARKER_TRAVEL + QUESTION_STRIDE);
const PET_Y = 340;              // độ cao con tép trên màn hình khi đang chơi (px)
const WATER_Y = 420;            // độ cao mặt nước trong "thế giới" (px) — phía trên là bầu trời, cảng
const GAME_CAM0 = 124;          // vị trí camera lúc bắt đầu lặn (độ sâu 0m)
const depthToTravel = depth => depth <= 0 ? 0
  : Math.round(MAX_MARKER_TRAVEL * Math.pow(depth / MAX_QUESTION_DEPTH, 0.42));

// Viết tắt cho document.getElementById
const $ = id => document.getElementById(id);

const root = $('root'), stage = $('stage'), world = $('world');
const seaCanvas = $('sea'), foreCanvas = $('fore'), floorCanvas = $('floor');
const depthEl = $('depth'), scoreEl = $('score'), dotsEl = $('dots'), countEl = $('cnt');
const pet = $('pet'), petImg = $('petimg'), blub = $('blub'), muteBtn = $('mute');
const ui = $('ui'), message = $('rej'), messageText = $('rejText');
const suggestionsEl = $('answerSuggestions'), form = $('form'), answerInput = $('answer');
const digitsEl = $('digits'), fuseEl = $('fuse'), sonarEl = $('sonar'), goBtn = $('go');
const dimEl = $('dim'), edgeEl = $('edge');
const gauge = $('gauge'), milestoneEl = $('milestone');

// Tất cả câu hỏi gom vào 1 mảng (10 câu tổng hợp + các câu theo chủ đề)
// Chủ đề cũ (data.js) + chủ đề mới (data_vn.js)
const ALL_TOPICS = [...TOPICS, ...VN_TOPICS];
const ALL_QUESTIONS = [...PROMPTS, ...ALL_TOPICS.flatMap(topic => topic.qs)];

// "Trạng thái" của game: mọi thứ thay đổi trong lúc chơi nằm ở đây
const game = {
  questions: [],        // các câu của lượt chơi này
  topicName: '',
  index: 0,             // đang ở câu số mấy (bắt đầu từ 0)
  score: 0,
  depth: 0,             // độ sâu hiện tại (mét)
  results: [],          // kết quả từng câu, dùng cho màn tổng kết
  triesLeft: MAX_TRIES,
  timeLeft: ROUND_SECONDS,
  timer: null,
  phase: 'intro',       // 'intro' | 'answering' | 'result' | 'done' | 'matchmaking'
  match: null
};
let matchSocket = null;

// ============================================================
// 2. HÀM TIỆN ÍCH
// ============================================================

// Bỏ dấu tiếng Việt, đổi chữ thường, bỏ ký tự lạ: "Bún Bò Huế!" -> "bun bo hue"
function normalize(text) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')                  // tách dấu ra khỏi chữ
    .replace(/[\u0300-\u036f]/g, '')   // xoá dấu
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')      // ký tự đặc biệt -> khoảng trắng
    .replace(/\s+/g, ' ')
    .trim();
}

// Như normalize nhưng bỏ luôn khoảng trắng: "Black Pink" và "blackpink" thành giống nhau
function squash(text) {
  return normalize(text).replace(/ /g, '');
}

// Giữ nguyên dấu nhưng bỏ khoảng trắng/ký tự lạ: "Dế Mèn" -> "dếmèn"
// (dùng để phân biệt "dế" và "dê" khi người chơi có gõ dấu)
function keepAccents(text) {
  return (text || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '');
}

// Chặn người chơi gõ thẻ HTML (vd <b>) làm hỏng trang
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Xáo trộn mảng (thuật toán Fisher-Yates), trả về mảng mới
function shuffle(list) {
  const result = list.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Chạy lại 1 animation CSS từ đầu (xoá class -> ép trình duyệt tính lại -> thêm class)
function restartAnimation(element, className) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

// ---------- Âm thanh bíp bíp kiểu retro ----------
let audioCtx = null;
let muted = false;
const backgroundMusic = new Audio('tan.mp3');
backgroundMusic.loop = true;
backgroundMusic.preload = 'none';
backgroundMusic.volume = 0.22;

function playBackgroundMusic() {
  if (muted || !backgroundMusic.paused) return;
  backgroundMusic.play().catch(error => {
    if (error.name !== 'AbortError') {
      console.error('Không thể phát nhạc nền:', error);
    }
  });
}

document.addEventListener('pointerdown', playBackgroundMusic, { once: true });
document.addEventListener('keydown', playBackgroundMusic, { once: true });
playBackgroundMusic();

function beep(freq, duration = 0.09, type = 'square', volume = 0.06) {
  if (muted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    // Trình duyệt không cho phát âm thanh thì bỏ qua, game vẫn chạy
  }
}

function updateMuteIcon() {
  const speaker = '<path d="M11 5L6 9H2v6h4l5 4V5z"/>';
  const waves = muted
    ? '<path d="M23 9l-6 6M17 9l6 6"/>'
    : '<path d="M15.5 8.5a5 5 0 010 7M19 5a9 9 0 010 14"/>';
  muteBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${speaker}${waves}</svg>`;
}
muteBtn.onclick = () => {
  muted = !muted;
  updateMuteIcon();
  if (muted) backgroundMusic.pause();
  else playBackgroundMusic();
  beep(520, 0.07);
};
updateMuteIcon();

// ============================================================
// 3. HIỆU ỨNG BIỂN
// ============================================================

// Con tép pixel (vẽ bằng SVG, nhúng thẳng vào code nên không cần file ảnh)
petImg.src = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18" shape-rendering="crispEdges">' +
  '<rect x="6" y="4" width="5" height="1" fill="#b3264f"/>' +
  '<rect x="5" y="5" width="6" height="1" fill="#ff5d8f"/>' +
  '<rect x="4" y="6" width="8" height="3" fill="#ff9fbd"/>' +
  '<rect x="12" y="7" width="1" height="1" fill="#fff"/>' +
  '<rect x="12" y="8" width="1" height="1" fill="#0b1526"/>' +
  '<rect x="4" y="9" width="7" height="2" fill="#ff5d8f"/>' +
  '<rect x="5" y="11" width="3" height="3" fill="#ff9fbd"/>' +
  '<rect x="7" y="14" width="3" height="1" fill="#b3264f"/>' +
  '</svg>'
);

// Tiêu đề: tách từng chữ thành <span> để mỗi chữ nhấp nhô lệch nhau
'Khá Là Niche'.split('').forEach((letter, i) => {
  const span = document.createElement('span');
  if (letter === ' ') {
    span.className = 'sp';
  } else {
    span.textContent = letter;
    span.style.animationDelay = (i * 0.08) + 's';
  }
  $('title').appendChild(span);
});

// Con tép có 3 vị trí: false = đứng yên, true = lặn xuống (xoay đầu), 'low' = chìm thấp (không xoay)
function placePet(mode) {
  const x = Math.min(window.innerWidth * 0.72, window.innerWidth - 90);
  const idleY = game.phase === 'intro' ? Math.min(500, window.innerHeight * 0.52) : PET_Y;
  let transform = `translate(${x}px, ${idleY}px)`;
  if (mode === true) transform = `translate(${x}px, ${PET_Y + 120}px) rotate(68deg) scale(1.1)`;
  if (mode === 'low') transform = `translate(${x}px, ${PET_Y + 120}px)`;
  pet.style.transform = transform;
}
placePet(false);

// Bấm vào con tép cho vui
pet.onclick = () => {
  beep(680, 0.06, 'triangle');
  restartAnimation(petImg, 'roll');
  const lines = ['tép tép!', 'lặn sâu đi!', 'niche quá!', 'blub blub!', 'đáy vực kìa!'];
  blub.textContent = lines[Math.floor(Math.random() * lines.length)];
  restartAnimation(blub, 'show');
};

// Đáy biển: vẽ 1 lần bằng canvas nhỏ rồi để CSS phóng to
(function drawSeabed() {
  const ctx = floorCanvas.getContext('2d');
  ctx.fillStyle = '#071021';
  ctx.fillRect(0, 0, 240, 150);
  for (let x = 0; x < 240; x += 4) {
    const h = 24 + Math.sin(x * 0.08) * 10 + (x % 12 === 0 ? 6 : 0);
    ctx.fillStyle = '#0d1c36';
    ctx.fillRect(x, 150 - h, 4, h);
  }
})();

// Các vạch mốc độ sâu trên biển (PHÙ DU 500m ... TÉP TỶ 7000m)
// Vạch nằm đúng độ cao con tép khi bạn lặn tới độ sâu đó
let markerBaseY = GAME_CAM0 + PET_Y + 36;
const tierLines = TIERS.map(tier => {
  const el = document.createElement('div');
  el.className = 'tierline';
  el.style.top = (markerBaseY + depthToTravel(tier.zone)) + 'px';
  el.style.setProperty('--tc', tier.color);
  el.innerHTML = `<div class="tag"><span>${tierIcon(tier.key, 2)} ${tier.zone}m · ${tier.name}</span></div>`;
  world.appendChild(el);
  return { el, zone: tier.zone };
});

// Thước đo độ sâu bên phải màn hình: vạch màu = cột mốc, chấm hồng = con tép
gauge.innerHTML = '<div class="rail"></div>' +
  TIERS.map(t => `<i class="tick" style="top:${depthToTravel(t.zone) / MAX_MARKER_TRAVEL * 100}%;--tc:${t.color}"></i>`).join('') +
  '<div class="dot"></div>';
const gaugeDot = gauge.querySelector('.dot');
const gaugeTicks = gauge.querySelectorAll('.tick');

let announced = 0;   // đã thông báo bao nhiêu cột mốc (để mỗi mốc chỉ báo 1 lần)

// Cập nhật theo độ sâu hiện tại: vạch nào đã lặn qua thì sáng lên.
// announce = true: khi vừa vượt qua một mốc thì hiện thông báo.
function updateTierLines(depth, announce) {
  tierLines.forEach((line, i) => {
    const passed = depth >= line.zone;
    line.el.classList.toggle('passed', passed);
    gaugeTicks[i].classList.toggle('passed', passed);
    if (passed && announce && i >= announced) {
      announced = i + 1;
      showMilestone(TIERS[i]);
    }
  });
  gaugeDot.style.top = Math.min(100, depthToTravel(depth) / MAX_MARKER_TRAVEL * 100) + '%';
}

function resetTierLines() {
  markerBaseY = targetY + PET_Y + 36;
  tierLines.forEach(line => {
    line.el.style.top = `${markerBaseY + depthToTravel(line.zone)}px`;
    line.el.classList.remove('passed');
  });
  milestoneEl.classList.remove('show');
  milestoneEl.replaceChildren();
  announced = 0;
  updateTierLines(0);
}

// Thông báo nhỏ "đã vượt mốc 1000m · KHÔN LỎI"
function showMilestone(tier) {
  milestoneEl.style.setProperty('--mc', tier.color);
  milestoneEl.innerHTML = `${tierIcon(tier.key, 3)}<span>${tier.zone}m · ${tier.name}</span>`;
  restartAnimation(milestoneEl, 'show');
  beep(500 + tier.zone / 20, 0.12, 'triangle', 0.07);
}

// Cảnh cảng biển ở trang chủ: tàu cá, cột cờ Việt Nam, sóng... (xem pixel.js)
const wavesCanvas = buildHarbor(world, WATER_Y);

function createDepthFlora() {
  const garden = document.createElement('div');
  garden.className = 'reef-life';
  const layouts = [
    { plants: 7, coral: 4, fish: 3 },
    { plants: 5, coral: 6, fish: 4 },
    { plants: 8, coral: 3, fish: 2 },
    { plants: 6, coral: 5, fish: 4 },
    { plants: 4, coral: 7, fish: 3 },
    { plants: 7, coral: 4, fish: 2 },
    { plants: 5, coral: 5, fish: 4 }
  ];

  layouts.forEach((layout, zone) => {
    const patch = document.createElement('div');
    patch.className = `reef-zone reef-zone-${zone % 4}`;
    const travel = (zone + 0.5) * MAX_WORLD_TRAVEL / layouts.length;
    patch.style.top = `${GAME_CAM0 + travel + PET_Y + 120}px`;
    patch.innerHTML = '<div class="sand-ridge"></div>';

    for (let i = 0; i < layout.plants; i++) {
      const kelp = document.createElement('i');
      kelp.className = 'kelp';
      kelp.style.left = `${4 + ((i * 37 + zone * 17) % 92)}%`;
      kelp.style.setProperty('--height', `${42 + ((i * 19 + zone * 13) % 75)}px`);
      kelp.style.setProperty('--sway', `${2.4 + (i % 4) * 0.55}s`);
      kelp.innerHTML = '<b></b><b></b><b></b><b></b>';
      patch.appendChild(kelp);
    }

    for (let i = 0; i < layout.coral; i++) {
      const coral = document.createElement('i');
      coral.className = `coral coral-${(i + zone) % 4}`;
      coral.style.left = `${7 + ((i * 29 + zone * 11) % 86)}%`;
      coral.style.setProperty('--coral-scale', `${0.55 + ((i + zone) % 5) * 0.16}`);
      patch.appendChild(coral);
    }

    for (let i = 0; i < layout.fish; i++) {
      const fish = document.createElement('i');
      fish.className = 'reef-fish';
      fish.style.left = `${10 + ((i * 31 + zone * 23) % 78)}%`;
      fish.style.top = `${48 + ((i * 17 + zone * 13) % 185)}px`;
      fish.style.setProperty('--swim-time', `${7 + (i % 5) * 2}s`);
      fish.style.setProperty('--swim-delay', `${-i * 1.7}s`);
      patch.appendChild(fish);
    }

    garden.appendChild(patch);
  });

  world.appendChild(garden);
}
createDepthFlora();

// Vẽ nước biển + rong + bong bóng, chạy liên tục ~60 lần/giây
const seaCtx = seaCanvas.getContext('2d');
const foreCtx = foreCanvas.getContext('2d');
const bubbles = Array.from({ length: 45 }, () => ({
  x: Math.random(), y: Math.random(), size: 2 + Math.random() * 3, speed: 0.0004 + Math.random() * 0.001
}));
const seaFish = Array.from({ length: 14 }, (_, i) => ({
  x: Math.random(), y: 0.18 + Math.random() * 0.72,
  direction: i % 2 ? 1 : -1, speed: 0.00012 + Math.random() * 0.00016,
  size: 2 + (i % 3), phase: Math.random() * Math.PI * 2
}));

let cameraY = 0;   // vị trí "camera" hiện tại (px)
let targetY = 0;   // vị trí camera muốn tới -> camera trượt dần cho mượt
let diving = false;        // đang lặn? (để vẽ vệt bong bóng sau con tép)
const trail = [];          // các bong bóng của vệt bọt

function resizeCanvas() {
  seaCanvas.width = foreCanvas.width = wavesCanvas.width = window.innerWidth;
  seaCanvas.height = foreCanvas.height = window.innerHeight;
  placePet(game.phase === 'result' ? 'low' : false);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Trộn 2 màu theo tỉ lệ t (0 = màu a, 1 = màu b)
function mixColor(a, b, t) {
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function drawFrame() {
  // Camera trượt dần tới đích. "speed" càng lớn = đang lặn càng nhanh
  const speed = targetY - cameraY;
  cameraY += speed * 0.15;
  world.style.transform = `translateY(${-cameraY}px)`;

  const w = seaCanvas.width, h = seaCanvas.height;
  const depthRatio = Math.min(1, Math.max(0, (cameraY - GAME_CAM0) / MAX_WORLD_TRAVEL));

  // Nước càng sâu càng tối
  const gradient = seaCtx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, mixColor([11, 45, 82], [2, 6, 15], depthRatio));
  gradient.addColorStop(1, '#02050c');
  seaCtx.fillStyle = gradient;
  seaCtx.fillRect(0, 0, w, h);

  foreCtx.clearRect(0, 0, w, h);
  const time = performance.now() * 0.002;
  const fast = Math.min(1, Math.abs(speed) / 60);
  const inWater = game.phase === 'answering' || game.phase === 'result';

  if (inWater && depthRatio < 0.82) {
    foreCtx.save();
    foreCtx.globalCompositeOperation = 'screen';
    foreCtx.globalAlpha = (1 - depthRatio / 0.82) * (diving ? 0.62 : 0.4);
    foreCtx.filter = `blur(${Math.max(12, w * 0.025)}px)`;
    for (let i = 0; i < 3; i++) {
      const x = w * (0.18 + i * 0.32) + Math.sin(time * 0.18 + i) * 28;
      const beam = foreCtx.createLinearGradient(0, 0, 0, h * 0.72);
      beam.addColorStop(0, 'rgba(126, 201, 230, 0)');
      beam.addColorStop(0.18, 'rgba(126, 201, 230, 0.18)');
      beam.addColorStop(0.68, 'rgba(91, 166, 201, 0.10)');
      beam.addColorStop(1, 'rgba(91, 166, 201, 0)');
      foreCtx.fillStyle = beam;
      foreCtx.beginPath();
      foreCtx.moveTo(x - 3, 0);
      foreCtx.lineTo(x + 3, 0);
      foreCtx.lineTo(x + 62, h * 0.72);
      foreCtx.lineTo(x - 54, h * 0.72);
      foreCtx.closePath();
      foreCtx.fill();
    }
    foreCtx.restore();
  }

  // Sóng ở mặt nước (chỉ vẽ khi mặt nước còn nhìn thấy)
  if (cameraY < WATER_Y + 60) drawWaves(wavesCanvas, time);

  // Rong rêu đung đưa 2 bên mép
  const weeds = [
    { x: 18, h: 110, color: '#154c46' }, { x: 34, h: 75, color: '#1f6e62' },
    { x: w - 22, h: 120, color: '#154c46' }, { x: w - 38, h: 85, color: '#1f6e62' }
  ];
  weeds.forEach(weed => {
    foreCtx.fillStyle = weed.color;
    for (let y = 0; y < weed.h; y += 6) {
      const sway = Math.sin(time + y * 0.06) * (y * 0.08);
      foreCtx.fillRect(Math.floor(weed.x + sway), h - y - 6, 5, 6);
    }
  });

  // Lặn nhanh: những vệt nước chạy ngược lên trên
  if (fast > 0.05) {
    foreCtx.fillStyle = `rgba(190,235,255,${0.28 * fast})`;
    for (let i = 0; i < 18; i++) {
      foreCtx.fillRect(Math.floor(Math.random() * w), Math.floor(Math.random() * h), 2, 20 + Math.random() * 60);
    }
  }

  // Bong bóng nổi lên (nổi nhanh hơn khi đang lặn)
  foreCtx.fillStyle = depthRatio > 0.5 ? 'rgba(157,123,255,0.45)' : 'rgba(77,227,255,0.35)';
  bubbles.forEach(b => {
    b.y -= b.speed * (1 + fast * 25);
    if (b.y < -0.02) { b.y = 1.02; b.x = Math.random(); }
    foreCtx.fillRect(Math.floor(b.x * w), Math.floor(b.y * h), Math.ceil(b.size), Math.ceil(b.size));
  });

  if (inWater) {
    seaFish.forEach(fish => {
      fish.x += fish.direction * (fish.speed + fast * 0.0025);
      if (fish.x > 1.04 || fish.x < -0.04) fish.direction *= -1;
      fish.y -= 0.00008 + fast * 0.004;
      if (fish.y < 0.12) fish.y = 0.96;

      const size = fish.size;
      const x = Math.round(fish.x * w);
      const y = Math.round(fish.y * h + Math.sin(time + fish.phase) * 3);
      const bodyWidth = size * 4;
      foreCtx.globalAlpha = 0.72 - depthRatio * 0.3;
      foreCtx.fillStyle = depthRatio > 0.68 ? '#9187b7' : depthRatio > 0.32 ? '#559eb5' : '#68c6d3';
      foreCtx.fillRect(x, y, bodyWidth, size * 2);
      foreCtx.fillRect(fish.direction > 0 ? x - size * 2 : x + bodyWidth, y + size / 2, size * 2, size);
      foreCtx.fillStyle = '#d8f8ed';
      foreCtx.fillRect(fish.direction > 0 ? x + bodyWidth - size : x + size, y, size, size);
    });
    foreCtx.globalAlpha = 1;
  }

  // Vệt bọt phía sau con tép khi đang lặn
  if (diving) {
    const petX = Math.min(w * 0.72, w - 90) + 36;
    const petY = PET_Y + 120 + 30;
    for (let i = 0; i < 2; i++) {
      trail.push({ x: petX + (Math.random() - 0.5) * 24, y: petY + i * 8, size: 3 + Math.random() * 5, life: 1 });
    }
  }
  for (let i = trail.length - 1; i >= 0; i--) {
    const p = trail[i];
    p.y -= 2.2;
    p.life -= 0.025;
    if (p.life <= 0) { trail.splice(i, 1); continue; }
    foreCtx.fillStyle = `rgba(200,245,255,${p.life * 0.7})`;
    foreCtx.fillRect(Math.floor(p.x), Math.floor(p.y), Math.ceil(p.size), Math.ceil(p.size));
  }

  requestAnimationFrame(drawFrame);
}
requestAnimationFrame(drawFrame);

// ============================================================
// 4. CHỌN CÂU HỎI & CHẤM ĐIỂM
// ============================================================

// Câu hỏi "hôm nay": ai chơi cùng ngày cũng nhận cùng 7 câu (giống Krillion).
// Cách làm: đổi ngày thành 1 con số, rồi dựa vào đó chọn câu.
function getDailyQuestions() {
  // Đổi "bây giờ" sang giờ Việt Nam (UTC+7) rồi lấy số ngày kể từ 1/1/1970
  const vietnamNow = Date.now() + 7 * 60 * 60 * 1000;
  const dayNumber = Math.floor(vietnamNow / 86400000);
  const list = [];
  for (let i = 0; i < QUESTIONS_PER_GAME; i++) {
    // Nhảy cóc mỗi lần 7 câu để các chủ đề trộn đều, không bị 7 câu cùng chủ đề
    list.push(ALL_QUESTIONS[(dayNumber * 5 + i * 7) % ALL_QUESTIONS.length]);
  }
  return list;
}

// Câu hỏi ngẫu nhiên, cố gắng không lặp lại câu đã gặp (nhớ bằng localStorage)
const SEEN_KEY = 'kln_seen_questions';

function loadSeen() {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || []; }
  catch (e) { return []; }
}

function pickRandomQuestions() {
  let seen = loadSeen();
  let fresh = ALL_QUESTIONS.filter(q => !seen.includes(q.q));
  if (fresh.length < QUESTIONS_PER_GAME) {   // hết câu mới thì làm lại từ đầu
    seen = [];
    fresh = ALL_QUESTIONS;
  }
  const picked = shuffle(fresh).slice(0, QUESTIONS_PER_GAME);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen.concat(picked.map(q => q.q)))); }
  catch (e) { /* không lưu được cũng không sao */ }
  return picked;
}

// Tìm đáp án người chơi gõ trong từ điển của câu hỏi.
// Trả về { tier, canonical } nếu có, hoặc null nếu không có.
// Thử 2 lượt: lượt 1 so đúng cả dấu (phân biệt "dế" / "dê"), lượt 2 bỏ hết dấu cho dễ tính.
function findAnswer(question, typedText) {
  const exactMatches = findMatches(question, typedText, keepAccents);
  if (exactMatches.length) return exactMatches[0];

  const looseMatches = findMatches(question, typedText, squash);
  const identities = new Set(looseMatches.map(answerIdentity));
  return identities.size === 1 ? looseMatches[0] : null;
}

function hasAmbiguousAnswer(question, typedText) {
  if (findMatches(question, typedText, keepAccents).length) return false;
  return new Set(findMatches(question, typedText, squash).map(answerIdentity)).size > 1;
}

function answerIdentity(answer) {
  return `${answer.tier.key}|${keepAccents(answer.canonical)}`;
}

function findMatches(question, typedText, simplify) {
  const typed = simplify(typedText);
  if (!typed) return [];

  // Một vài cách "hiểu" câu người chơi gõ: giữ nguyên / bỏ tiền tố / thêm tiền tố
  // Ví dụ câu "Kể tên một bộ phim Việt" có x = "phim": gõ "phim Mai" hay "Mai" đều tính
  const candidates = new Set([typed]);
  const prefixes = (question.x || '').split('|').map(simplify).filter(Boolean);
  prefixes.forEach(prefix => {
    if (typed.startsWith(prefix) && typed.length > prefix.length) candidates.add(typed.slice(prefix.length));
    candidates.add(prefix + typed);
  });

  const matches = new Map();
  for (const tier of TIERS) {
    const list = question[tier.code];
    if (!list) continue;
    for (const group of list.split(',')) {
      const names = group.split('=').map(s => s.trim()).filter(Boolean);   // "Facebook=fb" -> ["Facebook","fb"]
      const simplified = names.map(simplify);
      if ([...candidates].some(candidate => simplified.includes(candidate))) {
        const answer = { tier, canonical: names[0] };
        matches.set(answerIdentity(answer), answer);
      }
    }
  }
  return [...matches.values()];
}

// Lấy vài đáp án mẫu của 1 mức để người chơi biết "hiếm" trông thế nào
function sampleAnswers(question, tier) {
  return (question[tier.code] || '')
    .split(',')
    .map(group => group.split('=')[0].trim())
    .filter(Boolean)
    .slice(0, 3);
}

function findAnswerSuggestions(question, raw) {
  const input = normalize(raw);
  if (input.length < 4) return [];

  const aliases = new Map();
  for (const tier of TIERS) {
    for (const group of (question[tier.code] || '').split(',')) {
      const [canonical, ...alternates] = group.split('=').map(value => value.trim()).filter(Boolean);
      if (!canonical) continue;
      for (const label of [canonical, ...alternates]) {
        const key = normalize(label);
        if (key.length < 4) continue;
        if (!aliases.has(key)) aliases.set(key, { canonical, label });
        else if (aliases.get(key).canonical !== canonical) aliases.get(key).canonical = null;
      }
    }
  }

  if (aliases.has(input)) return [];

  const prefixes = new Map();
  for (const [candidate, answer] of aliases) {
    if (answer.canonical && candidate.startsWith(input)) {
      prefixes.set(answer.canonical, answer.label);
    }
  }
  if (prefixes.size) return [...prefixes.values()].slice(0, 3);

  function editDistance(left, right) {
    let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
    for (let i = 1; i <= left.length; i++) {
      const current = [i];
      for (let j = 1; j <= right.length; j++) {
        current[j] = Math.min(
          current[j - 1] + 1,
          previous[j] + 1,
          previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1)
        );
      }
      previous = current;
    }
    return previous[right.length];
  }

  const nearMatches = [];
  for (const [candidate, answer] of aliases) {
    if (!answer.canonical) continue;
    const maxDistance = Math.min(3, Math.max(1, Math.floor(Math.max(input.length, candidate.length) * 0.18)));
    if (Math.abs(input.length - candidate.length) > maxDistance) continue;
    const distance = editDistance(input, candidate);
    if (distance <= maxDistance) nearMatches.push({ ...answer, distance });
  }
  nearMatches.sort((a, b) => a.distance - b.distance);
  return [...new Map(nearMatches.map(answer => [answer.canonical, answer.label])).values()].slice(0, 3);
}

// ============================================================
// 5. LUỒNG GAME
// ============================================================
function setPhase(phase) {
  game.phase = phase;
  root.dataset.phase = phase;   // CSS dựa vào data-phase để ẩn/hiện các phần giao diện
}

function currentQuestion() {
  return game.questions[game.index];
}

function startGame(questions, topicName, match = null) {
  if (game.match?.socket && game.match.socket !== match?.socket) closeMatchConnection();
  beep(440, 0.08);
  game.questions = questions;
  game.topicName = topicName;
  game.match = match;
  game.index = 0;
  game.score = 0;
  game.depth = 0;
  game.results = [];
  scoreEl.textContent = '0';
  depthEl.textContent = '0m';
  announced = 0;
  updateTierLines(0);
  targetY = GAME_CAM0;        // camera hạ xuống mặt nước, bắt đầu lặn
  pet.classList.remove('gold');
  petImg.className = '';
  placePet(false);
  ui.innerHTML = '';
  nextQuestion();
}

function renderDots() {
  dotsEl.innerHTML = game.questions.map((_, i) => {
    const cls = i < game.index ? 'ok' : i === game.index ? 'cur' : '';
    return `<i class="${cls}"></i>`;
  }).join('');
  countEl.textContent = `${Math.min(game.index + 1, game.questions.length)} / ${game.questions.length}`;
}

function nextQuestion() {
  if (game.index >= game.questions.length) {
    showDone();
    return;
  }
  setPhase('answering');
  if (game.index > 0) targetY += QUESTION_STRIDE;
  resetTierLines();
  renderDots();
  showMessage('');
  clearAnswerSuggestions();
  answerInput.value = '';
  goBtn.disabled = false;
  game.triesLeft = MAX_TRIES;
  placePet(false);

  const q = currentQuestion();
  ui.innerHTML = `
    <div class="card px" style="top:110px;position:fixed;z-index:9">
      <div class="rnd">CÂU ${game.index + 1} / ${game.questions.length} · ${escapeHtml(game.topicName)}</div>
      <div class="prompt">${escapeHtml(q.q)}</div>
      <div class="hint">Gõ một đáp án tiếng Việt rồi nhấn LẶN</div>
    </div>
  `;

  startTimer();
  setTimeout(() => answerInput.focus(), 80);
}

// ---------- Đồng hồ đếm ngược ----------
function startTimer() {
  game.timeLeft = ROUND_SECONDS;
  updateTimerUI();
  clearInterval(game.timer);
  game.timer = setInterval(() => {
    game.timeLeft--;
    updateTimerUI();
    if (game.timeLeft <= 5 && game.timeLeft > 0) beep(320, 0.05);
    if (game.timeLeft <= 0) finishQuestion('', null);   // hết giờ = không có đáp án
  }, 1000);
}

function updateTimerUI() {
  digitsEl.textContent = game.timeLeft;
  fuseEl.style.transform = `scaleX(${Math.max(0, game.timeLeft / ROUND_SECONDS)})`;
  const hot = game.timeLeft <= 5;      // 5 giây cuối: đổi màu hồng + viền nhấp nháy
  sonarEl.classList.toggle('hot', hot);
  edgeEl.classList.toggle('on', hot);
}

// Dòng thông báo nhỏ phía trên ô nhập (lắc nhẹ cho dễ thấy)
function showMessage(text) {
  messageText.textContent = text;
  if (text) restartAnimation(message, 'go2');
}

// ---------- Người chơi bấm LẶN ----------
function submitAnswer() {
  if (game.phase !== 'answering') return;

  const typed = answerInput.value.trim();
  if (!typed) {
    showMessage('Bạn chưa gõ đáp án!');
    beep(200, 0.08);
    return;
  }

  const found = findAnswer(currentQuestion(), typed);

  // Chưa có trong từ điển nhưng còn lượt thử -> cho gõ lại, không bị tính là trượt
  if (!found && game.triesLeft > 1) {
    game.triesLeft--;
    const message = hasAmbiguousAnswer(currentQuestion(), typed)
      ? 'Đáp án trùng khi bỏ dấu — hãy thêm dấu tiếng Việt để chấm đúng.'
      : 'Chưa có trong từ điển — thử đáp án khác!';
    showMessage(`${message} (còn ${game.triesLeft} lần)`);
    beep(200, 0.08);
    answerInput.select();
    return;
  }

  finishQuestion(typed, found);
}

form.addEventListener('submit', event => {
  event.preventDefault();   // không cho form tải lại trang
  submitAnswer();
});

answerInput.addEventListener('input', () => {
  if (game.phase !== 'answering') return;
  showMessage('');
  const typed = answerInput.value.trim();
  if (!typed || findAnswer(currentQuestion(), typed)) {
    clearAnswerSuggestions();
    return;
  }
  if (hasAmbiguousAnswer(currentQuestion(), typed)) {
    showMessage('Đáp án trùng khi bỏ dấu — hãy thêm dấu tiếng Việt.');
    clearAnswerSuggestions();
    return;
  }
  showAnswerSuggestions(currentQuestion(), typed);
});

function clearAnswerSuggestions() {
  suggestionsEl.replaceChildren();
}

function showAnswerSuggestions(question, raw) {
  suggestionsEl.replaceChildren();
  for (const suggestion of findAnswerSuggestions(question, raw)) {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'answer-suggestion';
    option.textContent = `Có phải ý bạn là “${suggestion}” không?`;
    option.addEventListener('click', () => {
      answerInput.value = suggestion;
      answerInput.dispatchEvent(new Event('input', { bubbles: true }));
      answerInput.focus();
    });
    suggestionsEl.appendChild(option);
  }
}

// Xong 1 câu: tính điểm, cho con tép lặn xuống, rồi hiện kết quả
function finishQuestion(typed, found) {
  if (game.phase !== 'answering') return;   // tránh chạy 2 lần (vd bấm LẶN đúng lúc hết giờ)
  clearInterval(game.timer);
  setPhase('result');
  showMessage('');
  clearAnswerSuggestions();
  edgeEl.classList.remove('on');
  sonarEl.classList.remove('hot');
  goBtn.disabled = true;
  answerInput.blur();

  const q = currentQuestion();
  const tier = found ? found.tier : MISS_TIER;
  const canonical = found ? found.canonical : null;
  const isMiss = !found;

  const oldDepth = game.depth;
  game.score += tier.pts;
  game.depth += tier.meters;
  game.results.push({ question: q.q, typed: typed || '(Hết giờ)', canonical: canonical, tier: tier });

  // Ẩn thẻ câu hỏi
  const card = ui.querySelector('.card');
  if (card) card.classList.add('gone');

  if (isMiss) {
    petImg.classList.add('sad');
  } else {
    placePet(true);                               // con tép chúi đầu lặn xuống
    diving = true;                                // bắt đầu vẽ vệt bọt
  }

  // Số độ sâu chạy từ cũ -> mới, xong thì hiện bảng kết quả
  // Lặn càng sâu (điểm càng cao) thì animation càng dài
  const duration = isMiss ? 350 : 700 + tier.meters * 1.1;
  animateDepth(oldDepth, game.depth, isMiss ? 0 : tier.meters, duration, () => {
    diving = false;
    showResult(q, typed, tier, canonical, isMiss);
  });
}

function animateDepth(from, to, meters, duration, onDone) {
  const startTime = performance.now();
  const startTarget = targetY;
  const travel = depthToTravel(meters);
  function step(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);          // chạy nhanh rồi chậm dần
    const value = Math.round(from + (to - from) * eased);
    depthEl.textContent = value + 'm';
    targetY = startTarget + travel * eased;
    updateTierLines(meters * eased, true);
    if (progress < 1) requestAnimationFrame(step);
    else onDone();
  }
  requestAnimationFrame(step);
}

// ============================================================
// 6. CÁC MÀN HÌNH
// ============================================================

// ---------- Bảng kết quả sau mỗi câu ----------
function showResult(q, typed, tier, canonical, isMiss) {
  placePet(isMiss ? 'low' : true);
  scoreEl.textContent = game.score;
  restartAnimation(scoreEl, 'slam');

  if (tier.key === 'krillion') {
    beep(880, 0.14, 'triangle', 0.08);
    pet.classList.add('gold');
    petImg.classList.add('celebrate');
    restartAnimation(stage, 'shake');
  } else if (isMiss) {
    beep(160, 0.18, 'sawtooth', 0.05);
  } else {
    beep(520 + tier.pts * 3, 0.1, 'triangle');
  }
  dimEl.classList.add('on');

  // Dòng "Bạn gõ: xxx -> tên chuẩn"
  let answerLine = typed ? `“${escapeHtml(typed)}”` : 'Hết giờ rồi!';
  if (canonical && normalize(canonical) !== normalize(typed)) {
    answerLine += ` → ${escapeHtml(canonical)}`;
  }

  // Dòng gợi ý: trượt thì cho xem đáp án phổ biến, trúng thì cho xem đáp án siêu hiếm
  let exampleLine = '';
  if (tier.key !== 'krillion') {
    const hintTier = isMiss ? TIERS[0] : TIERS[5];
    const names = sampleAnswers(q, hintTier);
    if (names.length) {
      exampleLine = `<div class="ex">Ví dụ ${hintTier.name}: ${names.map(escapeHtml).join(', ')}</div>`;
    }
  }

  const isLast = game.index + 1 >= game.questions.length;
  ui.innerHTML = `
    <div class="landed" style="top:34%;--tc:${tier.color}">
      <div class="ico" style="--tc:${tier.color}">${tierIcon(tier.key, 8)}</div>
      <div class="tn">${tier.name}</div>
      <div class="ta" style="color:var(--foam)">${answerLine}</div>
      <div class="tp" style="color:${tier.color}">${isMiss ? '0 ĐIỂM · +0m' : `+${tier.pts} ĐIỂM · +${tier.meters}m`}</div>
      <div class="ts">${tier.desc}</div>
      ${exampleLine}
    </div>
    <div class="next">
      <button class="btn" id="nextBtn" type="button">${isLast ? 'XEM KẾT QUẢ' : 'CÂU TIẾP THEO'}</button>
    </div>
  `;
  $('nextBtn').onclick = () => {
    dimEl.classList.remove('on');
    petImg.className = '';
    game.index++;
    nextQuestion();
  };
}

// ---------- Màn hình đầu ----------
function showIntro() {
  clearInterval(game.timer);
  game.timer = null;
  closeMatchConnection();
  setPhase('intro');
  game.depth = 0;
  targetY = 0;               // camera bay lên mặt nước
  resetTierLines();
  depthEl.textContent = '0m';
  scoreEl.textContent = '0';
  pet.classList.remove('gold');
  petImg.className = '';
  placePet(false);
  showMessage('');
  clearAnswerSuggestions();

  ui.innerHTML = `
    <div class="intro">
      <div class="in">
        <button class="btn begin" id="startDaily" type="button">LẶN HÔM NAY</button>
        <div class="meta">
          <button class="quiet" id="startRandom" type="button">LẶN NGẪU NHIÊN</button>
          <button class="quiet" id="pickTopic" type="button">CHỌN CHỦ ĐỀ</button>
        </div>
        <button class="puffer" id="pufferParty" type="button">
          <span class="puffer-bubble">🫧</span>
          <span class="puffer-copy"><b>PUFFER PARTY · 1V1</b><small>Ghép nhanh với người chơi khác</small></span>
          <span class="puffer-arrow">→</span>
        </button>
        <details>
          <summary>LUẬT CHƠI</summary>
          <ul>
            <li>• Mỗi câu có ${ROUND_SECONDS} giây. Gõ một đáp án rồi nhấn LẶN.</li>
            <li>• Đáp án phổ biến = Phù du (10đ). Đáp án siêu hiếm = Tép tỷ (100đ).</li>
            <li>• Đáp án càng hiếm, bạn càng lặn sâu.</li>
            <li>• Mốc đặt lại sau mỗi câu, tổng độ sâu vẫn được cộng dồn.</li>
            <li>• Thường không cần gõ dấu; nếu đáp án bị trùng, hãy thêm dấu tiếng Việt.</li>
            <li>• Đáp án chưa có trong từ điển? Bạn được thử lại 1 lần.</li>
            <li>• "Lặn hôm nay": ai chơi cùng ngày cũng nhận cùng bộ câu hỏi.</li>
          </ul>
        </details>
      </div>
    </div>
  `;
  $('startDaily').onclick = () => startGame(getDailyQuestions(), 'LẶN HÔM NAY');
  $('startRandom').onclick = () => startGame(pickRandomQuestions(), 'LẶN NGẪU NHIÊN');
  $('pickTopic').onclick = showTopicMenu;
  $('pufferParty').onclick = startQuickMatch;
}

function deterministicPick(list, count, seed) {
  let state = 2166136261;
  for (const character of String(seed)) {
    state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  }
  const random = () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const questions = list.slice();
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  return questions.slice(0, count);
}

function closeMatchConnection() {
  const socket = matchSocket;
  const match = game.match;
  matchSocket = null;
  game.match = null;
  if (!socket || socket.readyState >= WebSocket.CLOSING) return;
  if (match?.socket !== socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'cancel_queue' }));
  }
  socket.close();
}

function matchResultText(result) {
  if (!result) return '';
  const label = result.outcome === 'win' ? 'BẠN THẮNG!'
    : result.outcome === 'loss' ? 'ĐỐI THỦ THẮNG' : 'HÒA!';
  return `${label} · Bạn ${result.yourScore} — ${result.opponentScore} đối thủ`;
}

function showMatchmaking(title, detail, canCancel = true) {
  setPhase('matchmaking');
  ui.innerHTML = `
    <div class="matchmaking-screen">
      <div class="matchmaking-panel">
        <div class="matchmaking-bubble">🫧</div>
        <div class="matchmaking-kicker">PUFFER PARTY · 1V1</div>
        <h2 id="matchTitle"></h2>
        <p id="matchDetail"></p>
        ${canCancel
          ? '<button class="btn" id="cancelMatchmaking" type="button">HỦY TÌM TRẬN</button>'
          : '<button class="btn" id="backFromMatchmaking" type="button">VỀ MENU</button>'}
      </div>
    </div>
  `;
  $('matchTitle').textContent = title;
  $('matchDetail').textContent = detail;
  if (canCancel) {
    $('cancelMatchmaking').onclick = () => {
      closeMatchConnection();
      showIntro();
    };
  } else {
    $('backFromMatchmaking').onclick = showIntro;
  }
}

function startQuickMatch() {
  const url = window.KLN_MATCH_SERVER_URL;
  if (!url) {
    showMatchmaking('Máy chủ chưa được cấu hình', 'Chưa thể ghép trận. Hãy thử lại sau.', false);
    return;
  }

  showMatchmaking(
    'Đang tìm đối thủ…',
    'Giữ màn hình mở nhé. Máy chủ miễn phí có thể ngủ khi vắng người, nên lần kết nối đầu tiên đôi khi mất khoảng 50 giây.'
  );
  let socket;
  try {
    socket = new WebSocket(url);
  } catch {
    showMatchmaking('Không kết nối được', 'Máy chủ ghép trận chưa sẵn sàng. Thử lại sau nhé.', false);
    return;
  }
  matchSocket = socket;
  socket.onopen = () => {
    if (matchSocket !== socket) return;
    try {
      socket.send(JSON.stringify({ type: 'join_queue' }));
    } catch {
      matchSocket = null;
      socket.close();
      showMatchmaking('Không thể ghép trận', 'Thử kết nối lại nhé.', false);
    }
  };
  socket.onmessage = event => {
    if (matchSocket !== socket) return;
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      matchSocket = null;
      socket.close();
      showMatchmaking('Máy chủ gửi dữ liệu không hợp lệ', 'Đóng cửa sổ này rồi thử ghép trận lại nhé.', false);
      return;
    }

    if (message.type === 'queued') {
      showMatchmaking('Đang tìm đối thủ…', 'Bạn đang ở hàng chờ. Trận sẽ bắt đầu khi có người chơi khác.');
    } else if (message.type === 'matched') {
      const match = { id: message.matchId, socket, result: null, submitted: false };
      socket.onmessage = matchEvent => {
        if (game.match !== match) return;
        let update;
        try {
          update = JSON.parse(matchEvent.data);
        } catch {
          showMessage('Máy chủ gửi kết quả không hợp lệ.');
          return;
        }
        if (update.type === 'match_result') {
          match.result = update;
          const result = $('match-result');
          if (result) result.textContent = matchResultText(update);
        } else if (update.type === 'opponent_left') {
          match.opponentLeft = true;
          const result = $('match-result');
          if (result) result.textContent = 'Đối thủ đã rời trận.';
        }
      };
      socket.onclose = () => {
        if (game.match === match) {
          match.disconnected = !match.result;
          const result = $('match-result');
          if (result && !match.result) result.textContent = 'Mất kết nối với máy chủ trận đấu.';
        }
      };
      startGame(deterministicPick(ALL_QUESTIONS, QUESTIONS_PER_GAME, message.seed), 'PUFFER PARTY 1V1', match);
    } else if (message.type === 'error') {
      matchSocket = null;
      socket.close();
      showMatchmaking('Không thể ghép trận', message.message || 'Thử kết nối lại nhé.', false);
    }
  };
  socket.onerror = () => {
    if (matchSocket === socket && !game.match) {
      matchSocket = null;
      socket.close();
      showMatchmaking('Không kết nối được', 'Máy chủ đang ngoại tuyến hoặc chưa được triển khai.', false);
    }
  };
  socket.onclose = () => {
    if (matchSocket === socket && !game.match && game.phase === 'matchmaking') {
      matchSocket = null;
      showMatchmaking('Đã ngắt kết nối', 'Không thể tìm đối thủ lúc này. Hãy thử lại sau.', false);
    }
  };
}

// ---------- Menu chọn chủ đề ----------
function showTopicMenu() {
  ui.innerHTML = `
    <div class="menu">
      <div class="menu-in">
        <div class="menu-h">
          <span>CHỌN CHỦ ĐỀ</span>
          <button class="quiet" id="closeMenu" type="button">ĐÓNG</button>
        </div>
        <div class="tg">
          ${ALL_TOPICS.map((topic, i) => `
            <button class="tp2" data-index="${i}" style="--tc:${topic.c}" type="button">
              <span>${topic.e}</span>
              <b>${topic.n}</b>
              <small>${topic.qs.length} câu</small>
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;
  $('closeMenu').onclick = showIntro;
  ui.querySelectorAll('.tp2').forEach(button => {
    button.onclick = () => {
      const topic = ALL_TOPICS[Number(button.dataset.index)];
      const questions = shuffle(topic.qs).slice(0, QUESTIONS_PER_GAME);
      startGame(questions, `${topic.e} ${topic.n}`);
    };
  });
}

// ---------- Màn hình tổng kết ----------
function getVerdict() {
  const ratio = game.score / (game.questions.length * 100);   // 1 = câu nào cũng Tép tỷ
  if (ratio >= 0.6) return 'HUYỀN THOẠI ĐÁY VỰC 👑';
  if (ratio >= 0.4) return 'THỢ LẶN CỪ KHÔI 🦑';
  if (ratio >= 0.2) return 'CÁ CON HAM HỌC HỎI 🐟';
  return 'MỚI TẬP BƠI PHÙ DU 🦐';
}

function showDone() {
  setPhase('done');
  dimEl.classList.remove('on');
  const maxDepth = game.questions.length * MAX_QUESTION_DEPTH;
  if (game.match && !game.match.result && !game.match.submitted &&
      game.match.socket.readyState === WebSocket.OPEN) {
    game.match.submitted = true;
    game.match.socket.send(JSON.stringify({
      type: 'submit_result',
      matchId: game.match.id,
      score: game.score,
      depth: game.depth,
      validAnswers: game.results.filter(result => result.tier.key !== 'miss').length
    }));
  }

  ui.innerHTML = `
    <div class="done">
      <div class="di">
        <div class="dh"><b>KẾT QUẢ LẶN</b><span>${escapeHtml(game.topicName)}</span></div>
        <div class="big">${game.score}</div>
        <div class="emo">${game.results.map(r => tierIcon(r.tier.key, 3)).join('')}</div>
        <div class="ver">${getVerdict()}</div>
        ${game.match ? `<div class="match-result" id="match-result">${game.match.result ? matchResultText(game.match.result) : game.match.opponentLeft ? 'Đối thủ đã rời trận.' : game.match.disconnected ? 'Mất kết nối với máy chủ trận đấu.' : 'ĐANG CHỜ KẾT QUẢ ĐỐI THỦ…'}</div>` : ''}
        <div class="dep">ĐỘ SÂU ĐẠT ĐƯỢC: ${game.depth}m / ${maxDepth}m</div>

        <div class="sec">
          <div class="sh">CHI TIẾT TỪNG CÂU</div>
          <div class="catch">
            ${game.results.map(r => `
              <details style="--tc:${r.tier.color}">
                <summary>
                  <div>
                    <div class="qq">${escapeHtml(r.question)}</div>
                    <div class="aa">${tierIcon(r.tier.key, 2)} ${escapeHtml(r.typed)}</div>
                  </div>
                  <div class="pp">+${r.tier.pts}</div>
                </summary>
                <p>Hạng: <b>${r.tier.name}</b> (+${r.tier.meters}m). ${r.tier.desc}</p>
              </details>
            `).join('')}
          </div>
        </div>

        <div class="row">
          <button class="btn" id="playAgain" type="button">CHƠI LẠI</button>
          <button class="quiet" id="copyBtn" type="button">SAO CHÉP KẾT QUẢ</button>
          <button class="quiet" id="backHome" type="button">VỀ TRANG CHỦ</button>
        </div>
        <div class="small">Điểm tối đa: ${game.questions.length * 100} · Chúc bạn lặn ngày càng sâu!</div>
      </div>
    </div>
  `;
  $('playAgain').onclick = () => startGame(pickRandomQuestions(), 'LẶN NGẪU NHIÊN');
  $('copyBtn').onclick = copyResult;
  $('backHome').onclick = showIntro;
}

// Sao chép kết quả để dán cho bạn bè
async function copyResult() {
  const text =
    `Khá Là Niche 🌊 ${game.topicName}\n` +
    `${game.results.map(r => r.tier.emo).join('')}\n` +
    `${game.score} điểm · ${game.depth}m`;
  const button = $('copyBtn');
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'ĐÃ SAO CHÉP!';
  } catch (e) {
    window.prompt('Sao chép kết quả của bạn:', text);   // trình duyệt không cho copy tự động
  }
}

// ---------- Phím Enter ----------
// Khi đang gõ đáp án thì form tự xử lý Enter. Các màn khác: Enter = bấm nút chính.
document.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;   // isComposing: đang gõ dấu tiếng Việt
  const buttonByPhase = { intro: 'startDaily', result: 'nextBtn', done: 'playAgain' };
  const button = $(buttonByPhase[game.phase]);
  if (button && !document.querySelector('.menu')) {
    event.preventDefault();
    button.click();
  }
});

// ============================================================
// BẮT ĐẦU!
// ============================================================
showIntro();
