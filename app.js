'use strict';

/* ---------- Ustawienia poziomów ---------- */
const LEVELS = [
  { name: 'Łatwy',  min: 0,   max: 50, labelEvery: 10, tickEvery: 10, answerStep: 10 },
  { name: 'Średni', min: -20, max: 40, labelEvery: 10, tickEvery: 5,  answerStep: 5 },
  { name: 'Trudny', min: -30, max: 50, labelEvery: 10, tickEvery: 1,  answerStep: 1 },
];
const ROUNDS = 10;

/* ---------- Geometria termometru (jednostki viewBox) ---------- */
const G = {
  cx: 110,          // środek rurki
  tubeW: 22,        // szerokość rurki
  top: 40,          // górny koniec skali (max)
  bottom: 450,      // dolny koniec skali (min)
  bulbY: 505,
  bulbR: 34,
};

/* ---------- Stan ---------- */
const state = {
  level: 0,
  mode: null,
  temp: 20,          // aktualnie pokazywana temperatura (wartość docelowa słupka)
  shownTemp: 20,     // wartość animowana
  target: null,
  round: 0,
  results: [],
  firstTry: true,
  answered: false,
  lastTargets: [],
  stars: Number(localStorage.getItem('termik.stars') || 0),
  streak: 0,
  sound: localStorage.getItem('termik.sound') !== 'off',
};

const $ = (id) => document.getElementById(id);
const svg = $('thermo');
const NS = 'http://www.w3.org/2000/svg';

/* ---------- Pomocnicze ---------- */
const fmt = (t) => `${t < 0 ? '−' : ''}${Math.abs(t)} °C`;
const fmtNum = (t) => `${t < 0 ? '−' : ''}${Math.abs(t)}`;
const lvl = () => LEVELS[state.level];
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
const tempToY = (t) => {
  const L = lvl();
  return G.bottom - ((t - L.min) / (L.max - L.min)) * (G.bottom - G.top);
};
const yToTemp = (y) => {
  const L = lvl();
  return L.min + ((G.bottom - y) / (G.bottom - G.top)) * (L.max - L.min);
};
const clampTemp = (t) => Math.max(lvl().min, Math.min(lvl().max, t));
const snap = (t, step) => Math.round(t / step) * step;

function el(name, attrs = {}, parent = svg) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}

/* ---------- Rysowanie termometru ---------- */
let liquidRect = null;

