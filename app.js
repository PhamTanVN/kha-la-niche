(() => {
  const $ = id => document.getElementById(id);
  const TIERS = window.TIERS || {
    miss:{key:'miss',name:'TRƯỢT SÓNG',pts:0,depth:0,color:'#5d739c',emo:'🫧',sub:'Chưa trúng rồi — thử đáp án khác nhé!'},
    plankton:{key:'plankton',name:'PHÙ DU',pts:10,depth:10,color:'#8fa3c4',emo:'🦐',sub:'Đáp án phổ biến — ai cũng nghĩ ra ngay!'},
    tooclever:{key:'tooclever',name:'KHÔN LỎI',pts:15,depth:100,color:'#ff9f43',emo:'🐡',sub:'Tưởng hiếm mà hóa ra nhiều người cũng chọn!'},
    schooler:{key:'schooler',name:'THEO ĐÀN',pts:30,depth:250,color:'#4de3ff',emo:'🐟',sub:'Khá ổn, nhưng vẫn đang bơi cùng đàn cá.'},
    rare:{key:'rare',name:'HÀNG HIẾM',pts:60,depth:1000,color:'#ff5252',emo:'🐙',sub:'Ít người nhớ tới — bắt đầu thấy đáy tối!'},
    deepcut:{key:'deepcut',name:'LẶN SÂU',pts:85,depth:2500,color:'#9d7bff',emo:'🦑',sub:'Đáp án cực chất, chỉ dân sành mới biết!'},
    krillion:{key:'krillion',name:'TÉP TỶ',pts:100,depth:3500,color:'#ffd166',emo:'👑',sub:'SIÊU HIẾM! Chạm mốc 3.500 mét!'}
  };
  const root = $('root'), stage = $('stage'), world = $('world');
  const sea = $('sea'), fore = $('fore'), floorCanvas = $('floor');
  const depthEl = $('depth'), scoreEl = $('score'), dotsEl = $('dots'), cntEl = $('cnt');
  const pet = $('pet'), petImg = $('petimg'), blub = $('blub'), muteBtn = $('mute');
  const depthGauge = $('depthGauge'), milestone = $('milestone');
  const ui = $('ui'), rej = $('rej'), form = $('form'), answerInput = $('answer');
  const digits = $('digits'), fuse = $('fuse'), sonar = $('sonar'), goBtn = $('go');
  const dim = $('dim'), edge = $('edge'), crt = $('crt');

  // Pixel shrimp SVG data URI
  const SHRIMP_SVG = 'data:image/svg+xml,' + encodeURIComponent(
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
  petImg.src = SHRIMP_SVG;

  // Title letters bobbing
  const titleEl = $('title');
  'Khá Là Niche'.split('').forEach((ch, i) => {
    const s = document.createElement('span');
    if (ch === ' ') s.className = 'sp';
    else { s.textContent = ch; s.style.animationDelay = (i * 0.08) + 's'; }
    titleEl.appendChild(s);
  });

  // WebAudio retro synth
  let audioCtx = null, muted = false;
  function beep(freq, dur = 0.09, type = 'square', vol = 0.06) {
    if (muted) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, audioCtx.currentTime);
      g.gain.setValueAtTime(vol, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch {}
  }

  function updateMuteIcon() {
    muteBtn.innerHTML = muted
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M19 5a9 9 0 010 14"/></svg>';
  }
  muteBtn.onclick = () => { muted = !muted; updateMuteIcon(); if (!muted) beep(520, 0.07); };
  updateMuteIcon();

  // Vietnamese normalization
  function norm(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normExact(str) {
    return (str || '')
      .toLocaleLowerCase('vi')
      .normalize('NFC')
      .replace(/[^a-z0-9\u00c0-\u024f\u1e00-\u1eff\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buildMatcher(promptObj) {
    const exactMap = new Map();
    const looseMap = new Map();
    function addMatch(map, key, result) {
      if (!key) return;
      if (!map.has(key)) map.set(key, result);
      else if (map.get(key)?.canonical !== result.canonical) map.set(key, null);
    }
    const tiers = [
      ['p', 'plankton'], ['t', 'tooclever'], ['s', 'schooler'],
      ['r', 'rare'], ['d', 'deepcut'], ['k', 'krillion']
    ];
    for (const [k, tierKey] of tiers) {
      if (!promptObj[k]) continue;
      for (const group of promptObj[k].split(',')) {
        const aliases = group.split('=').map(s => s.trim()).filter(Boolean);
        const canonical = aliases[0];
        for (const a of aliases) {
          const result = { tier: TIERS[tierKey], canonical };
          addMatch(exactMap, normExact(a), result);
          addMatch(looseMap, norm(a), result);
        }
      }
    }
    const prefixes = (promptObj.x || '').split('|').map(s => norm(s)).filter(Boolean);
    return (raw) => {
      const exact = normExact(raw);
      if (!exact) return null;
      if (exactMap.has(exact)) return exactMap.get(exact);
      const n = norm(raw);
      if (looseMap.has(n)) return looseMap.get(n);
      for (const pre of prefixes) {
        if (n.startsWith(pre + ' ')) {
          const stripped = n.slice(pre.length + 1).trim();
          if (looseMap.has(stripped)) return looseMap.get(stripped);
        }
      }
      return null;
    };
  }

  function findAnswerSuggestions(promptObj, raw) {
    const input = norm(raw);
    if (input.length < 4) return [];

    const aliases = new Map();
    const tiers = ['p', 't', 's', 'r', 'd', 'k'];
    for (const tierKey of tiers) {
      if (!promptObj[tierKey]) continue;
      for (const group of promptObj[tierKey].split(',')) {
        const [canonical, ...alternates] = group.split('=').map(value => value.trim()).filter(Boolean);
        for (const label of [canonical, ...alternates]) {
          const key = norm(label);
          if (key.length < 4) continue;
          if (!aliases.has(key)) aliases.set(key, { canonical, label });
          else if (aliases.get(key).canonical !== canonical) aliases.get(key).canonical = null;
        }
      }
    }

    if (aliases.has(input)) return [];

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

    const prefixes = new Map();
    for (const [candidate, answer] of aliases) {
      if (!answer.canonical) continue;
      if (candidate.startsWith(input)) prefixes.set(answer.canonical, answer.label);
    }
    if (prefixes.size) return Array.from(prefixes.values()).slice(0, 3);

    const nearMatches = [];
    for (const [candidate, answer] of aliases) {
      if (!answer.canonical) continue;
      const maxDistance = Math.min(3, Math.max(1, Math.floor(Math.max(input.length, candidate.length) * 0.18)));
      if (Math.abs(input.length - candidate.length) > maxDistance) continue;
      const distance = editDistance(input, candidate);
      if (distance > maxDistance) continue;
      nearMatches.push({ ...answer, distance });
    }

    nearMatches.sort((a, b) => a.distance - b.distance);
    return [...new Map(nearMatches.map(answer => [answer.canonical, answer.label])).values()].slice(0, 3);
  }

  // Game state
  const ROUND_SEC = 25;
  const TOTAL_Q = 7;
  let state = {
    questions: [],
    topicName: 'LẶN MỖI NGÀY',
    idx: 0,
    score: 0,
    depth: 0,
    results: [],
    timer: null,
    timeLeft: ROUND_SEC,
    phase: 'intro',
    cameraY: 0,
    targetY: 0,
    markerBaseY: 0,
    match: null
  };
  let matchSocket = null;
  const MARKER_DEPTHS = [10, 100, 250, 1000, 2500, 3500];
  const QUESTION_STRIDE = 440;

  function depthToTravel(depth) {
    return Math.round(1600 * Math.pow(depth / 3500, 0.42));
  }

  const maxMarkerTravel = depthToTravel(MARKER_DEPTHS[MARKER_DEPTHS.length - 1]);
  depthGauge.innerHTML = '<div class="rail"></div>' +
    MARKER_DEPTHS.map(depth => {
      const tier = Object.values(TIERS).find(item => item.depth === depth);
      const top = depthToTravel(depth) / maxMarkerTravel * 100;
      return `<i class="tick" data-depth="${depth}" style="top:${top}%;--tc:${tier.color}"></i>`;
    }).join('') +
    '<div class="dot"></div>';
  const gaugeDot = depthGauge.querySelector('.dot');
  const gaugeTicks = depthGauge.querySelectorAll('.tick');

  function updateDiveProgress(depth) {
    const travel = depthToTravel(depth);
    gaugeDot.style.top = `${travel / maxMarkerTravel * 100}%`;
    gaugeTicks.forEach(tick => tick.classList.toggle('passed', Number(tick.dataset.depth) <= depth));
  }

  function resetDiveProgress() {
    updateDiveProgress(0);
    milestone.classList.remove('show');
    milestone.replaceChildren();
  }

  function showMilestone(tier) {
    milestone.style.setProperty('--mc', tier.color);
    milestone.replaceChildren();
    const emoji = document.createElement('span');
    emoji.textContent = tier.emo;
    const label = document.createElement('span');
    label.textContent = `${tier.depth.toLocaleString('vi-VN')}m · ${tier.name}`;
    milestone.append(emoji, label);
    milestone.classList.remove('show');
    void milestone.offsetWidth;
    milestone.classList.add('show');
  }

  // Pet shrimp position & poke
  let petX = window.innerWidth * 0.72, petY = window.innerHeight * 0.35;
  function placePet() {
    pet.style.transform = `translate(${petX}px, ${petY}px)`;
  }
  placePet();
  pet.onclick = () => {
    beep(680, 0.06, 'triangle');
    petImg.classList.remove('roll');
    void petImg.offsetWidth;
    petImg.classList.add('roll');
    const lines = ['tép tép!', 'lặn sâu đi!', 'niche quá!', 'blub blub!', 'đáy vực kìa!'];
    blub.textContent = lines[Math.floor(Math.random() * lines.length)];
    blub.classList.remove('show');
    void blub.offsetWidth;
    blub.classList.add('show');
  };

  function createVietnamScene() {
    if (document.querySelector('.vn-vista')) return;
    const vista = document.createElement('div');
    vista.className = 'vn-vista';
    vista.setAttribute('aria-hidden', 'true');
    vista.innerHTML = `
      <div class="island island-left"><i></i><i></i><i></i></div>
      <div class="island island-right"><i></i><i></i></div>
      <div class="fishing-boat boat-left">
        <i class="boat-mast"><i class="boat-flag"><b>★</b></i></i>
        <i class="boat-cabin"></i>
        <i class="boat-hull"></i>
        <i class="boat-net"></i>
      </div>
      <div class="fishing-boat boat-right">
        <i class="boat-mast"><i class="boat-flag"><b>★</b></i></i>
        <i class="boat-cabin"></i>
        <i class="boat-hull"></i>
        <i class="boat-net"></i>
      </div>
    `;
    world.appendChild(vista);
  }

  function createDepthMarkers() {
    const ruler = document.querySelector('.depth-ruler');
    if (!ruler) return;
    state.markerBaseY = state.targetY + petY;
    ruler.innerHTML = MARKER_DEPTHS.map(depth => {
      const tier = Object.values(TIERS).find(item => item.depth === depth);
      const primary = [10, 100, 250, 3500].includes(depth) ? 'primary' : 'between';
      return `<div class="depth-mark ${primary}" data-depth="${depth}" style="top:${state.markerBaseY + depthToTravel(depth)}px;--tc:${tier.color}">
        <i></i><b>${depth.toLocaleString('vi-VN')}m</b><span>${tier.name}</span>
      </div>`;
    }).join('');
  }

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
      patch.style.top = `${280 + zone * QUESTION_STRIDE}px`;
      patch.innerHTML = '<div class="sand-ridge"></div>';
      for (let i = 0; i < layout.plants; i++) {
        const kelp = document.createElement('i');
        kelp.className = 'kelp';
        kelp.style.left = `${4 + ((i * 37 + zone * 17) % 92)}%`;
        kelp.style.setProperty('--height', `${42 + ((i * 19 + zone * 13) % 75)}px`);
        kelp.style.setProperty('--sway', `${2.4 + (i % 4) * .55}s`);
        kelp.innerHTML = '<b></b><b></b><b></b><b></b>';
        patch.appendChild(kelp);
      }
      for (let i = 0; i < layout.coral; i++) {
        const coral = document.createElement('i');
        coral.className = `coral coral-${(i + zone) % 4}`;
        coral.style.left = `${7 + ((i * 29 + zone * 11) % 86)}%`;
        coral.style.setProperty('--coral-scale', `${.55 + ((i + zone) % 5) * .16}`);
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
  createVietnamScene();
  createDepthMarkers();
  createDepthFlora();

  // Canvas sea + particles
  const sCtx = sea.getContext('2d');
  const fCtx = fore.getContext('2d');
  let bubbles = Array.from({ length: 45 }, () => ({
    x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 3, sp: 0.0004 + Math.random() * 0.001
  }));
  const diveStreaks = Array.from({ length: 22 }, () => ({
    x: Math.random(),
    y: Math.random() * window.innerHeight,
    length: 18 + Math.random() * 54,
    width: 1 + Math.random()
  }));
  let divePulse = 0;

  function resize() {
    sea.width = fore.width = window.innerWidth;
    sea.height = fore.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  // Draw pixel seabed
  (function drawFloor() {
    const ctx = floorCanvas.getContext('2d');
    ctx.fillStyle = '#071021';
    ctx.fillRect(0, 0, 240, 150);
    for (let x = 0; x < 240; x += 4) {
      const h = 24 + Math.sin(x * 0.08) * 10 + (x % 12 === 0 ? 6 : 0);
      ctx.fillStyle = '#0d1c36';
      ctx.fillRect(x, 150 - h, 4, h);
    }
  })();

  function animLoop() {
    const previousCameraY = state.cameraY;
    state.cameraY += (state.targetY - state.cameraY) * 0.08;
    const cameraSpeed = Math.max(0, state.cameraY - previousCameraY);
    divePulse *= 0.9;
    world.style.transform = `translateY(${-state.cameraY}px)`;

    const w = sea.width, h = sea.height;
    const dRatio = Math.min(1, state.depth / Math.max(1, state.questions.length * 3500));
    if (state.phase === 'intro') {
      const sky = sCtx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#483047');
      sky.addColorStop(0.2, '#875067');
      sky.addColorStop(0.32, '#d37368');
      sky.addColorStop(0.385, '#f3a06f');
      sky.addColorStop(0.405, '#ffd08a');
      sky.addColorStop(0.412, '#344f5c');
      sky.addColorStop(0.43, '#173847');
      sky.addColorStop(0.6, '#0b2936');
      sky.addColorStop(1, '#050a14');
      sCtx.fillStyle = sky;
      sCtx.fillRect(0, 0, w, h);
      const horizonY = h * 0.405;
      const sunX = w * 0.5;
      const sunY = h * 0.39;
      const glow = sCtx.createRadialGradient(sunX, sunY, 0, sunX, sunY, Math.max(w, h) * 0.3);
      glow.addColorStop(0, 'rgba(255,214,145,.48)');
      glow.addColorStop(0.35, 'rgba(255,154,103,.2)');
      glow.addColorStop(1, 'rgba(255,154,103,0)');
      sCtx.fillStyle = glow;
      sCtx.fillRect(0, 0, w, horizonY);
      const sunRadius = Math.min(w * 0.105, h * 0.095);
      const sun = sCtx.createRadialGradient(sunX - sunRadius * 0.25, sunY - sunRadius * 0.3, 0, sunX, sunY, sunRadius);
      sun.addColorStop(0, '#fff3c7');
      sun.addColorStop(0.72, '#ffd18a');
      sun.addColorStop(1, '#ff9b67');
      sCtx.save();
      sCtx.beginPath();
      sCtx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
      sCtx.clip();
      sCtx.fillStyle = sun;
      sCtx.fillRect(sunX - sunRadius, sunY - sunRadius, sunRadius * 2, sunRadius * 2);
      sCtx.fillStyle = 'rgba(190,72,88,.34)';
      for (const band of [-0.3, -0.06, 0.18, 0.42]) {
        sCtx.fillRect(sunX - sunRadius, sunY + sunRadius * band, sunRadius * 2, Math.max(2, sunRadius * 0.035));
      }
      sCtx.restore();
      sCtx.fillStyle = 'rgba(255,213,147,.72)';
      sCtx.fillRect(0, Math.floor(horizonY), w, 2);
    } else {
      const g = sCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, dRatio < 0.3 ? '#08203e' : dRatio < 0.7 ? '#051226' : '#02060f');
      g.addColorStop(1, '#02050c');
      sCtx.fillStyle = g;
      sCtx.fillRect(0, 0, w, h);
    }

    fCtx.clearRect(0, 0, w, h);
    const diveSpeed = Math.min(1, Math.max(divePulse, cameraSpeed / 28));
    if (diveSpeed > 0.03) {
      fCtx.fillStyle = `rgba(190,235,255,${0.12 + diveSpeed * 0.3})`;
      for (const streak of diveStreaks) {
        streak.y -= cameraSpeed * (1.2 + diveSpeed);
        if (streak.y < -streak.length) streak.y = h + Math.random() * 100;
        fCtx.fillRect(
          Math.floor(streak.x * w),
          Math.floor(streak.y),
          Math.max(1, Math.round(streak.width * diveSpeed)),
          Math.max(2, Math.round(streak.length * diveSpeed))
        );
      }
    }
    fCtx.fillStyle = dRatio > 0.5 ? 'rgba(157,123,255,0.45)' : 'rgba(77,227,255,0.35)';
    for (const b of bubbles) {
      b.y -= b.sp;
      if (b.y < -0.02) { b.y = 1.02; b.x = Math.random(); }
      fCtx.fillRect(Math.floor(b.x * w), Math.floor(b.y * h), Math.ceil(b.r), Math.ceil(b.r));
    }
    requestAnimationFrame(animLoop);
  }
  requestAnimationFrame(animLoop);

  // Screens
  function setPhase(p) {
    state.phase = p;
    root.dataset.phase = p;
  }

  const API_PROMPTS = (window.KLN_API_DATA && window.KLN_API_DATA.prompts) || window.PROMPTS || [];
  const API_TOPICS = (window.KLN_API_DATA && window.KLN_API_DATA.topics) || window.TOPICS || [];

  function showIntro() {
    if (matchSocket && matchSocket.readyState < WebSocket.CLOSING) matchSocket.close();
    matchSocket = null;
    state.match = null;
    setPhase('intro');
    state.targetY = 0;
    let best = 0;
    try { best = Number(localStorage.getItem('kln-best-score') || 0); } catch {}
    ui.innerHTML = `
      <div class="intro">
        <div class="intro-shell">
          <button class="btn begin start-daily" id="startDaily" type="button">
            <b>THỬ THÁCH HÔM NAY</b>
            <small>7 câu · bộ câu hỏi trong ngày</small>
          </button>
          <div class="meta">
            <button class="quiet" id="freeDive" type="button">∞ LẶN TỰ DO</button>
            <button class="quiet" id="pickTopic" type="button">▦ CHỌN CHỦ ĐỀ</button>
          </div>
          <button class="party-card puffer-entry" id="pufferParty" type="button">
            <span class="puffer-bubble">🫧</span>
            <span class="puffer-copy">
              <b>PUFFER PARTY · 1V1</b>
              <small>Ghép nhanh với người chơi khác</small>
            </span>
            <span class="puffer-arrow">→</span>
          </button>
          <div class="menu-utility">
            <button class="utility-card" id="showHistory" type="button"><span>◷</span><b>LỊCH SỬ</b></button>
            <button class="utility-card" id="openRules" type="button"><span>?</span><b>LUẬT</b></button>
            <button class="utility-card" id="openAbout" type="button"><span>ⓘ</span><b>GIỚI THIỆU</b></button>
          </div>
          <div class="menu-status"><span>BEST ${best} ĐIỂM</span><span>${API_PROMPTS.length} CÂU HỎI</span></div>
        </div>
      </div>
    `;
    $('startDaily').onclick = () => {
      const today = new Date().toISOString().slice(0, 10);
      const pool = deterministicPick(API_PROMPTS, TOTAL_Q, today);
      startGame(pool, `THỬ THÁCH NGÀY ${today}`);
    };
    $('pufferParty').onclick = startQuickMatch;
    $('freeDive').onclick = () => {
      const pool = pickRandom(API_PROMPTS, TOTAL_Q);
      startGame(pool, 'LẶN TỰ DO');
    };
    $('pickTopic').onclick = showTopicMenu;
    $('showHistory').onclick = showHistory;
    $('openRules').onclick = showRules;
    $('openAbout').onclick = showAbout;
  }

  function showMatchmaking(message, detail, canCancel = true) {
    setPhase('matchmaking');
    ui.innerHTML = `
      <div class="matchmaking-screen">
        <div class="matchmaking-panel">
          <div class="matchmaking-bubble">🫧</div>
          <div class="matchmaking-kicker">PUFFER PARTY · 1V1</div>
          <h2 id="matchTitle"></h2>
          <p id="matchDetail"></p>
          ${canCancel ? '<button class="btn" id="cancelMatchmaking">HỦY TÌM TRẬN</button>' : '<button class="btn" id="backFromMatchmaking">VỀ MENU</button>'}
        </div>
      </div>
    `;
    $('matchTitle').textContent = message;
    $('matchDetail').textContent = detail;
    if (canCancel) {
      $('cancelMatchmaking').onclick = () => {
        if (matchSocket?.readyState === WebSocket.OPEN) {
          matchSocket.send(JSON.stringify({ type: 'cancel_queue' }));
        }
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

    showMatchmaking('Đang tìm đối thủ…', 'Giữ màn hình mở nhé. Máy chủ miễn phí có thể ngủ khi vắng người, nên lần kết nối đầu tiên đôi khi mất khoảng 50 giây.', true);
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
      socket.send(JSON.stringify({ type: 'join_queue' }));
    };
    socket.onmessage = event => {
      if (matchSocket !== socket) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        showMatchmaking('Máy chủ gửi dữ liệu không hợp lệ', 'Đóng cửa sổ này rồi thử ghép trận lại nhé.', false);
        matchSocket = null;
        socket.close();
        return;
      }
      if (message.type === 'queued') {
        showMatchmaking('Đang tìm đối thủ…', 'Bạn đang ở hàng chờ. Trận sẽ bắt đầu khi có người chơi khác.', true);
      } else if (message.type === 'matched') {
        const match = { id: message.matchId, socket, result: null };
        state.match = match;
        socket.onmessage = matchEvent => {
          if (state.match !== match) return;
          let update;
          try {
            update = JSON.parse(matchEvent.data);
          } catch {
            return;
          }
          if (update.type === 'match_result') {
            match.result = update;
            const result = document.getElementById('match-result');
            if (result) {
              const label = update.outcome === 'win' ? 'BẠN THẮNG!' : update.outcome === 'loss' ? 'ĐỐI THỦ THẮNG' : 'HÒA!';
              result.textContent = `${label} · Bạn ${update.yourScore} — ${update.opponentScore} đối thủ`;
            }
          } else if (update.type === 'opponent_left') {
            const result = document.getElementById('match-result');
            if (result) result.textContent = 'Đối thủ đã rời trận.';
          }
        };
        socket.onclose = () => {
          if (state.match === match) {
            const result = document.getElementById('match-result');
            if (result && !match.result) result.textContent = 'Mất kết nối với máy chủ trận đấu.';
          }
        };
        startGame(deterministicPick(API_PROMPTS, TOTAL_Q, message.seed), 'PUFFER PARTY 1V1', match);
      } else if (message.type === 'error') {
        showMatchmaking('Không thể ghép trận', message.message || 'Thử kết nối lại nhé.', false);
        matchSocket = null;
        socket.close();
      }
    };
    socket.onerror = () => {
      if (matchSocket === socket && !state.match) {
        showMatchmaking('Không kết nối được', 'Máy chủ đang ngoại tuyến hoặc chưa được triển khai.', false);
        matchSocket = null;
      }
    };
    socket.onclose = () => {
      if (matchSocket === socket && !state.match && root.dataset.phase === 'matchmaking') {
        showMatchmaking('Đã ngắt kết nối', 'Không thể tìm đối thủ lúc này. Hãy thử lại sau.', false);
      }
    };
  }

  function pickRandom(arr, n) {
    const res = [];
    const used = new Set();
    const len = arr.length;
    while (res.length < n && used.size < len) {
      const i = Math.floor(Math.random() * len);
      if (!used.has(i)) { used.add(i); res.push(arr[i]); }
    }
    return res;
  }

  function showRules() {
    ui.innerHTML = `
      <div class="menu">
        <div class="menu-in">
          <div class="menu-h"><span>LUẬT CHƠI</span><button class="quiet" id="closeRules">ĐÓNG</button></div>
          <div class="info-panel">
            <p><b>7 câu hỏi · 25 giây mỗi câu.</b></p>
            <p>Đáp án hợp lệ nhận từ 10 đến 100 điểm và đưa tôm qua mốc 10m, 100m, 250m, 1.000m, 2.500m hoặc 3.500m.</p>
            <p>Không đáp án, hết giờ hoặc bỏ qua câu sẽ nhận 0 điểm.</p>
            <p>Viết hoa, dấu câu, khoảng trắng và cách nhập không dấu đều được chuẩn hóa an toàn.</p>
          </div>
        </div>
      </div>
    `;
    $('closeRules').onclick = showIntro;
  }

  function showAbout() {
    ui.innerHTML = `
      <div class="menu">
        <div class="menu-in">
          <div class="menu-h"><span>KHÁ LÀ NICHE</span><button class="quiet" id="closeAbout">ĐÓNG</button></div>
          <div class="info-panel">
            <p>Trò chơi lặn sâu về văn hóa và đời sống Việt Nam.</p>
            <p>Thiết kế được Việt hóa hoàn toàn, không phụ thuộc API hay tài khoản.</p>
          </div>
        </div>
      </div>
    `;
    $('closeAbout').onclick = showIntro;
  }

  function deterministicPick(arr, n, seed) {
    let value = [...String(seed)].reduce((sum, ch) => ((sum * 31) + ch.charCodeAt(0)) >>> 0, 2166136261);
    const copy = arr.slice();
    const res = [];
    while (res.length < n && copy.length) {
      value = (value * 1664525 + 1013904223) >>> 0;
      res.push(copy.splice(value % copy.length, 1)[0]);
    }
    return res;
  }

  function getHistory() {
    try {
      return JSON.parse(localStorage.getItem('kln-history') || '[]');
    } catch {
      return [];
    }
  }

  function saveHistory(mode) {
    const entry = {
      date: new Date().toISOString(),
      mode,
      topicName: state.topicName,
      score: state.score,
      depth: state.depth,
      validAnswers: state.results.filter(r => r.tier.key !== 'miss').length
    };
    try {
      const history = getHistory().slice(0, 49);
      history.unshift(entry);
      localStorage.setItem('kln-history', JSON.stringify(history));
    } catch {}
  }

  function showHistory() {
    const history = getHistory();
    ui.innerHTML = `
      <div class="menu">
        <div class="menu-in">
          <div class="menu-h"><span>LỊCH SỬ LẶN</span><button class="quiet" id="closeHistory">ĐÓNG</button></div>
          ${history.length ? `<div class="catch">${history.map(h => `
            <div class="catch details" style="padding:10px 12px;background:#101d33cc;box-shadow:inset 0 0 0 2px #1b3050">
              <div class="qq">${new Date(h.date).toLocaleString('vi-VN')}</div>
              <div class="aa">${h.topicName}</div>
              <div class="pp">${h.score} điểm · ${h.depth}m · ${h.validAnswers}/7 đáp án</div>
            </div>
          `).join('')}</div>` : '<div class="brand-kicker">CHƯA CÓ CHUYẾN LẶN NÀO</div>'}
        </div>
      </div>
    `;
    $('closeHistory').onclick = showIntro;
  }

  function showTopicMenu() {
    ui.innerHTML = `
      <div class="menu">
        <div class="menu-in">
          <div class="menu-h">
            <span>CHỌN CHỦ ĐỀ</span>
            <button class="quiet" id="closeMenu">ĐÓNG</button>
          </div>
          <div class="tg">
            ${API_TOPICS.map((t, i) => `
              <button class="tp2" data-ti="${i}" style="--tc:${t.c}" type="button">
                <span>${t.e}</span>
                <b>${t.n}</b>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    $('closeMenu').onclick = showIntro;
    ui.querySelectorAll('.tp2').forEach(btn => {
      btn.onclick = () => {
        const t = API_TOPICS[Number(btn.dataset.ti)];
        const qs = pickRandom(t.qs, TOTAL_Q);
        startGame(qs, `${t.e} ${t.n}`);
      };
    });
  }

  function startGame(questions, topicName, match = null) {
    beep(440, 0.08);
    const startPetY = petY;
    petY = Math.max(80, window.innerHeight * 0.38);
    pet.classList.add('diving');
    placePet();
    setTimeout(() => {
      pet.classList.remove('diving');
      petImg.className = '';
      petY = window.innerHeight * 0.31;
      placePet();
    }, 1180);
    state.questions = questions;
    state.topicName = topicName;
    state.match = match;
    state.idx = 0;
    state.score = 0;
    state.depth = 0;
    state.results = [];
    state.cameraY = 0;
    state.targetY = 0;
    petY = Math.max(80, window.innerHeight * 0.31);
    petX = Math.min(window.innerWidth - 80, Math.max(18, window.innerWidth * 0.72));
    placePet();
    scoreEl.textContent = '0';
    depthEl.textContent = '0m';
    pet.classList.remove('gold');
    petImg.className = '';
    ui.innerHTML = '';
    renderDots();
    nextQuestion();
  }

  function renderDots() {
    dotsEl.innerHTML = state.questions.map((_, i) => {
      const cls = i < state.idx ? 'ok' : i === state.idx ? 'cur' : '';
      return `<i class="${cls}"></i>`;
    }).join('');
    cntEl.textContent = `${Math.min(state.idx + 1, state.questions.length)} / ${state.questions.length}`;
  }

  function nextQuestion() {
    if (state.idx >= state.questions.length) return showDone();
    setPhase('answering');
    if (state.idx > 0) state.targetY += QUESTION_STRIDE;
    renderDots();
    rej.textContent = '';
    rej.classList.remove('ask', 'go2', 'suggesting');
    resetDiveProgress();
    answerInput.value = '';
    goBtn.disabled = false;

    const q = state.questions[state.idx];
    createDepthMarkers();

    ui.innerHTML = `
      <div class="card px" style="top:${110}px;position:fixed;z-index:9">
        <div class="rnd">CÂU ${state.idx + 1} / ${state.questions.length} · ${state.topicName}</div>
        <div class="prompt">${q.q}</div>
        <div class="hint">Gõ một đáp án tiếng Việt rồi nhấn LẶN</div>
      </div>
    `;

    state.timeLeft = ROUND_SEC;
    updateTimerUI();
    clearInterval(state.timer);
    state.timer = setInterval(() => {
      state.timeLeft--;
      updateTimerUI();
      if (state.timeLeft <= 5 && state.timeLeft > 0) beep(320, 0.05);
      if (state.timeLeft <= 0) {
        clearInterval(state.timer);
        resolveAnswer('');
      }
    }, 1000);

    setTimeout(() => answerInput.focus(), 80);
  }

  function updateTimerUI() {
    digits.textContent = state.timeLeft;
    fuse.style.transform = `scaleX(${Math.max(0, state.timeLeft / ROUND_SEC)})`;
    if (state.timeLeft <= 5) {
      sonar.classList.add('hot');
      edge.classList.add('on');
    } else {
      sonar.classList.remove('hot');
      edge.classList.remove('on');
    }
  }

  form.onsubmit = (e) => {
    e.preventDefault();
    if (state.phase !== 'answering') return;
    const val = answerInput.value.trim();
    if (!val) {
      showAnswerFeedback('Bạn chưa gõ đáp án!');
      beep(200, 0.08);
      return;
    }
    const question = state.questions[state.idx];
    if (!buildMatcher(question)(val)) {
      if (findAnswerSuggestions(question, val).length) {
        showAnswerSuggestions(question, val);
        answerInput.focus();
        beep(200, 0.08);
        return;
      }
      showAnswerFeedback('Chưa có nhiều tiếng vọng cho đáp án này. Thử nhập đáp án khác nhé!', true);
      answerInput.value = '';
      answerInput.focus();
      beep(200, 0.08);
      return;
    }
    clearInterval(state.timer);
    resolveAnswer(val);
  };

  answerInput.addEventListener('input', () => {
    if (state.phase !== 'answering') return;
    const question = state.questions[state.idx];
    const value = answerInput.value.trim();
    if (!question || !value || buildMatcher(question)(value)) {
      clearAnswerSuggestions();
      return;
    }
    showAnswerSuggestions(question, value);
  });

  function clearAnswerSuggestions() {
    rej.replaceChildren();
    rej.classList.remove('ask', 'go2', 'suggesting');
  }

  function showAnswerSuggestions(question, raw) {
    const suggestions = findAnswerSuggestions(question, raw);
    rej.replaceChildren();
    rej.classList.remove('go2');
    rej.classList.toggle('ask', suggestions.length > 0);
    rej.classList.toggle('suggesting', suggestions.length > 0);
    for (const suggestion of suggestions) {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'answer-suggestion';
      option.textContent = `Có phải ý bạn là “${suggestion}” không?`;
      option.addEventListener('click', () => {
        answerInput.value = suggestion;
        answerInput.dispatchEvent(new Event('input', { bubbles: true }));
        answerInput.focus();
      });
      rej.appendChild(option);
    }
  }

  function showAnswerFeedback(message, ask = false) {
    rej.classList.remove('suggesting');
    rej.textContent = message;
    rej.classList.toggle('ask', ask);
    rej.classList.remove('go2'); void rej.offsetWidth; rej.classList.add('go2');
  }

  function resolveAnswer(raw) {
    rej.textContent = '';
    rej.classList.remove('ask', 'go2', 'suggesting');
    setPhase('result');
    edge.classList.remove('on');
    sonar.classList.remove('hot');
    goBtn.disabled = true;

    const q = state.questions[state.idx];
    const match = raw ? buildMatcher(q)(raw) : null;
    const tier = match ? match.tier : TIERS.miss;

    state.score += tier.pts;
    state.depth += tier.depth;
    if (tier.key !== 'miss') {
      divePulse = 1;
      const desiredY = petY + depthToTravel(tier.depth);
      const safeY = Math.min(window.innerHeight * 0.72, window.innerHeight - 105);
      const cameraCatchUp = Math.max(0, desiredY - safeY);
      petY = desiredY - cameraCatchUp;
      state.targetY += cameraCatchUp;
      petX = Math.min(window.innerWidth - 82, Math.max(18, petX + (window.innerWidth * 0.025)));
      pet.classList.add('diving-score');
      placePet();
      setTimeout(() => pet.classList.remove('diving-score'), 1250);
      document.querySelectorAll('.depth-mark').forEach(mark => {
        const depth = Number(mark.dataset.depth);
        mark.classList.toggle('reached', depth <= tier.depth);
        mark.classList.toggle('landed-on', depth === tier.depth);
      });
      updateDiveProgress(tier.depth);
      showMilestone(tier);
    }
    state.results.push({
      q: q.q,
      raw: raw || '(Hết giờ)',
      canonical: match ? match.canonical : null,
      tier
    });

    scoreEl.textContent = state.score;
    depthEl.textContent = state.depth + 'm';
    scoreEl.classList.remove('slam'); void scoreEl.offsetWidth; scoreEl.classList.add('slam');

    if (tier.key === 'krillion') {
      beep(880, 0.14, 'triangle', 0.08);
      pet.classList.add('gold');
      petImg.classList.add('celebrate');
      stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake');
    } else if (tier.key === 'miss') {
      beep(160, 0.18, 'sawtooth', 0.05);
      petImg.classList.add('sad');
    } else {
      beep(520 + tier.pts * 3, 0.1, 'triangle');
    }

    dim.classList.add('on');
    ui.innerHTML = `
      <div class="landed" style="top:38%;--tc:${tier.color}">
        <div style="font-size:64px;line-height:1">${tier.emo}</div>
        <div class="tn">${tier.name}</div>
        <div class="ta" style="color:var(--foam)">${raw ? `“${raw}”` : 'Hết giờ rồi!'}</div>
        <div class="tp" style="color:${tier.color}">+${tier.pts} ĐIỂM · +${tier.depth}m</div>
        <div class="ts">${tier.sub}</div>
      </div>
      <div class="next">
        <button class="btn" id="nextBtn">${state.idx + 1 >= state.questions.length ? 'XEM KẾT QUẢ' : 'CÂU TIẾP THEO'}</button>
      </div>
    `;
    $('nextBtn').onclick = () => {
      dim.classList.remove('on');
      petImg.className = '';
      state.idx++;
      nextQuestion();
    };
  }

  function showDone() {
    setPhase('done');
    dim.classList.remove('on');
    saveHistory(state.topicName.startsWith('THỬ THÁCH NGÀY') ? 'daily' : 'normal');
    let best = state.score;
    try {
      const previous = Number(localStorage.getItem('kln-best-score') || 0);
      best = Math.max(previous, state.score);
      localStorage.setItem('kln-best-score', String(best));
    } catch {}
    const maxScore = state.questions.length * 100;
    if (state.match && !state.match.result && state.match.socket.readyState === WebSocket.OPEN) {
      state.match.socket.send(JSON.stringify({
        type: 'submit_result',
        matchId: state.match.id,
        score: state.score,
        depth: state.depth,
        validAnswers: state.results.filter(result => result.tier.key !== 'miss').length
      }));
    }
    const verdict = state.score >= 450 ? 'HUYỀN THOẠI ĐÁY VỰC 👑'
      : state.score >= 300 ? 'THỢ LẶN CỪ KHÔI 🦑'
      : state.score >= 150 ? 'CÁ CON HAM HỌC HỎI 🐟'
      : 'MỚI TẬP BƠI PHÙ DU 🦐';

    ui.innerHTML = `
      <div class="done">
        <div class="di">
          <div class="dh"><b>KẾT QUẢ LẶN</b><span>${state.topicName}</span></div>
          <div class="big">${state.score}</div>
          <div class="emo">${state.results.map(r => r.tier.emo).join(' ')}</div>
          <div class="ver">${verdict}</div>
          ${state.match ? `<div class="match-result" id="match-result">${state.match.result ? `Bạn ${state.match.result.yourScore} — ${state.match.result.opponentScore} đối thủ` : 'ĐANG CHỜ KẾT QUẢ ĐỐI THỦ…'}</div>` : ''}
          <div class="dep">ĐỘ SÂU ĐẠT ĐƯỢC: ${state.depth.toLocaleString('vi-VN')}m / ${(state.questions.length * 3500).toLocaleString('vi-VN')}m</div>

          <div class="sec">
            <div class="sh">CHI TIẾT TỪNG CÂU</div>
            <div class="catch">
              ${state.results.map(r => `
                <details style="--tc:${r.tier.color}">
                  <summary>
                    <div>
                      <div class="qq">${r.q}</div>
                      <div class="aa">${r.tier.emo} ${r.raw}</div>
                    </div>
                    <div class="pp">+${r.tier.pts}</div>
                  </summary>
                  <p>Hạng: <b>${r.tier.name}</b> (+${r.tier.depth}m). ${r.tier.sub}</p>
                </details>
              `).join('')}
            </div>
          </div>

          <div class="row">
            <button class="btn" id="playAgain">CHƠI LẠI</button>
            <button class="quiet" id="shareResult">CHIA SẺ</button>
            <button class="quiet" id="backHome">VỀ TRANG CHỦ</button>
          </div>
          <div class="small">Điểm cao nhất: ${best} · Điểm tối đa: ${maxScore} · Chúc bạn lặn ngày càng sâu!</div>
        </div>
      </div>
    `;
    $('playAgain').onclick = () => {
      const pool = pickRandom(API_PROMPTS, TOTAL_Q);
      startGame(pool, 'LẶN TỔNG HỢP');
    };
    $('shareResult').onclick = async () => {
      const text = `Tôi lặn được ${state.score} điểm · ${state.depth}m trong KHÁ LÀ NICHE — ${state.topicName}`;
      try {
        if (navigator.share) {
          await navigator.share({ title: 'KHÁ LÀ NICHE', text });
          return;
        }
        await navigator.clipboard.writeText(text);
        $('shareResult').textContent = 'ĐÃ SAO CHÉP';
      } catch {
        $('shareResult').textContent = 'CHƯA CHIA ĐƯỢC';
      }
    };
    $('backHome').onclick = showIntro;
  }

  showIntro();
})();