function drawThermometer() {
  const L = lvl();
  svg.innerHTML = '';
  const half = G.tubeW / 2;

  const defs = el('defs');
  const grad = el('linearGradient', { id: 'liq', x1: '0', x2: '1' }, defs);
  el('stop', { offset: '0', 'stop-color': '#b91c1c' }, grad);
  el('stop', { offset: '0.45', 'stop-color': '#ef4444' }, grad);
  el('stop', { offset: '1', 'stop-color': '#b91c1c' }, grad);
  const glass = el('linearGradient', { id: 'glass', x1: '0', x2: '1' }, defs);
  el('stop', { offset: '0', 'stop-color': '#e2e8f0' }, glass);
  el('stop', { offset: '0.5', 'stop-color': '#ffffff' }, glass);
  el('stop', { offset: '1', 'stop-color': '#e2e8f0' }, glass);

  // tło skali: niebieskie poniżej zera, pomarańczowe powyżej
  if (L.min < 0) {
    el('rect', { x: 20, y: tempToY(0), width: 170, height: tempToY(L.min) - tempToY(0) + 6, rx: 8, fill: '#dbeafe' });
  }
  el('rect', { x: 20, y: G.top - 6, width: 170, height: tempToY(Math.max(0, L.min)) - G.top + 6, rx: 8, fill: '#fff7ed' });

  // obudowa
  el('rect', { x: G.cx - half - 6, y: G.top - 26, width: G.tubeW + 12, height: G.bulbY - G.top + 26, rx: half + 6, fill: '#94a3b8' });
  el('circle', { cx: G.cx, cy: G.bulbY, r: G.bulbR + 6, fill: '#94a3b8' });
  el('rect', { x: G.cx - half, y: G.top - 20, width: G.tubeW, height: G.bulbY - G.top + 20, rx: half, fill: 'url(#glass)' });
  el('circle', { cx: G.cx, cy: G.bulbY, r: G.bulbR, fill: 'url(#liq)' });

  // ciecz
  liquidRect = el('rect', { x: G.cx - half + 4, width: G.tubeW - 8, rx: 4, fill: 'url(#liq)' });
  // połysk
  el('rect', { x: G.cx - half + 5, y: G.top - 14, width: 4, height: G.bulbY - G.top - 20, rx: 2, fill: '#ffffff', opacity: 0.5 });
  el('circle', { cx: G.cx - 12, cy: G.bulbY - 12, r: 8, fill: '#fff', opacity: 0.35 });

  // kreski i liczby
  for (let t = L.min; t <= L.max; t += L.tickEvery) {
    const y = tempToY(t);
    const isLabel = t % L.labelEvery === 0;
    const isMid = !isLabel && t % 5 === 0;
    const len = isLabel ? 26 : isMid ? 18 : 11;
    const w = isLabel ? 3 : isMid ? 2 : 1.4;
    const color = t === 0 ? '#1d4ed8' : '#334155';
    el('line', { x1: G.cx - half - 6 - len, x2: G.cx - half - 6, y1: y, y2: y, stroke: color, 'stroke-width': w, 'stroke-linecap': 'round' });
    el('line', { x1: G.cx + half + 6, x2: G.cx + half + 6 + len, y1: y, y2: y, stroke: color, 'stroke-width': w, 'stroke-linecap': 'round' });
    if (isLabel) {
      const txt = el('text', {
        x: G.cx - half - 38, y: y + 7, 'text-anchor': 'end',
        'font-size': 22, 'font-weight': t === 0 ? 900 : 700, fill: color,
      });
      txt.textContent = fmtNum(t);
    }
  }
  const unit = el('text', { x: G.cx + half + 22, y: G.top - 14, 'font-size': 20, 'font-weight': 700, fill: '#334155' });
  unit.textContent = '°C';

  setLiquid(state.shownTemp, true);
}

function setLiquid(t) {
  if (!liquidRect) return;
  const y = tempToY(t);
  liquidRect.setAttribute('y', y);
  liquidRect.setAttribute('height', Math.max(0, G.bulbY - y));
}

/* płynna animacja słupka */
let animId = null;
function animateTo(t) {
  state.temp = t;
  cancelAnimationFrame(animId);
  const from = state.shownTemp;
  const start = performance.now();
  const dur = 450;
  const tick = (now) => {
    const k = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    state.shownTemp = from + (t - from) * e;
    setLiquid(state.shownTemp);
    if (k < 1) animId = requestAnimationFrame(tick);
    else state.shownTemp = t;
  };
  animId = requestAnimationFrame(tick);
}
function jumpTo(t) {
  cancelAnimationFrame(animId);
  state.temp = state.shownTemp = t;
  setLiquid(t);
}

/* ---------- Przeciąganie słupka ---------- */
let dragging = false;
function pointerTemp(ev) {
  const pt = svg.createSVGPoint();
  pt.x = ev.clientX;
  pt.y = ev.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  return clampTemp(snap(yToTemp(p.y), dragStep()));
}
const dragStep = () => (state.mode === 'explore' ? 1 : lvl().tickEvery);
const canDrag = () => state.mode === 'explore' || (state.mode === 'set' && !state.answered);

svg.addEventListener('pointerdown', (ev) => {
  if (!canDrag()) return;
  dragging = true;
  svg.setPointerCapture(ev.pointerId);
  userSet(pointerTemp(ev));
});
svg.addEventListener('pointermove', (ev) => {
  if (dragging) userSet(pointerTemp(ev));
});
['pointerup', 'pointercancel'].forEach((n) => svg.addEventListener(n, () => { dragging = false; }));

function userSet(t) {
  t = clampTemp(t);
  if (t === state.temp) return;
  if (dragging) jumpTo(t); else animateTo(t);
  sound.tick();
  updateCurrent();
}

$('minus').addEventListener('click', () => canDrag() && userSet(state.temp - dragStep()));
$('plus').addEventListener('click', () => canDrag() && userSet(state.temp + dragStep()));

/* ---------- Opisy temperatur ---------- */
function describe(t) {
  if (t >= 36 && t <= 37) return { emoji: '🤒', label: 'Tyle ma ciało człowieka', note: 'Zdrowy człowiek ma ok. 36,6 °C.' };
  if (t < -10) return { emoji: '🥶', label: 'Siarczysty mróz', note: 'Czapka, szalik i rękawiczki!' };
  if (t < 0) return { emoji: '❄️', label: 'Mróz', note: 'Poniżej zera woda zamarza w lód.' };
  if (t === 0) return { emoji: '🧊', label: 'Zero stopni', note: 'W tej temperaturze woda zamarza.' };
  if (t < 10) return { emoji: '🧥', label: 'Zimno', note: 'Załóż ciepłą kurtkę.' };
  if (t < 18) return { emoji: '🍂', label: 'Chłodno', note: 'Przyda się bluza.' };
  if (t < 25) return { emoji: '🙂', label: 'Ciepło', note: 'Przyjemna pogoda na spacer.' };
  if (t < 35) return { emoji: '☀️', label: 'Gorąco', note: 'Czas na lody i krem z filtrem.' };
  return { emoji: '🥵', label: 'Upał', note: 'Pij dużo wody i szukaj cienia!' };
}

/* ---------- Ekrany ---------- */
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  $('score').hidden = id === 'menu';
}

function updateScore() {
  $('stars').textContent = state.stars;
  $('streak').textContent = state.streak;
  localStorage.setItem('termik.stars', state.stars);
}

function updateProgress() {
  const p = $('progress');
  p.innerHTML = '';
  if (state.mode === 'explore') return;
  for (let i = 0; i < ROUNDS; i++) {
    const d = document.createElement('div');
    d.className = 'dot';
    if (state.results[i] === true) d.classList.add('ok');
    else if (state.results[i] === false) d.classList.add('fail');
    else if (i === state.round) d.classList.add('now');
    p.appendChild(d);
  }
}

function updateCurrent() {
  if (state.mode === 'explore') {
    $('current').textContent = fmt(state.temp);
    const d = describe(state.temp);
    $('explain').innerHTML = `<span class="emoji">${d.emoji}</span><span class="label">${d.label}</span><br>${d.note}`;
  } else if (state.mode === 'set') {
    $('current').textContent = fmt(state.temp);
  }
}

/* ---------- Start gry ---------- */
document.querySelectorAll('.level').forEach((b) =>
  b.addEventListener('click', () => {
    document.querySelectorAll('.level').forEach((x) => x.classList.remove('selected'));
    b.classList.add('selected');
    state.level = Number(b.dataset.level);
    sound.tick();
  })
);
document.querySelectorAll('.mode').forEach((b) => b.addEventListener('click', () => startMode(b.dataset.mode)));

function startMode(mode) {
  state.mode = mode;
  state.round = 0;
  state.results = [];
  state.lastTargets = [];
  const L = lvl();
  state.shownTemp = state.temp = clampTemp(20 - (20 % L.tickEvery));
  show('game');
  drawThermometer();
  svg.classList.toggle('draggable', mode !== 'read');
  updateScore();
  if (mode === 'explore') startExplore();
  else nextRound();
}

function startExplore() {
  $('question').textContent = 'Przesuń czerwony słupek palcem albo użyj + i −';
  $('answers').hidden = true;
  $('setctrl').hidden = false;
  $('check').hidden = true;
  $('next').hidden = true;
  $('feedback').textContent = '';
  updateProgress();
  updateCurrent();
}

function pickTarget() {
  const L = lvl();
  let t;
  let guard = 0;
  do {
    t = snap(rand(L.min, L.max), L.answerStep);
    t = clampTemp(t);
    guard++;
  } while ((state.lastTargets.includes(t) || (state.mode === 'set' && t === state.temp)) && guard < 50);
  state.lastTargets.push(t);
  if (state.lastTargets.length > 4) state.lastTargets.shift();
  return t;
}

function nextRound() {
  if (state.round >= ROUNDS) return finish();
  state.firstTry = true;
  state.answered = false;
  state.target = pickTarget();
  $('feedback').textContent = '';
  $('feedback').className = 'feedback';
  $('explain').textContent = '';
  $('next').hidden = true;
  updateProgress();

  if (state.mode === 'read') {
    $('question').textContent = 'Ile stopni pokazuje termometr?';
    $('answers').hidden = false;
    $('setctrl').hidden = true;
    $('check').hidden = true;
    animateTo(state.target);
    renderAnswers();
  } else {
    $('question').innerHTML = `Ustaw termometr na <span style="color:var(--accent)">${fmt(state.target)}</span>`;
    $('explain').textContent = 'Przeciągnij słupek albo użyj + i −';
    $('answers').hidden = true;
    $('setctrl').hidden = false;
    $('check').hidden = false;
    updateCurrent();
  }
}

/* ---------- Tryb „Odczytaj” ---------- */
function makeOptions(t) {
  const L = lvl();
  const s = L.answerStep;
  const cand = [t + s, t - s, t + 2 * s, t - 2 * s, t + L.labelEvery, t - L.labelEvery];
  if (t !== 0) cand.unshift(-t);                       // pomylony znak
  if (s === 1) cand.push(t + 5, t - 5);                // pomylona kreska „piątkowa”
  const opts = new Set([t]);
  for (const c of shuffle(cand.slice(0, 2)).concat(shuffle(cand.slice(2)))) {
    if (opts.size >= 4) break;
    if (c >= L.min && c <= L.max) opts.add(c);
  }
  while (opts.size < 4) opts.add(clampTemp(snap(rand(L.min, L.max), s)));
  return shuffle([...opts]);
}

function renderAnswers() {
  const box = $('answers');
  box.innerHTML = '';
  for (const o of makeOptions(state.target)) {
    const b = document.createElement('button');
    b.textContent = fmt(o);
    b.addEventListener('click', () => answerRead(o, b));
    box.appendChild(b);
  }
}

function answerRead(value, btn) {
  if (state.answered) return;
  if (value === state.target) {
    btn.classList.add('right');
    box().forEach((b) => (b.disabled = true));
    success();
  } else {
    btn.classList.add('wrong');
    btn.disabled = true;
    fail(hintRead(state.target));
  }
}
const box = () => [...$('answers').querySelectorAll('button')];

function hintRead(t) {
  const L = lvl();
  if (t % L.labelEvery === 0) {
    return `Słupek kończy się dokładnie przy liczbie. Przeczytaj ją${t < 0 ? ' – pamiętaj, że pod zerem jest minus' : ''}!`;
  }
  const marks = (n) => `${n} ${n === 1 ? 'kreskę' : n < 5 ? 'kreski' : 'kresek'}`;
  const per = L.tickEvery === 1 ? 'każda kreska to 1 stopień' : `każda kreska to ${L.tickEvery} stopni`;
  if (t > 0) {
    const base = Math.floor(t / L.labelEvery) * L.labelEvery;
    const n = (t - base) / L.tickEvery;
    return `Znajdź liczbę ${fmtNum(base)} pod końcem słupka. Słupek jest wyżej o ${marks(n)}, a ${per}.`;
  }
  const base = Math.ceil(t / L.labelEvery) * L.labelEvery;
  const n = (base - t) / L.tickEvery;
  return `Pod zerem liczymy w dół! Znajdź ${fmtNum(base)} nad końcem słupka. Słupek jest niżej o ${marks(n)}, a ${per}.`;
}

/* ---------- Tryb „Ustaw” ---------- */
$('check').addEventListener('click', () => {
  if (state.answered) return;
  if (state.temp === state.target) {
    success();
  } else {
    const dir = state.temp < state.target ? 'wyżej ⬆' : 'niżej ⬇';
    fail(`Teraz pokazuje ${fmt(state.temp)}. Słupek musi być ${dir}.`);
  }
});

/* ---------- Wynik rundy ---------- */
const PRAISE = ['Brawo!', 'Super!', 'Świetnie!', 'Ekstra!', 'Doskonale!', 'Tak trzymaj!', 'Mistrz termometru!'];

function success() {
  state.answered = true;
  const first = state.firstTry;
  state.results[state.round] = first;
  if (first) {
    state.stars++;
    state.streak++;
  }
  updateScore();
  const fb = $('feedback');
  fb.className = 'feedback good';
  const d = describe(state.target);
  fb.innerHTML = `${PRAISE[rand(0, PRAISE.length - 1)]} ${first ? '⭐' : ''} To ${fmt(state.target)}.<small>${d.emoji} ${d.label}: ${d.note}</small>`;
  $('check').hidden = true;
  $('next').hidden = false;
  $('next').focus();
  sound.good();
  if (first) confetti(40);
  updateProgress();
}

function fail(hint) {
  state.firstTry = false;
  state.streak = 0;
  updateScore();
  const fb = $('feedback');
  fb.className = 'feedback bad';
  fb.innerHTML = `Jeszcze nie… Spróbuj jeszcze raz!<small>💡 ${hint}</small>`;
  sound.bad();
}

$('next').addEventListener('click', () => {
  state.round++;
  nextRound();
});

function finish() {
  const ok = state.results.filter(Boolean).length;
  const starsN = ok >= 9 ? 3 : ok >= 6 ? 2 : ok >= 3 ? 1 : 0;
  $('trophy').textContent = starsN === 3 ? '🏆' : starsN === 2 ? '🥈' : starsN === 1 ? '🥉' : '💪';
  $('sumTitle').textContent = starsN === 3 ? 'Fantastycznie!' : starsN >= 1 ? 'Dobra robota!' : 'Ćwiczymy dalej!';
  $('sumText').textContent = `Za pierwszym razem dobrze: ${ok} z ${ROUNDS}. Poziom: ${lvl().name}.`;
  $('sumStars').textContent = '⭐'.repeat(starsN) + '☆'.repeat(3 - starsN);
  show('summary');
  if (starsN >= 2) { confetti(160); sound.win(); }
}

$('again').addEventListener('click', () => startMode(state.mode));
$('toMenu').addEventListener('click', () => show('menu'));
$('back').addEventListener('click', () => show('menu'));

/* ---------- Dźwięki (Web Audio, bez plików) ---------- */
let actx = null;
function beep(freq, dur = 0.12, type = 'sine', when = 0, vol = 0.15) {
  if (!state.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.value = freq;
    const t0 = actx.currentTime + when;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(actx.destination);
    o.start(t0);
    o.stop(t0 + dur);
  } catch (e) { /* brak dźwięku – trudno */ }
}
const sound = {
  tick: () => beep(900, 0.03, 'square', 0, 0.03),
  good: () => { beep(660, 0.12); beep(880, 0.18, 'sine', 0.12); },
  bad: () => beep(200, 0.25, 'triangle'),
  win: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.2, 'sine', i * 0.13)),
};
function updateSoundBtn() { $('soundBtn').textContent = state.sound ? '🔊' : '🔇'; }
$('soundBtn').addEventListener('click', () => {
  state.sound = !state.sound;
  localStorage.setItem('termik.sound', state.sound ? 'on' : 'off');
  updateSoundBtn();
});
updateSoundBtn();

/* ---------- Konfetti ---------- */
const cv = $('confetti');
const cx = cv.getContext('2d');
let parts = [];
let confRunning = false;
function confetti(n) {
  cv.width = innerWidth;
  cv.height = innerHeight;
  const colors = ['#f97316', '#2563eb', '#16a34a', '#eab308', '#db2777', '#06b6d4'];
  for (let i = 0; i < n; i++) {
    parts.push({
      x: innerWidth / 2 + (Math.random() - 0.5) * 200,
      y: innerHeight / 3,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 10 - 4,
      s: 6 + Math.random() * 6,
      c: colors[i % colors.length],
      r: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.3,
    });
  }
  if (!confRunning) { confRunning = true; requestAnimationFrame(confStep); }
}
function confStep() {
  cx.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter((p) => p.y < cv.height + 20);
  for (const p of parts) {
    p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r);
    cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    cx.restore();
  }
  if (parts.length) requestAnimationFrame(confStep);
  else { confRunning = false; cx.clearRect(0, 0, cv.width, cv.height); }
}

updateScore();
